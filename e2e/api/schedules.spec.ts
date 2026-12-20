import { expect, test } from "@playwright/test";
import { computeNextRunAt } from "../../apps/web/lib/schedules/time";

const SCHEDULER_SECRET = process.env.SCHEDULER_SECRET ?? "";

function cookiePair(response: { headers(): Record<string, string> }): string {
  const raw = response.headers()["set-cookie"] ?? "";
  return raw.split(";")[0] ?? "";
}

async function registerOrg(request: import("@playwright/test").APIRequestContext, label: string) {
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const email = `${label.toLowerCase()}-${stamp}@confide.test`;
  const password = "SchedulePass!2026";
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
  return {
    cookie: cookiePair(response),
    org: body.activeOrg as { id: string; name: string },
    email,
    password,
  };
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

async function createPayee(
  request: import("@playwright/test").APIRequestContext,
  cookie: string,
  label: string,
  overrides: Record<string, unknown> = {},
) {
  const response = await request.post("/api/payees", {
    headers: { cookie },
    data: {
      name: label,
      email: `${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}@example.com`,
      type: "contractor",
      taxId: "ID-554321",
      kycVerified: true,
      payoutCurrency: "IDR",
      defaultGrossAmount: "18500000",
      ...overrides,
    },
  });
  expect(response.status()).toBe(201);
  return response.json();
}

test.describe("Recurring Payroll Schedules API", () => {
  test.beforeEach(async ({ request }) => {
    const reset = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(reset.status()).toBe(200);
  });

  test("computes next-run cadence dates deterministically", () => {
    const monthly = computeNextRunAt({
      cadence: "monthly",
      anchorDay: 25,
      timeZone: "UTC",
      from: new Date("2026-12-20T12:00:00.000Z"),
    });
    expect(monthly).toBe("2026-12-25T09:00:00.000Z");
    const nextMonthly = computeNextRunAt({
      cadence: "monthly",
      anchorDay: 25,
      timeZone: "UTC",
      from: new Date("2026-12-26T12:00:00.000Z"),
    });
    expect(nextMonthly).toBe("2027-01-25T09:00:00.000Z");

    const weekly = computeNextRunAt({
      cadence: "weekly",
      anchorDay: 0,
      timeZone: "UTC",
      from: new Date("2026-12-20T12:00:00.000Z"),
    });
    expect(weekly).toBe("2026-12-27T09:00:00.000Z");

    const biweekly = computeNextRunAt({
      cadence: "biweekly",
      anchorDay: 0,
      timeZone: "UTC",
      from: new Date("2026-12-20T12:00:00.000Z"),
    });
    const nextBiweekly = computeNextRunAt({
      cadence: "biweekly",
      anchorDay: 0,
      timeZone: "UTC",
      from: new Date(biweekly),
    });
    expect(new Date(nextBiweekly).getTime() - new Date(biweekly).getTime()).toBe(
      14 * 24 * 60 * 60 * 1000,
    );
  });

  test("CRUD, role enforcement, secured trigger, idempotency, notifications and checker approval", async ({ request }) => {
    const maker = await registerOrg(request, "SchedMaker");
    const checker = await registerOrg(request, "SchedChecker");
    const auditor = await registerOrg(request, "SchedAuditor");
    const other = await registerOrg(request, "SchedOther");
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

    const payee = await createPayee(request, maker.cookie, "Schedule Payee", {
      payoutCurrency: "CLP",
      defaultGrossAmount: "1200000",
    });

    const forbiddenCreate = await request.post("/api/schedules", {
      headers: { cookie: auditorCookie },
      data: {
        name: "Auditor schedule",
        cadence: "monthly",
        anchorDay: 25,
        timeZone: "Asia/Jakarta",
        payees: [{ payeeId: payee.id, amount: "1200000" }],
      },
    });
    expect(forbiddenCreate.status()).toBe(403);

    const weeklyAnchor = (new Date().getUTCDay() + 2) % 7;
    const initialDue = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const created = await request.post("/api/schedules", {
      headers: { cookie: maker.cookie },
      data: {
        name: "Weekly Payroll",
        cadence: "weekly",
        anchorDay: weeklyAnchor,
        timeZone: "UTC",
        payees: [{ payeeId: payee.id, amount: "1200000" }],
        nextRunAt: initialDue,
      },
    });
    expect(created.status()).toBe(201);
    const schedule = await created.json();
    expect(schedule).toMatchObject({
      orgId: maker.org.id,
      name: "Weekly Payroll",
      cadence: "weekly",
      anchorDay: weeklyAnchor,
      timeZone: "UTC",
      status: "active",
      nextRunAt: initialDue,
      lastRun: null,
    });
    expect(schedule.payees[0]).toMatchObject({ payeeId: payee.id, amount: "1200000.00" });

    const invalidAnchor = await request.post("/api/schedules", {
      headers: { cookie: maker.cookie },
      data: {
        name: "Bad anchor",
        cadence: "monthly",
        anchorDay: 0,
        timeZone: "UTC",
        payees: [{ payeeId: payee.id, amount: "10" }],
      },
    });
    expect(invalidAnchor.status()).toBe(400);

    const listAuditor = await request.get("/api/schedules", { headers: { cookie: auditorCookie } });
    expect(listAuditor.status()).toBe(200);
    expect((await listAuditor.json()).schedules).toHaveLength(1);
    const otherList = await request.get("/api/schedules", { headers: { cookie: other.cookie } });
    expect((await otherList.json()).schedules).toEqual([]);
    const otherGet = await request.get(`/api/schedules/${schedule.id}`, {
      headers: { cookie: other.cookie },
    });
    expect(otherGet.status()).toBe(404);

    const missingSecret = await request.post("/api/schedules/trigger");
    expect(missingSecret.status()).toBe(401);
    expect((await missingSecret.json()).error.code).toBe("MISSING_SCHEDULER_SECRET");
    const wrongSecret = await request.post("/api/schedules/trigger", {
      headers: { "x-scheduler-secret": "wrong-secret" },
    });
    expect(wrongSecret.status()).toBe(401);
    expect((await wrongSecret.json()).error.code).toBe("INVALID_SCHEDULER_SECRET");

    const triggered = await request.post("/api/schedules/trigger", {
      headers: { "x-scheduler-secret": SCHEDULER_SECRET },
    });
    expect(triggered.status()).toBe(200);
    const triggeredBody = await triggered.json();
    expect(triggeredBody.processed).toBe(1);
    expect(triggeredBody.skipped).toBe(0);
    const run = triggeredBody.runs[0];
    expect(run.scheduleId).toBe(schedule.id);
    expect(run.created).toBe(true);
    expect(run.run.status).toBe("succeeded");
    expect(run.run.draftId).toMatch(/^draft_/);

    const draftResponse = await request.get(`/api/drafts/${run.run.draftId}`, {
      headers: { cookie: checkerCookie },
    });
    expect(draftResponse.status()).toBe(200);
    const draft = await draftResponse.json();
    expect(draft).toMatchObject({
      source: "schedule",
      status: "submitted",
      draftedBy: { email: maker.email },
    });
    expect(draft.items[0].recipientLabel).toBe("Schedule Payee");

    const notifications = await (
      await request.get("/api/notifications", { headers: { cookie: checkerCookie } })
    ).json();
    expect(
      notifications.notifications.some(
        (notice: { metadata: { draftId?: string }; type: string }) =>
          notice.type === "draft_submitted" && notice.metadata.draftId === run.run.draftId,
      ),
    ).toBe(true);

    const emails = await (
      await request.get("/api/emails", { headers: { cookie: maker.cookie } })
    ).json();
    expect(
      emails.emails.some(
        (email: { type: string; recipientEmail: string; subject: string }) =>
          email.type === "approval" &&
          email.recipientEmail === checker.email.toLowerCase() &&
          email.subject.includes(run.run.draftId),
      ),
    ).toBe(true);

    const secondTrigger = await request.post("/api/schedules/trigger", {
      headers: { "x-scheduler-secret": SCHEDULER_SECRET },
    });
    expect((await secondTrigger.json()).processed).toBe(0);

    const draftsBefore = (
      await (await request.get("/api/drafts", { headers: { cookie: maker.cookie } })).json()
    ).drafts as Array<{ id: string }>;
    const rewind = await request.patch(`/api/schedules/${schedule.id}`, {
      headers: { cookie: maker.cookie },
      data: { nextRunAt: initialDue },
    });
    expect(rewind.status()).toBe(200);
    const idempotentTrigger = await request.post("/api/schedules/trigger", {
      headers: { "x-scheduler-secret": SCHEDULER_SECRET },
    });
    const idempotentBody = await idempotentTrigger.json();
    expect(idempotentBody.processed).toBe(1);
    expect(idempotentBody.skipped).toBe(1);
    expect(idempotentBody.runs[0].created).toBe(false);
    expect(idempotentBody.runs[0].run.draftId).toBe(run.run.draftId);
    const draftsAfter = (
      await (await request.get("/api/drafts", { headers: { cookie: maker.cookie } })).json()
    ).drafts as Array<{ id: string }>;
    expect(draftsAfter.length).toBe(draftsBefore.length);

    const approved = await request.post(`/api/drafts/${run.run.draftId}/approve`, {
      headers: { cookie: checkerCookie },
    });
    expect(approved.status()).toBe(200);
    const locked = await request.post(`/api/drafts/${run.run.draftId}/lock`, {
      headers: { cookie: checkerCookie },
    });
    expect(locked.status()).toBe(201);

    const paused = await request.post(`/api/schedules/${schedule.id}/status`, {
      headers: { cookie: maker.cookie },
      data: { status: "paused" },
    });
    expect(paused.status()).toBe(200);
    expect((await paused.json()).status).toBe("paused");
    const resumed = await request.post(`/api/schedules/${schedule.id}/status`, {
      headers: { cookie: maker.cookie },
      data: { status: "active" },
    });
    expect((await resumed.json()).status).toBe("active");

    const deleted = await request.delete(`/api/schedules/${schedule.id}`, {
      headers: { cookie: maker.cookie },
    });
    expect(deleted.status()).toBe(200);
    const forbiddenDelete = await request.delete(`/api/schedules/${schedule.id}`, {
      headers: { cookie: auditorCookie },
    });
    expect(forbiddenDelete.status()).toBe(403);

    const events = await (
      await request.get("/api/audit/events", { headers: { cookie: maker.cookie } })
    ).json();
    const types = events.events.map((event: { type: string }) => event.type);
    expect(types).toEqual(
      expect.arrayContaining([
        "SCHEDULE_CREATED",
        "SCHEDULE_UPDATED",
        "SCHEDULE_RUN_SUCCEEDED",
        "DRAFT_SUBMITTED",
        "DRAFT_NOTIFICATION_SENT",
        "SCHEDULE_PAUSED",
        "SCHEDULE_RESUMED",
        "SCHEDULE_DELETED",
      ]),
    );
  });

  test("records failure reasons for inactive payee, missing KYC and insufficient treasury", async ({ request }) => {
    const maker = await registerOrg(request, "SchedFailures");
    const activePayee = await createPayee(request, maker.cookie, "Active Failure Payee", {
      payoutCurrency: "CLP",
      defaultGrossAmount: "1200000",
    });
    const unverifiedPayee = await createPayee(request, maker.cookie, "Unverified Failure Payee", {
      payoutCurrency: "CLP",
      defaultGrossAmount: "1200000",
      kycVerified: false,
      taxId: "",
    });

    const inactiveSchedule = await (
      await request.post("/api/schedules", {
        headers: { cookie: maker.cookie },
        data: {
          name: "Inactive Payee Schedule",
          cadence: "monthly",
          anchorDay: 25,
          timeZone: "UTC",
          payees: [{ payeeId: activePayee.id, amount: "1200000" }],
          nextRunAt: "2026-01-01T00:00:00.000Z",
        },
      })
    ).json();
    await request.post(`/api/payees/${activePayee.id}/active`, {
      headers: { cookie: maker.cookie },
      data: { active: false },
    });
    const inactiveRun = await request.post(`/api/schedules/${inactiveSchedule.id}/run`, {
      headers: { cookie: maker.cookie },
      data: { action: "run-now" },
    });
    expect(inactiveRun.status()).toBe(200);
    const inactiveResult = await inactiveRun.json();
    expect(inactiveResult.run.status).toBe("failed");
    expect(inactiveResult.run.failureReason).toContain("inactive");
    expect(inactiveResult.draftId).toBeNull();

    await request.post(`/api/payees/${activePayee.id}/active`, {
      headers: { cookie: maker.cookie },
      data: { active: true },
    });
    const unverifiedSchedule = await (
      await request.post("/api/schedules", {
        headers: { cookie: maker.cookie },
        data: {
          name: "Unverified Payee Schedule",
          cadence: "monthly",
          anchorDay: 25,
          timeZone: "UTC",
          payees: [{ payeeId: unverifiedPayee.id, amount: "1200000" }],
          nextRunAt: "2026-01-01T00:00:00.000Z",
        },
      })
    ).json();
    const kycRun = await request.post(`/api/schedules/${unverifiedSchedule.id}/run`, {
      headers: { cookie: maker.cookie },
      data: { action: "simulate" },
    });
    const kycResult = await kycRun.json();
    expect(kycResult.run.status).toBe("failed");
    expect(kycResult.run.failureReason).toContain("MISSING_KYC");
    expect(kycResult.draftId).toBeNull();

    const treasurySchedule = await (
      await request.post("/api/schedules", {
        headers: { cookie: maker.cookie },
        data: {
          name: "Insufficient Treasury Schedule",
          cadence: "monthly",
          anchorDay: 25,
          timeZone: "UTC",
          payees: [{ payeeId: activePayee.id, amount: "1200000" }],
          nextRunAt: "2026-01-01T00:00:00.000Z",
        },
      })
    ).json();
    const lowBalance = await request.put("/api/treasury/stub-state", {
      data: { reset: true, usdcBalanceStroops: "1", usdcTrustlineActive: true },
    });
    expect(lowBalance.status()).toBe(200);
    const treasuryRun = await request.post(`/api/schedules/${treasurySchedule.id}/run`, {
      headers: { cookie: maker.cookie },
      data: { action: "run-now" },
    });
    const treasuryResult = await treasuryRun.json();
    expect(treasuryResult.run.status).toBe("failed");
    expect(treasuryResult.run.failureReason).toContain("Insufficient treasury balance");
    expect(treasuryResult.draftId).toBeNull();

    const events = await (
      await request.get("/api/audit/events", { headers: { cookie: maker.cookie } })
    ).json();
    expect(
      events.events.filter((event: { type: string }) => event.type === "SCHEDULE_RUN_FAILED").length,
    ).toBeGreaterThanOrEqual(3);
  });

  test("Run now and Simulate next period create drafts immediately and advance nextRunAt", async ({ request }) => {
    const maker = await registerOrg(request, "SchedManual");
    const payee = await createPayee(request, maker.cookie, "Manual Schedule Payee", {
      payoutCurrency: "TRY",
      defaultGrossAmount: "42000",
    });
    const created = await (
      await request.post("/api/schedules", {
        headers: { cookie: maker.cookie },
        data: {
          name: "Manual Demo Schedule",
          cadence: "monthly",
          anchorDay: 25,
          timeZone: "UTC",
          payees: [{ payeeId: payee.id, amount: "42000" }],
          nextRunAt: "2027-06-25T09:00:00.000Z",
        },
      })
    ).json();
    const runNow = await request.post(`/api/schedules/${created.id}/run`, {
      headers: { cookie: maker.cookie },
      data: { action: "run-now" },
    });
    expect(runNow.status()).toBe(200);
    const runNowBody = await runNow.json();
    expect(runNowBody.run.status).toBe("succeeded");
    expect(runNowBody.run.trigger).toBe("run-now");
    expect(runNowBody.run.draftId).toMatch(/^draft_/);
    const afterRun = await (
      await request.get(`/api/schedules/${created.id}`, { headers: { cookie: maker.cookie } })
    ).json();
    expect(afterRun.nextRunAt).toBe("2027-07-25T09:00:00.000Z");
    expect(afterRun.lastRun.draftId).toBe(runNowBody.run.draftId);

    const simulate = await request.post(`/api/schedules/${created.id}/run`, {
      headers: { cookie: maker.cookie },
      data: { action: "simulate" },
    });
    expect(simulate.status()).toBe(200);
    const simulateBody = await simulate.json();
    expect(simulateBody.run.status).toBe("succeeded");
    expect(simulateBody.run.trigger).toBe("simulate");
    expect(simulateBody.run.draftId).not.toBe(runNowBody.run.draftId);
    const afterSimulate = await (
      await request.get(`/api/schedules/${created.id}`, { headers: { cookie: maker.cookie } })
    ).json();
    expect(afterSimulate.nextRunAt).toBe("2027-08-25T09:00:00.000Z");

    const drafts = await (await request.get("/api/drafts", { headers: { cookie: maker.cookie } })).json();
    expect(
      drafts.drafts.filter((draft: { source: string }) => draft.source === "schedule"),
    ).toHaveLength(2);
  });
});
