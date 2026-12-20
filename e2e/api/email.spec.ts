import { expect, test } from "@playwright/test";
import { buildConfig } from "../../apps/web/lib/config";

const approvedItems = [
  {
    id: "INV-CLP-001",
    recipientLabel: "Ana Rojas",
    localCurrency: "CLP",
    localAmount: 1200000,
    kycVerified: true,
    taxId: "CL-771234",
    milestone: "November remote payroll",
    dueDate: "2026-12-20",
  },
  {
    id: "INV-TRY-002",
    recipientLabel: "Emre Yilmaz",
    localCurrency: "TRY",
    localAmount: 42000,
    kycVerified: true,
    taxId: "TR-998812",
    milestone: "November remote payroll",
    dueDate: "2026-12-20",
  },
  {
    id: "INV-IDR-003",
    recipientLabel: "Siti Pratama",
    localCurrency: "IDR",
    localAmount: 18500000,
    kycVerified: true,
    taxId: "VERIFIED-ON-FILE",
    milestone: "November remote payroll",
    dueDate: "2026-12-20",
  },
];

const TOTAL_STROOPS = "36435000000";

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
      password: "EmailPass!2026",
      organizationName: `${label} Org ${stamp}`,
    },
  });
  expect(response.status()).toBe(201);
  const body = await response.json();
  return { cookie: cookiePair(response), org: body.activeOrg as { id: string; name: string } };
}

test.describe("Private email dispatch, Sandbox Inbox adapter & confidential claim email APIs", () => {
  test.beforeEach(async ({ request }) => {
    const response = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(response.status()).toBe(200);
  });

  test("validates [email] config: stub works out of box and live mode requires Resend or Gmail credentials", () => {
    const managedKeys = [
      "EMAIL_ADAPTER_MODE",
      "EMAIL_PROVIDER",
      "EMAIL_RESEND_API_KEY",
      "EMAIL_FROM_EMAIL",
      "EMAIL_FROM_NAME",
      "GMAIL_USERNAME",
      "GMAIL_APP_PASSWORD",
      "GMAIL_FROM_NAME",
      "GMAIL_SMTP_TIMEOUT",
    ] as const;
    const previous = new Map<string, string | undefined>(
      managedKeys.map((key) => [key, process.env[key]]),
    );
    try {
      for (const key of managedKeys) delete process.env[key];
      const stubConfig = buildConfig();
      expect(stubConfig.email.adapterMode).toBe("stub");

      process.env.EMAIL_ADAPTER_MODE = "live";
      process.env.EMAIL_RESEND_API_KEY = "";
      expect(() => buildConfig()).toThrow(/Invalid configuration/);

      process.env.EMAIL_RESEND_API_KEY = "re_sandbox_test_key";
      process.env.EMAIL_FROM_EMAIL = "payroll@example.com";
      const liveConfig = buildConfig();
      expect(liveConfig.email).toMatchObject({
        adapterMode: "live",
        provider: "resend",
        resendApiKey: "re_sandbox_test_key",
        fromEmail: "payroll@example.com",
      });

      process.env.EMAIL_PROVIDER = "gmail";
      delete process.env.GMAIL_USERNAME;
      delete process.env.GMAIL_APP_PASSWORD;
      expect(() => buildConfig()).toThrow(/Invalid configuration/);

      process.env.GMAIL_USERNAME = "sender@gmail.com";
      process.env.GMAIL_APP_PASSWORD = "abcd efgh ijkl mnop";
      process.env.GMAIL_FROM_NAME = "KailoPay";
      process.env.GMAIL_SMTP_TIMEOUT = "30s";
      const gmailConfig = buildConfig();
      expect(gmailConfig.email).toMatchObject({
        adapterMode: "live",
        provider: "gmail",
        gmailUsername: "sender@gmail.com",
        gmailAppPassword: "abcd efgh ijkl mnop",
        fromEmail: "sender@gmail.com",
        fromName: "KailoPay",
        gmailSmtpTimeout: "30s",
      });
    } finally {
      for (const key of managedKeys) {
        const value = previous.get(key);
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  test("public config exposes email adapter metadata without provider secrets", async ({ request }) => {
    const response = await request.get("/api/config");
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.email).toMatchObject({
      adapterMode: "stub",
      fromEmail: "payroll@confide.test",
      fromName: "Confide Payroll",
    });
    expect(JSON.stringify(body)).not.toContain("resendApiKey");
    expect(JSON.stringify(body)).not.toContain("resend_api_key");
  });

  test("sends branded invoice email through Sandbox adapter, logs receipt and audit event", async ({ request }) => {
    const { cookie } = await registerOrg(request, "MailInvoice");
    const invoiceResponse = await request.post("/api/invoices", {
      headers: { cookie },
      data: {
        recipientName: "Ana Rojas",
        recipientEmail: "ana.rojas@example.com",
        taxId: "CL-771234",
        kycVerified: true,
        currency: "CLP",
        lineItems: [{ description: "Monthly payroll", amount: 1200000 }],
        milestone: "November remote payroll",
        dueDate: "2026-12-20",
      },
    });
    expect(invoiceResponse.status()).toBe(201);
    const invoice = await invoiceResponse.json();

    const sent = await request.post("/api/emails/invoice", {
      headers: { cookie },
      data: { invoiceId: invoice.id },
    });
    expect(sent.status()).toBe(201);
    const record = await sent.json();
    expect(record).toMatchObject({
      type: "invoice",
      recipientEmail: "ana.rojas@example.com",
      status: "delivered_sandbox",
      deliveryMode: "sandbox",
      invoiceId: invoice.id,
    });
    expect(record.providerMessageId).toMatch(/^sandbox_/);
    expect(record.html).toContain("Ana Rojas");
    expect(record.html).toContain(invoice.id);
    expect(record.html).toContain("Invoice / Payslip Notification");
    expect(record.subject).toContain(invoice.id);

    const list = await (await request.get("/api/emails", { headers: { cookie } })).json();
    expect(list.emails).toHaveLength(1);
    expect(list.emails[0].id).toBe(record.id);

    const events = await (await request.get("/api/audit/events", { headers: { cookie } })).json();
    expect(events.events.map((event: { type: string }) => event.type)).toContain("EMAIL_DISPATCHED");
  });

  test("attaches contractor emails, dispatches single and bulk Confidential Payout Claim Emails, and scopes logs per org", async ({ request }) => {
    const first = await registerOrg(request, "MailClaim");
    const second = await registerOrg(request, "MailOther");
    const batchId = `batch-mail-${Date.now()}`;
    const lock = await request.post("/api/batches/lock", {
      headers: { cookie: first.cookie },
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS, batchId },
    });
    expect(lock.status()).toBe(201);

    const contacts = [
      { invoiceId: "INV-CLP-001", email: "ana@example.com" },
      { invoiceId: "INV-TRY-002", email: "emre@example.com" },
      { invoiceId: "INV-IDR-003", email: "siti@example.com" },
    ];
    const attached = await request.patch(`/api/batches/${batchId}/contacts`, {
      headers: { cookie: first.cookie },
      data: { contacts },
    });
    expect(attached.status()).toBe(200);
    const attachedBody = await attached.json();
    expect(attachedBody.claims[0].recipientEmail).toBe("ana@example.com");

    const single = await request.post("/api/emails/claim", {
      headers: { cookie: first.cookie },
      data: {
        batchId,
        invoiceId: "INV-CLP-001",
        recipientEmail: "ana@example.com",
      },
    });
    expect(single.status()).toBe(201);
    const singleBody = await single.json();
    expect(singleBody).toMatchObject({
      type: "claim",
      recipientEmail: "ana@example.com",
      status: "delivered_sandbox",
      deliveryMode: "sandbox",
      batchId,
      invoiceId: "INV-CLP-001",
    });
    expect(singleBody.claimLink).toMatch(/\/claim\//);
    expect(singleBody.html).toContain("Claim USDC Privately with Passkey");
    expect(singleBody.html).toContain(singleBody.claimLink);
    expect(singleBody.html).not.toContain("Emre Yilmaz");
    expect(singleBody.html).not.toContain("Siti Pratama");

    const bulk = await request.post("/api/emails/claim", {
      headers: { cookie: first.cookie },
      data: { batchId, dispatchAll: true, contacts },
    });
    expect(bulk.status()).toBe(200);
    const bulkBody = await bulk.json();
    expect(bulkBody.count).toBe(3);
    expect(bulkBody.emails).toHaveLength(3);
    expect(bulkBody.dispatched).toHaveLength(3);
    expect(new Set(bulkBody.emails.map((email: { recipientEmail: string }) => email.recipientEmail))).toEqual(
      new Set(["ana@example.com", "emre@example.com", "siti@example.com"]),
    );
    for (const email of bulkBody.emails) {
      expect(email.html).toContain("Claim USDC Privately with Passkey");
      expect(email.claimLink).toMatch(/\/claim\//);
    }

    const log = await (await request.get("/api/emails", { headers: { cookie: first.cookie } })).json();
    expect(log.emails).toHaveLength(4);
    expect(log.emails.every((email: { type: string }) => email.type === "claim")).toBe(true);

    const otherLog = await (await request.get("/api/emails", { headers: { cookie: second.cookie } })).json();
    expect(otherLog.emails).toEqual([]);

    const foreignSingle = await request.post("/api/emails/claim", {
      headers: { cookie: second.cookie },
      data: { batchId, invoiceId: "INV-CLP-001", recipientEmail: "ana@example.com" },
    });
    expect(foreignSingle.status()).toBe(404);
  });

  test("blocks bulk claim dispatch when contractor emails are missing", async ({ request }) => {
    const { cookie } = await registerOrg(request, "MailMissing");
    const batchId = `batch-mail-missing-${Date.now()}`;
    const lock = await request.post("/api/batches/lock", {
      headers: { cookie },
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS, batchId },
    });
    expect(lock.status()).toBe(201);
    const bulk = await request.post("/api/emails/claim", {
      headers: { cookie },
      data: { batchId, dispatchAll: true },
    });
    expect(bulk.status()).toBe(400);
    const body = await bulk.json();
    expect(body.error.code).toBe("MISSING_RECIPIENT_EMAIL");
    expect(body.error.details.length).toBeGreaterThanOrEqual(3);

    const invalid = await request.post("/api/emails/invoice", {
      headers: { cookie },
      data: { invoiceId: "" },
    });
    expect(invalid.status()).toBe(400);
  });
});
