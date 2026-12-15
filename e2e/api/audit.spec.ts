import { expect, test } from "@playwright/test";
import { readFixture } from "../fixtures/files";

test.describe("AI Auditor HTTP endpoint", () => {
  test("extracts sample Q4 payroll CSV with CLP, TRY, IDR and deterministic MISSING_KYC", async ({ request }) => {
    const response = await request.post("/api/audit", {
      multipart: {
        file: {
          name: "sample_payroll_q4.csv",
          mimeType: "text/csv",
          buffer: readFixture("sample_payroll_q4.csv"),
        },
      },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.document.fileName).toBe("sample_payroll_q4.csv");
    expect(body.document.adapter).toBe("stub-structured-extractor");
    expect(body.items).toHaveLength(3);
    expect(body.items.map((item: { localCurrency: string }) => item.localCurrency).sort()).toEqual([
      "CLP",
      "IDR",
      "TRY",
    ]);
    const idr = body.items.find((item: { id: string }) => item.id === "INV-IDR-003");
    expect(idr.kycVerified).toBe(false);
    expect(idr.anomalies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ severity: "error", code: "MISSING_KYC" }),
      ]),
    );
    const clp = body.items.find((item: { id: string }) => item.id === "INV-CLP-001");
    expect(clp.anomalies).toEqual([]);
    expect(body.summary.errorCount).toBe(1);
  });

  test("flags duplicate invoice IDs deterministically", async ({ request }) => {
    const csv = [
      "invoice_id,recipient,kyc_verified,tax_id,local_currency,local_amount,milestone,due_date",
      "INV-DUP-1,Alice,true,TX-1,USD,100,Design,2026-12-20",
      "INV-DUP-1,Alice,true,TX-1,USD,100,Design,2026-12-20",
    ].join("\n");
    const response = await request.post("/api/audit", {
      multipart: {
        file: { name: "dupes.csv", mimeType: "text/csv", buffer: Buffer.from(csv) },
      },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.items).toHaveLength(2);
    expect(
      body.items.every((item: { anomalies: { code: string }[] }) =>
        item.anomalies.some((anomaly) => anomaly.code === "DUPLICATE_INVOICE"),
      ),
    ).toBe(true);
  });

  test("flags MATH_MISMATCH when subtotal plus tax differs from total", async ({ request }) => {
    const csv = [
      "invoice_id,recipient,kyc_verified,tax_id,local_currency,local_amount,subtotal,tax,milestone,due_date",
      "INV-MATH-1,Bob,true,TX-2,USD,150,100,20,Consulting,2026-12-20",
    ].join("\n");
    const response = await request.post("/api/audit", {
      multipart: {
        file: { name: "math.csv", mimeType: "text/csv", buffer: Buffer.from(csv) },
      },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.items[0].anomalies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ severity: "error", code: "MATH_MISMATCH" }),
      ]),
    );
  });

  test("flags CAP_EXCEEDED as warning for unusually large payouts", async ({ request }) => {
    const csv = [
      "invoice_id,recipient,kyc_verified,tax_id,local_currency,local_amount,milestone,due_date",
      "INV-CAP-1,Big Corp,true,TX-3,USD,25000,Annual vendor contract,2026-12-20",
    ].join("\n");
    const response = await request.post("/api/audit", {
      multipart: {
        file: { name: "cap.csv", mimeType: "text/csv", buffer: Buffer.from(csv) },
      },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.items[0].anomalies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ severity: "warning", code: "CAP_EXCEEDED" }),
      ]),
    );
  });

  test("rejects unsupported file types with actionable validation errors", async ({ request }) => {
    const response = await request.post("/api/audit", {
      multipart: {
        file: {
          name: "notes.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("not a payroll file"),
        },
      },
    });
    expect(response.status()).toBe(415);
    const body = await response.json();
    expect(body.error.code).toBe("UNSUPPORTED_FILE_TYPE");
    expect(body.error.message).toContain("Unsupported");
  });

  test("rejects malformed uploads without crashing", async ({ request }) => {
    const wrongType = await request.post("/api/audit", {
      data: "not multipart",
      headers: { "content-type": "text/plain" },
    });
    expect(wrongType.status()).toBe(400);
    expect((await wrongType.json()).error.code).toBe("INVALID_CONTENT_TYPE");

    const malformedPdf = await request.post("/api/audit", {
      multipart: {
        file: {
          name: "broken.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from("not really a pdf"),
        },
      },
    });
    expect(malformedPdf.status()).toBe(415);
    expect((await malformedPdf.json()).error.code).toBe("UNSUPPORTED_FILE_TYPE");
  });
});
