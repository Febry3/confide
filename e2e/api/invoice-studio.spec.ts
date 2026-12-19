import { expect, test } from "@playwright/test";

function cookiePair(response: { headers(): Record<string, string> }): string {
  const raw = response.headers()["set-cookie"] ?? "";
  return raw.split(";")[0] ?? "";
}

async function registerOrg(request: import("@playwright/test").APIRequestContext, label: string) {
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const response = await request.post("/api/auth/register", {
    data: {
      name: `${label} Manager`,
      email: `${label.toLowerCase()}-${stamp}@confide.test`,
      password: "InvoicePass!2026",
      organizationName: `${label} Org ${stamp}`,
    },
  });
  expect(response.status()).toBe(201);
  const body = await response.json();
  return { cookie: cookiePair(response), org: body.activeOrg as { id: string; name: string } };
}

test.describe("AI & Manual Invoice / Payslip Template Studio APIs", () => {
  test("seeds 3 org templates, generates deterministic AI drafts for CLP/TRY/IDR, and validates math", async ({ request }) => {
    const { cookie } = await registerOrg(request, "Draft");
    const list = await request.get("/api/invoices", { headers: { cookie } });
    expect(list.status()).toBe(200);
    const listBody = await list.json();
    expect(listBody.invoices).toEqual([]);
    expect(listBody.templates.map((template: { name: string }) => template.name)).toEqual([
      "Executive Minimal",
      "Corporate Ledger",
      "Confidential Dark",
    ]);

    const clp = await request.post("/api/invoices/ai-draft", {
      headers: { cookie },
      data: {
        prompt:
          "Create a contractor payslip for Ana Rojas (ana.rojas@example.com) for 1,200,000 CLP, milestone: November remote payroll, due date: 2026-12-20, tax ID: CL-771234, KYC verified, line item: Monthly payroll 1,200,000.",
      },
    });
    expect(clp.status()).toBe(200);
    const clpBody = await clp.json();
    expect(clpBody.adapter).toBe("stub-nlp-draft-parser");
    expect(clpBody.recipientName).toBe("Ana Rojas");
    expect(clpBody.draft).toMatchObject({
      recipientName: "Ana Rojas",
      recipientEmail: "ana.rojas@example.com",
      currency: "CLP",
      kycVerified: true,
      taxId: "CL-771234",
      milestone: "November remote payroll",
      dueDate: "2026-12-20",
      totalAmount: 1200000,
    });
    expect(clpBody.draft.lineItems).toEqual([
      { description: "Monthly payroll", amount: 1200000 },
    ]);

    const tryDraft = await request.post("/api/invoices/ai-draft", {
      headers: { cookie },
      data: {
        prompt:
          "Create a contractor payslip for Emre Yilmaz (emre@example.com) for 42,000 TRY, milestone: Backend retainer, tax ID: TR-998812, KYC verified, line item: Engineering 42,000.",
      },
    });
    expect(tryDraft.status()).toBe(200);
    expect((await tryDraft.json()).draft).toMatchObject({
      recipientName: "Emre Yilmaz",
      currency: "TRY",
      totalAmount: 42000,
    });

    const idrDraft = await request.post("/api/invoices/ai-draft", {
      headers: { cookie },
      data: {
        prompt:
          "Create a contractor payslip for Siti Pratama (siti@example.com) for 18,500,000 IDR, milestone: Design sprint, tax ID: ID-554321, KYC verified, line item: Design sprint 18,500,000.",
      },
    });
    expect(idrDraft.status()).toBe(200);
    expect((await idrDraft.json()).draft).toMatchObject({
      recipientName: "Siti Pratama",
      currency: "IDR",
      totalAmount: 18500000,
    });

    const badDraft = await request.post("/api/invoices/ai-draft", {
      headers: { cookie },
      data: { prompt: "" },
    });
    expect(badDraft.status()).toBe(400);
    expect((await badDraft.json()).error.code).toBe("VALIDATION_FAILED");
  });

  test("creates manual line-item invoices, custom templates and records audit events", async ({ request }) => {
    const { cookie, org } = await registerOrg(request, "Manual");
    const created = await request.post("/api/invoices", {
      headers: { cookie },
      data: {
        id: `INV-MANUAL-${Date.now()}`,
        recipientName: "Pacific Studio",
        recipientEmail: "billing@pacific.studio",
        taxId: "US-9001",
        kycVerified: true,
        currency: "USD",
        lineItems: [
          { description: "Storyboard", amount: 1000 },
          { description: "Render", amount: 500.5 },
        ],
        milestone: "Motion graphics",
        dueDate: "2026-12-20",
        notes: "Net 15",
      },
    });
    expect(created.status()).toBe(201);
    const invoice = await created.json();
    expect(invoice).toMatchObject({
      orgId: org.id,
      recipientName: "Pacific Studio",
      recipientEmail: "billing@pacific.studio",
      currency: "USD",
      totalAmount: 1500.5,
      status: "saved",
      taxId: "US-9001",
      kycVerified: true,
    });
    expect(invoice.lineItems).toHaveLength(2);

    const duplicate = await request.post("/api/invoices", {
      headers: { cookie },
      data: {
        id: invoice.id,
        recipientName: "Duplicate",
        recipientEmail: "dupe@example.com",
        currency: "USD",
        lineItems: [{ description: "Work", amount: 10 }],
        milestone: "Dup",
      },
    });
    expect(duplicate.status()).toBe(409);
    expect((await duplicate.json()).error.code).toBe("INVOICE_EXISTS");

    const template = await request.post("/api/invoices/templates", {
      headers: { cookie },
      data: {
        name: "LatAm Retainer",
        accentColor: "#ff8800",
        legalHeader: "Pacific Studio S.A.",
        footer: "Private settlement footer",
      },
    });
    expect(template.status()).toBe(201);
    const templateBody = await template.json();
    expect(templateBody).toMatchObject({
      orgId: org.id,
      name: "LatAm Retainer",
      accentColor: "#FF8800",
      theme: "custom",
    });

    const templates = await (await request.get("/api/invoices/templates", { headers: { cookie } })).json();
    expect(templates.templates).toHaveLength(4);

    const list = await (await request.get("/api/invoices", { headers: { cookie } })).json();
    expect(list.invoices).toHaveLength(1);
    expect(list.templates).toHaveLength(4);

    const events = await (await request.get("/api/audit/events", { headers: { cookie } })).json();
    const types = events.events.map((event: { type: string }) => event.type);
    expect(types).toEqual(
      expect.arrayContaining(["INVOICE_CREATED", "INVOICE_TEMPLATE_CREATED"]),
    );
  });

  test("scopes invoices and templates per organization and rejects invalid payloads", async ({ request }) => {
    const first = await registerOrg(request, "ScopeA");
    const second = await registerOrg(request, "ScopeB");
    const created = await request.post("/api/invoices", {
      headers: { cookie: first.cookie },
      data: {
        recipientName: "Scoped Vendor",
        recipientEmail: "vendor@example.com",
        currency: "CLP",
        lineItems: [{ description: "Consulting", amount: 250000 }],
        milestone: "Advisory",
        taxId: "CL-1",
      },
    });
    expect(created.status()).toBe(201);
    const secondList = await (await request.get("/api/invoices", { headers: { cookie: second.cookie } })).json();
    expect(secondList.invoices).toEqual([]);
    expect(secondList.templates).toHaveLength(3);
    const firstList = await (await request.get("/api/invoices", { headers: { cookie: first.cookie } })).json();
    const firstTemplateId = firstList.templates[0].id;
    const foreignTemplate = await request.post("/api/invoices", {
      headers: { cookie: second.cookie },
      data: {
        recipientName: "Wrong Template",
        recipientEmail: "x@example.com",
        currency: "USD",
        lineItems: [{ description: "Work", amount: 100 }],
        milestone: "Test",
        templateId: firstTemplateId,
      },
    });
    expect(foreignTemplate.status()).toBe(404);

    const invalid = await request.post("/api/invoices", {
      headers: { cookie: first.cookie },
      data: {
        recipientName: "Bad Email",
        recipientEmail: "not-an-email",
        currency: "CLP",
        lineItems: [],
        milestone: "x",
      },
    });
    expect(invalid.status()).toBe(400);
  });
});
