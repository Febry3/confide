import { expect, test } from "@playwright/test";

function cookiePair(response: { headers(): Record<string, string> }): string {
  const raw = response.headers()["set-cookie"] ?? "";
  return raw.split(";")[0] ?? "";
}

async function registerOrg(request: import("@playwright/test").APIRequestContext, label: string) {
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const email = `${label.toLowerCase()}-${stamp}@confide.test`;
  const password = "RolePass!2026";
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
    userId: body.user.id as string,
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

test.describe("Payroll Operations role boundaries & cross-organization isolation", () => {
  test.beforeEach(async ({ request }) => {
    const reset = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(reset.status()).toBe(200);
  });

  test("auditor read-only, maker/checker permissions and cross-org 404/empty isolation across every new route", async ({ request }) => {
    const maker = await registerOrg(request, "RoleMaker");
    const checkerUser = await registerOrg(request, "RoleChecker");
    const auditorUser = await registerOrg(request, "RoleAuditor");
    await request.post("/api/members", {
      headers: { cookie: maker.cookie },
      data: { email: checkerUser.email, role: "mpc_approver" },
    });
    await request.post("/api/members", {
      headers: { cookie: maker.cookie },
      data: { email: auditorUser.email, role: "compliance_auditor" },
    });
    const checker = await loginAndSwitch(request, checkerUser.email, checkerUser.password, maker.org.id);
    const auditor = await loginAndSwitch(request, auditorUser.email, auditorUser.password, maker.org.id);
    const otherMaker = await registerOrg(request, "RoleOtherMaker");
    const otherCheckerUser = await registerOrg(request, "RoleOtherChecker");
    await request.post("/api/members", {
      headers: { cookie: otherMaker.cookie },
      data: { email: otherCheckerUser.email, role: "mpc_approver" },
    });
    const otherChecker = await loginAndSwitch(
      request,
      otherCheckerUser.email,
      otherCheckerUser.password,
      otherMaker.org.id,
    );

    const payee = await (
      await request.post("/api/payees", {
        headers: { cookie: maker.cookie },
        data: {
          name: "Role Payee",
          email: `role-payee-${Date.now()}@example.com`,
          type: "contractor",
          taxId: "TX-ROLE",
          kycVerified: true,
          payoutCurrency: "USD",
          defaultGrossAmount: "120.00",
        },
      })
    ).json();
    const draft = await (
      await request.post("/api/drafts", {
        headers: { cookie: maker.cookie },
        data: { payeeIds: [payee.id] },
      })
    ).json();
    const schedule = await (
      await request.post("/api/schedules", {
        headers: { cookie: maker.cookie },
        data: {
          name: "Role Schedule",
          cadence: "monthly",
          anchorDay: 25,
          timeZone: "UTC",
          payees: [{ payeeId: payee.id, amount: "120.00" }],
        },
      })
    ).json();

    const lockedDraft = await (
      await request.post("/api/drafts", {
        headers: { cookie: maker.cookie },
        data: {
          items: [
            {
              id: "INV-ROLE-001",
              recipientLabel: "Role Payee",
              recipientEmail: "role-claim@example.com",
              localCurrency: "CLP",
              localAmount: 1200000,
              kycVerified: true,
              taxId: "CL-771234",
              milestone: "Role test",
            },
          ],
        },
      })
    ).json();
    await request.post(`/api/drafts/${lockedDraft.id}/submit`, { headers: { cookie: maker.cookie } });
    await request.post(`/api/drafts/${lockedDraft.id}/approve`, { headers: { cookie: checker } });
    const locked = await request.post(`/api/drafts/${lockedDraft.id}/lock`, { headers: { cookie: checker } });
    expect(locked.status()).toBe(201);
    const batchId = String((await locked.json()).batch.batchId);

    for (const pathName of [
      "/api/payees",
      "/api/drafts",
      "/api/schedules",
      "/api/analytics",
      "/api/notifications",
      "/api/members",
      "/api/orgs/active",
    ]) {
      const read = await request.get(pathName, { headers: { cookie: auditor } });
      expect(read.status(), `auditor GET ${pathName}`).toBe(200);
    }
    const auditorExport = await request.get(
      `/api/analytics/export?batchId=${encodeURIComponent(batchId)}`,
      { headers: { cookie: auditor } },
    );
    expect(auditorExport.status()).toBe(200);

    const payeePayload = {
      name: "Auditor Payee",
      email: `auditor-payee-${Date.now()}@example.com`,
      payoutCurrency: "USD",
      defaultGrossAmount: "10.00",
    };
    const draftPayload = {
      items: [
        {
          id: "INV-ROLE-AUD",
          recipientLabel: "Auditor Draft",
          localCurrency: "USD",
          localAmount: 10,
          kycVerified: true,
          taxId: "TX-AUD",
          milestone: "Auditor",
        },
      ],
    };
    const schedulePayload = {
      name: "Auditor Schedule",
      cadence: "monthly",
      anchorDay: 25,
      timeZone: "UTC",
      payees: [{ payeeId: payee.id, amount: "10.00" }],
    };
    const auditorForbidden: Array<[string, string, Record<string, unknown> | undefined]> = [
      ["POST", "/api/payees", payeePayload],
      ["PATCH", `/api/payees/${payee.id}`, { name: "Nope" }],
      ["POST", `/api/payees/${payee.id}/active`, { active: false }],
      ["POST", "/api/payees/import", { csv: "name,email,type,payout_currency,default_gross_amount\nX,x@example.com,vendor,USD,1" }],
      ["POST", "/api/payees/start-run", { payeeIds: [payee.id] }],
      ["POST", "/api/drafts", draftPayload],
      ["PATCH", `/api/drafts/${draft.id}`, draftPayload],
      ["POST", `/api/drafts/${draft.id}/submit`, undefined],
      ["POST", `/api/drafts/${draft.id}/approve`, undefined],
      ["POST", `/api/drafts/${draft.id}/reject`, { reason: "no" }],
      ["POST", `/api/drafts/${draft.id}/lock`, undefined],
      ["POST", "/api/members", { email: `aud-${Date.now()}@confide.test`, role: "finance_admin" }],
      ["PATCH", `/api/members/${auditorUser.userId}`, { role: "finance_admin" }],
      ["POST", "/api/schedules", schedulePayload],
      ["PATCH", `/api/schedules/${schedule.id}`, { name: "Nope" }],
      ["POST", `/api/schedules/${schedule.id}/status`, { status: "paused" }],
      ["POST", `/api/schedules/${schedule.id}/run`, { action: "run-now" }],
      ["DELETE", `/api/schedules/${schedule.id}`, undefined],
      ["POST", `/api/batches/${batchId}/reminders`, { all: true }],
      ["PATCH", `/api/batches/${batchId}/expiry`, { expiresAt: new Date(Date.now() - 60_000).toISOString() }],
      ["POST", `/api/batches/${batchId}/cancel`, undefined],
      ["PATCH", "/api/orgs/active", { reminderDelayDays: 1 }],
    ];
    for (const [method, pathName, data] of auditorForbidden) {
      const response = await request.fetch(pathName, {
        method,
        headers: { cookie: auditor },
        ...(data !== undefined ? { data } : {}),
      });
      expect(response.status(), `auditor ${method} ${pathName}`).toBe(403);
      expect((await response.json()).error.code).toBe("ROLE_FORBIDDEN");
    }

    const crossReadPaths = [
      `/api/payees/${payee.id}`,
      `/api/drafts/${draft.id}`,
      `/api/schedules/${schedule.id}`,
      `/api/dashboard/batches/${batchId}`,
    ];
    for (const pathName of crossReadPaths) {
      const response = await request.get(pathName, { headers: { cookie: otherMaker.cookie } });
      expect(response.status(), `cross-org GET ${pathName}`).toBe(404);
    }
    const crossListPayees = await request.get("/api/payees", { headers: { cookie: otherMaker.cookie } });
    expect((await crossListPayees.json()).payees).toEqual([]);
    const crossListDrafts = await request.get("/api/drafts", { headers: { cookie: otherMaker.cookie } });
    expect((await crossListDrafts.json()).drafts).toEqual([]);
    const crossListSchedules = await request.get("/api/schedules", { headers: { cookie: otherMaker.cookie } });
    expect((await crossListSchedules.json()).schedules).toEqual([]);
    const crossAnalytics = await request.get("/api/analytics", { headers: { cookie: otherMaker.cookie } });
    expect((await crossAnalytics.json()).emptyState).toBe(true);
    const crossNotifications = await request.get("/api/notifications", { headers: { cookie: otherMaker.cookie } });
    expect((await crossNotifications.json()).notifications).toEqual([]);
    const crossMembers = await request.get("/api/members", { headers: { cookie: otherMaker.cookie } });
    expect((await crossMembers.json()).members).toHaveLength(2);
    expect(
      (await crossMembers.json()).members.every((member: { email: string }) =>
        [otherMaker.email.toLowerCase(), otherCheckerUser.email.toLowerCase()].includes(member.email),
      ),
    ).toBe(true);
    const crossExport = await request.get(
      `/api/analytics/export?batchId=${encodeURIComponent(batchId)}`,
      { headers: { cookie: otherMaker.cookie } },
    );
    expect(crossExport.status()).toBe(404);

    const crossMutations: Array<[string, string, string, Record<string, unknown> | undefined]> = [
      ["PATCH", `/api/payees/${payee.id}`, otherMaker.cookie, { name: "Hijack" }],
      ["POST", `/api/payees/${payee.id}/active`, otherMaker.cookie, { active: false }],
      ["PATCH", `/api/drafts/${draft.id}`, otherMaker.cookie, draftPayload],
      ["POST", `/api/drafts/${draft.id}/submit`, otherMaker.cookie, undefined],
      ["POST", `/api/drafts/${draft.id}/approve`, otherChecker, undefined],
      ["POST", `/api/drafts/${draft.id}/reject`, otherChecker, { reason: "no" }],
      ["POST", `/api/drafts/${draft.id}/lock`, otherChecker, undefined],
      ["PATCH", `/api/schedules/${schedule.id}`, otherMaker.cookie, { name: "Hijack" }],
      ["POST", `/api/schedules/${schedule.id}/status`, otherMaker.cookie, { status: "paused" }],
      ["POST", `/api/schedules/${schedule.id}/run`, otherMaker.cookie, { action: "run-now" }],
      ["DELETE", `/api/schedules/${schedule.id}`, otherMaker.cookie, undefined],
      ["POST", `/api/batches/${batchId}/reminders`, otherMaker.cookie, { all: true }],
      ["PATCH", `/api/batches/${batchId}/expiry`, otherMaker.cookie, { expiresAt: new Date(Date.now() - 60_000).toISOString() }],
      ["POST", `/api/batches/${batchId}/cancel`, otherChecker, undefined],
    ];
    for (const [method, pathName, cookie, data] of crossMutations) {
      const response = await request.fetch(pathName, {
        method,
        headers: { cookie },
        ...(data !== undefined ? { data } : {}),
      });
      expect(response.status(), `cross-org ${method} ${pathName}`).toBe(404);
    }

    const checkerForbidden: Array<[string, string, Record<string, unknown> | undefined]> = [
      ["POST", "/api/payees", payeePayload],
      ["POST", "/api/drafts", draftPayload],
      ["POST", `/api/drafts/${draft.id}/submit`, undefined],
      ["PATCH", `/api/drafts/${draft.id}`, draftPayload],
      ["POST", "/api/schedules", schedulePayload],
      ["POST", `/api/schedules/${schedule.id}/run`, { action: "run-now" }],
    ];
    for (const [method, pathName, data] of checkerForbidden) {
      const response = await request.fetch(pathName, {
        method,
        headers: { cookie: checker },
        ...(data !== undefined ? { data } : {}),
      });
      expect(response.status(), `checker ${method} ${pathName}`).toBe(403);
    }

    const makerForbidden: Array<[string, string, Record<string, unknown> | undefined]> = [
      ["POST", `/api/drafts/${draft.id}/approve`, undefined],
      ["POST", `/api/drafts/${draft.id}/reject`, { reason: "no" }],
      ["POST", `/api/drafts/${draft.id}/lock`, undefined],
      ["POST", `/api/batches/${batchId}/cancel`, undefined],
    ];
    for (const [method, pathName, data] of makerForbidden) {
      const response = await request.fetch(pathName, {
        method,
        headers: { cookie: maker.cookie },
        ...(data !== undefined ? { data } : {}),
      });
      expect(response.status(), `maker ${method} ${pathName}`).toBe(403);
    }

  });
});
