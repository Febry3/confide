import path from "node:path";
import { expect, test } from "@playwright/test";
import { generateClaimProof, parseClaimCredential } from "@payroll/zk-compliance";

const SCHEDULER_SECRET = process.env.SCHEDULER_SECRET ?? "";
const recipientAddress = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
const artifacts = {
  wasm: path.resolve(__dirname, "../../circom/build/payroll_compliance_js/payroll_compliance.wasm"),
  zkey: path.resolve(__dirname, "../../circom/build/payroll_compliance_final.zkey"),
};

function cookiePair(response: { headers(): Record<string, string> }): string {
  const raw = response.headers()["set-cookie"] ?? "";
  return raw.split(";")[0] ?? "";
}

async function registerOrg(request: import("@playwright/test").APIRequestContext, label: string) {
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const email = `${label.toLowerCase()}-${stamp}@confide.test`;
  const password = "ReminderPass!2026";
  const response = await request.post("/api/auth/register", {
    data: {
      name: `${label} Manager`,
      email,
      password,
      organizationName: `${label} Org ${stamp}`,
    },
  });
  expect(response.status()).toBe(201);
  const body = await response.json();
  return { cookie: cookiePair(response), org: body.activeOrg as { id: string; name: string }, email, password };
}

async function loginAndSwitch(
  request: import("@playwright/test").APIRequestContext,
  email: string,
  password: string,
  orgId: string,
) {
  const login = await request.post("/api/auth/login", { data: { email, password } });
  expect(login.status()).toBe(200);
  const switched = await request.post("/api/orgs/switch", {
    headers: { cookie: cookiePair(login) },
    data: { orgId },
  });
  expect(switched.status()).toBe(200);
  return cookiePair(switched);
}

async function lockBatchViaDraft(
  request: import("@playwright/test").APIRequestContext,
  makerCookie: string,
  checkerCookie: string,
  items: Array<Record<string, unknown>>,
) {
  const draftResponse = await request.post("/api/drafts", {
    headers: { cookie: makerCookie },
    data: { source: "manual", items },
  });
  expect(draftResponse.status()).toBe(201);
  const draft = await draftResponse.json();
  const submitted = await request.post(`/api/drafts/${draft.id}/submit`, {
    headers: { cookie: makerCookie },
  });
  expect(submitted.status()).toBe(200);
  const approved = await request.post(`/api/drafts/${draft.id}/approve`, {
    headers: { cookie: checkerCookie },
  });
  expect(approved.status()).toBe(200);
  const locked = await request.post(`/api/drafts/${draft.id}/lock`, {
    headers: { cookie: checkerCookie },
  });
  expect(locked.status()).toBe(201);
  return (await locked.json()).batch as {
    batchId: string;
    claims: Array<{ invoiceId: string; claimLink: string; recipientEmail?: string }>;
  };
}

function batchItems(prefix: string) {
  return [
    {
      id: `${prefix}-001`,
      recipientLabel: "Ana Rojas",
      recipientEmail: "ana-reminders@example.com",
      localCurrency: "CLP",
      localAmount: 1200000,
      kycVerified: true,
      taxId: "CL-771234",
      milestone: "Reminder test",
      dueDate: "2026-12-20",
    },
    {
      id: `${prefix}-002`,
      recipientLabel: "Emre Yilmaz",
      recipientEmail: "emre-reminders@example.com",
      localCurrency: "TRY",
      localAmount: 42000,
      kycVerified: true,
      taxId: "TR-998812",
      milestone: "Reminder test",
      dueDate: "2026-12-20",
    },
  ];
}

async function claimOne(
  request: import("@playwright/test").APIRequestContext,
  batch: { batchId: string; claims: Array<{ invoiceId: string; claimLink: string }> },
  invoiceId: string,
) {
  const claim = batch.claims.find((entry) => entry.invoiceId === invoiceId);
  expect(claim).toBeTruthy();
  const token = String(claim?.claimLink).split("/claim/")[1] ?? "";
  const credential = parseClaimCredential(token);
  const proof = await generateClaimProof({ credential, recipientAddress, artifacts });
  const response = await request.post("/api/claims/submit", {
    data: {
      batchId: batch.batchId,
      recipientAddress,
      proof: proof.proof,
      publicSignals: proof.publicSignals,
    },
  });
  expect(response.status()).toBe(200);
  return response.json();
}

test.describe("Claim Reminders API & Private My Payouts invariants", () => {
  test.beforeEach(async ({ request }) => {
    const reset = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(reset.status()).toBe(200);
  });

  test("timing, caps, stopping after claim, manual reminder, roles, audit and no server-side payout history", async ({ request }) => {
    const maker = await registerOrg(request, "RemindMaker");
    const checker = await registerOrg(request, "RemindChecker");
    const auditor = await registerOrg(request, "RemindAuditor");
    const other = await registerOrg(request, "RemindOther");
    await request.post("/api/members", {
      headers: { cookie: maker.cookie },
      data: { email: checker.email, role: "mpc_approver" },
    });
    await request.post("/api/members", {
      headers: { cookie: maker.cookie },
      data: { email: auditor.email, role: "compliance_auditor" },
    });
    const checkerCookie = await loginAndSwitch(request, checker.email, checker.password, maker.org.id);
    const auditorCookie = await loginAndSwitch(request, auditor.email, auditor.password, maker.org.id);

    const batch = await lockBatchViaDraft(request, maker.cookie, checkerCookie, batchItems("INV-RM"));

    const policy = await request.patch("/api/orgs/active", {
      headers: { cookie: maker.cookie },
      data: { reminderDelayDays: 7, reminderMaxCount: 2 },
    });
    expect(policy.status()).toBe(200);
    const policyBody = await policy.json();
    expect(policyBody.org).toMatchObject({ reminderDelayDays: 7, reminderMaxCount: 2 });

    const unauthorizedTrigger = await request.post("/api/reminders/trigger", {
      headers: { "x-scheduler-secret": "wrong" },
    });
    expect(unauthorizedTrigger.status()).toBe(401);
    const missingSecret = await request.post("/api/reminders/trigger");
    expect(missingSecret.status()).toBe(401);

    const notDue = await request.post("/api/reminders/trigger", {
      headers: { "x-scheduler-secret": SCHEDULER_SECRET },
    });
    expect(notDue.status()).toBe(200);
    expect((await notDue.json()).sent).toBe(0);

    await request.patch("/api/orgs/active", {
      headers: { cookie: maker.cookie },
      data: { reminderDelayDays: 0, reminderMaxCount: 2 },
    });
    const first = await request.post("/api/reminders/trigger", {
      headers: { "x-scheduler-secret": SCHEDULER_SECRET },
    });
    expect(first.status()).toBe(200);
    const firstBody = await first.json();
    expect(firstBody.sent).toBe(2);
    expect(firstBody.reminders.map((item: { invoiceId: string }) => item.invoiceId).sort()).toEqual([
      "INV-RM-001",
      "INV-RM-002",
    ]);
    expect(firstBody.reminders.every((item: { reminderCount: number }) => item.reminderCount === 1)).toBe(
      true,
    );

    const detailAfterFirst = await (
      await request.get(`/api/dashboard/batches/${batch.batchId}`, {
        headers: { cookie: auditorCookie },
      })
    ).json();
    expect(
      detailAfterFirst.claims.every(
        (claim: { reminderCount: number; lastRemindedAt: string | null }) =>
          claim.reminderCount === 1 && claim.lastRemindedAt !== null,
      ),
    ).toBe(true);

    const emailsAfterFirst = await (
      await request.get("/api/emails", { headers: { cookie: maker.cookie } })
    ).json();
    const reminders = emailsAfterFirst.emails.filter(
      (email: { type: string }) => email.type === "reminder",
    );
    expect(reminders).toHaveLength(2);
    expect(reminders.map((email: { recipientEmail: string }) => email.recipientEmail).sort()).toEqual([
      "ana-reminders@example.com",
      "emre-reminders@example.com",
    ]);
    expect(reminders[0].subject).toContain("Reminder #1");

    const second = await request.post("/api/reminders/trigger", {
      headers: { "x-scheduler-secret": SCHEDULER_SECRET },
    });
    expect((await second.json()).sent).toBe(2);
    const third = await request.post("/api/reminders/trigger", {
      headers: { "x-scheduler-secret": SCHEDULER_SECRET },
    });
    expect((await third.json()).sent).toBe(0);
    const detailAtCap = await (
      await request.get(`/api/dashboard/batches/${batch.batchId}`, {
        headers: { cookie: auditorCookie },
      })
    ).json();
    expect(detailAtCap.claims.every((claim: { reminderCount: number }) => claim.reminderCount === 2)).toBe(
      true,
    );

    const batch2 = await lockBatchViaDraft(request, maker.cookie, checkerCookie, batchItems("INV-RM2"));
    await request.patch("/api/orgs/active", {
      headers: { cookie: maker.cookie },
      data: { reminderDelayDays: 0, reminderMaxCount: 2 },
    });
    await claimOne(request, batch2, "INV-RM2-001");
    const stopAfterClaim = await request.post("/api/reminders/trigger", {
      headers: { "x-scheduler-secret": SCHEDULER_SECRET },
    });
    const stopBody = await stopAfterClaim.json();
    expect(stopBody.sent).toBe(1);
    expect(stopBody.reminders[0].invoiceId).toBe("INV-RM2-002");
    const detail2 = await (
      await request.get(`/api/dashboard/batches/${batch2.batchId}`, {
        headers: { cookie: auditorCookie },
      })
    ).json();
    const claimedClaim = detail2.claims.find(
      (claim: { invoiceId: string }) => claim.invoiceId === "INV-RM2-001",
    );
    expect(claimedClaim.reminderCount).toBe(0);
    expect(claimedClaim.claimed).toBe(true);

    const batch3 = await lockBatchViaDraft(request, maker.cookie, checkerCookie, batchItems("INV-RM3"));
    await request.patch("/api/orgs/active", {
      headers: { cookie: maker.cookie },
      data: { reminderDelayDays: 7, reminderMaxCount: 3 },
    });
    const auditorSend = await request.post(
      `/api/batches/${batch3.batchId}/reminders`,
      { headers: { cookie: auditorCookie }, data: { all: true } },
    );
    expect(auditorSend.status()).toBe(403);
    const checkerSend = await request.post(
      `/api/batches/${batch3.batchId}/reminders`,
      { headers: { cookie: checkerCookie }, data: { all: true } },
    );
    expect(checkerSend.status()).toBe(403);
    const crossSend = await request.post(
      `/api/batches/${batch3.batchId}/reminders`,
      { headers: { cookie: other.cookie }, data: { all: true } },
    );
    expect(crossSend.status()).toBe(404);

    const manualSingle = await request.post(
      `/api/batches/${batch3.batchId}/reminders`,
      {
        headers: { cookie: maker.cookie },
        data: { invoiceId: "INV-RM3-001", recipientEmail: "manual-ana@example.com" },
      },
    );
    expect(manualSingle.status()).toBe(200);
    const manualSingleBody = await manualSingle.json();
    expect(manualSingleBody).toMatchObject({ count: 1, skipped: 0 });
    expect(manualSingleBody.reminders[0]).toMatchObject({
      invoiceId: "INV-RM3-001",
      recipientEmail: "manual-ana@example.com",
      reminderCount: 1,
    });

    const detail3 = await (
      await request.get(`/api/dashboard/batches/${batch3.batchId}`, {
        headers: { cookie: maker.cookie },
      })
    ).json();
    const updatedClaim = detail3.claims.find(
      (claim: { invoiceId: string }) => claim.invoiceId === "INV-RM3-001",
    );
    expect(updatedClaim.recipientEmail).toBe("manual-ana@example.com");
    expect(updatedClaim.reminderCount).toBe(1);

    await claimOne(request, batch3, "INV-RM3-001");
    const manualClaimed = await request.post(
      `/api/batches/${batch3.batchId}/reminders`,
      { headers: { cookie: maker.cookie }, data: { invoiceId: "INV-RM3-001" } },
    );
    expect(manualClaimed.status()).toBe(409);
    expect((await manualClaimed.json()).error.code).toBe("CLAIM_ALREADY_CLAIMED");

    const manualAll = await request.post(
      `/api/batches/${batch3.batchId}/reminders`,
      { headers: { cookie: maker.cookie }, data: { all: true } },
    );
    expect(manualAll.status()).toBe(200);
    const manualAllBody = await manualAll.json();
    expect(manualAllBody.count).toBe(1);
    expect(manualAllBody.reminders[0]).toMatchObject({
      invoiceId: "INV-RM3-002",
      reminderCount: 1,
    });

    const events = await (
      await request.get("/api/audit/events", { headers: { cookie: maker.cookie } })
    ).json();
    const reminderEvents = events.events.filter(
      (event: { type: string }) => event.type === "CLAIM_REMINDER_SENT",
    );
    expect(reminderEvents.length).toBeGreaterThanOrEqual(7);
    expect(reminderEvents.some((event: { metadata: { automatic?: string } }) => event.metadata.automatic === "false")).toBe(
      true,
    );

    const myPayoutsEndpoint = await request.get("/api/my-payouts");
    expect(myPayoutsEndpoint.status()).toBe(404);
    const historyEndpoint = await request.get("/api/claims/history");
    expect(historyEndpoint.status()).toBe(404);
    const claimsStatus = await (
      await request.get(`/api/claims/status?batchId=${batch.batchId}&nullifierHex=${"0".repeat(64)}`)
    ).json();
    expect(Object.keys(claimsStatus)).toEqual(["used"]);
  });
});
