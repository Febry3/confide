import { expect, test } from "@playwright/test";
import { makePng, makeTextPdf, readFixture } from "../fixtures/files";

test.describe("PDF & image vendor invoice extraction", () => {
  test("extracts PDF invoice line items and flags MATH_MISMATCH deterministically", async ({ request }) => {
    const pdf = makeTextPdf([
      "Invoice ID: INV-PDF-001",
      "Vendor: Andes Design Studio",
      "KYC Verified: yes",
      "Tax ID: CL-882211",
      "Currency: CLP",
      "Milestone: Brand redesign sprint",
      "Due Date: 2026-12-20",
      "Line Item: Discovery workshop | 500000",
      "Line Item: UI design | 700000",
      "Invoice Total: 1300000",
    ]);
    const response = await request.post("/api/audit", {
      multipart: {
        file: { name: "andes_invoice.pdf", mimeType: "application/pdf", buffer: pdf },
      },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.document.kind).toBe("pdf");
    expect(body.items).toHaveLength(1);
    const item = body.items[0];
    expect(item).toMatchObject({
      id: "INV-PDF-001",
      recipientLabel: "Andes Design Studio",
      localCurrency: "CLP",
      localAmount: 1300000,
      kycVerified: true,
      taxId: "CL-882211",
      milestone: "Brand redesign sprint",
      dueDate: "2026-12-20",
    });
    expect(item.lineItems).toHaveLength(2);
    expect(item.anomalies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ severity: "error", code: "MATH_MISMATCH" }),
      ]),
    );
  });

  test("flags missing tax/KYC metadata and policy cap on PDF invoice", async ({ request }) => {
    const pdf = makeTextPdf([
      "Invoice ID: INV-PDF-002",
      "Vendor: Mega Vendor LLC",
      "KYC Verified: no",
      "Tax ID:",
      "Currency: USD",
      "Milestone: Annual infrastructure",
      "Invoice Total: 50000",
    ]);
    const response = await request.post("/api/audit", {
      multipart: {
        file: { name: "mega.pdf", mimeType: "application/pdf", buffer: pdf },
      },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.items[0].anomalies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ severity: "error", code: "MISSING_KYC" }),
        expect.objectContaining({ severity: "warning", code: "CAP_EXCEEDED" }),
      ]),
    );
  });

  test("flags duplicate invoice IDs across a PDF and CSV uploaded together", async ({ request }) => {
    const pdf = makeTextPdf([
      "Invoice ID: INV-CROSS-001",
      "Vendor: Cross Doc Vendor",
      "KYC Verified: yes",
      "Tax ID: US-111",
      "Currency: USD",
      "Milestone: Consulting",
      "Invoice Total: 100",
    ]);
    const csv = [
      "invoice_id,recipient,kyc_verified,tax_id,local_currency,local_amount,milestone,due_date",
      "INV-CROSS-001,Cross Doc Vendor,true,US-111,USD,100,Consulting,2026-12-20",
    ].join("\n");
    const response = await request.post("/api/audit", {
      multipart: {
        file: { name: "cross.pdf", mimeType: "application/pdf", buffer: pdf },
        files: { name: "cross.csv", mimeType: "text/csv", buffer: Buffer.from(csv) },
      },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.items).toHaveLength(2);
    expect(body.document.files).toHaveLength(2);
    for (const item of body.items) {
      expect(item.anomalies).toEqual(
        expect.arrayContaining([expect.objectContaining({ code: "DUPLICATE_INVOICE" })]),
      );
    }
  });

  test("extracts structured payout from a PNG vendor invoice", async ({ request }) => {
    const response = await request.post("/api/audit", {
      multipart: {
        file: { name: "aurora_invoice.png", mimeType: "image/png", buffer: makePng() },
      },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.document.kind).toBe("image");
    expect(body.items[0]).toMatchObject({
      id: "INV-IMG-AURORA-INVOICE",
      recipientLabel: "Aurora Studio",
      localCurrency: "USD",
      localAmount: 2500,
      kycVerified: true,
      lineItems: [
        { description: "Design sprint", amount: 2000 },
        { description: "Prototype handoff", amount: 500 },
      ],
    });
    expect(body.items[0].anomalies).toEqual([]);
  });

  test("rejects malformed PDF/image payloads with actionable errors", async ({ request }) => {
    const badImage = await request.post("/api/audit", {
      multipart: {
        file: { name: "fake.png", mimeType: "image/png", buffer: Buffer.from("not png") },
      },
    });
    expect(badImage.status()).toBe(415);
    const body = await badImage.json();
    expect(body.error.code).toBe("UNSUPPORTED_FILE_TYPE");
    expect(body.error.details).toContain("Images must be valid PNG or JPEG files");
  });
});
