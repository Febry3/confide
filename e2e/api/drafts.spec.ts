import { expect, test } from "@playwright/test";

const sampleItems = [
  {
    id: "INV-DRAFT-001",
    recipientLabel: "Ana Rojas",
    recipientEmail: "ana@example.com",
    localCurrency: "CLP",
    localAmount: 1200000,
    kycVerified: true,
    taxId: "CL-771234",
    milestone: "Approval workflow test",
    dueDate: "2026-12-20",
  },
];

function cookiePair(response: { headers(): Record<string, string> }): string {
  const raw = response.headers()["set-cookie"] ?? "";
  return raw.split(";")[0] ?? "";
}

async function registerOrg(request: import("@playwright/test").APIRequestContext, label: string) {
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const email = `${label.toLowerCase()}-${stamp}@confide.test`;
  const password = "ApprovalPass!2026";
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
  const loginCookie = cookiePair(login);
  const switched = await request.post("/api/orgs/switch", {
    headers: { cookie: loginCookie },
    data: { orgId },
  });
  expect(switched.status()).toBe(200);
  return cookiePair(switched);
}

test.describe("Maker/Checker approval workflow & role enforcement", () => {
  test.beforeEach(async ({ request }) => {
    const reset = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(reset.status()).toBe(200);
  });

  test("member roles, invites, demo role sign-ins and audit trail", async ({ request }) => {
    const maker = await registerOrg(request, "MembersMaker");
    const checker = await registerOrg(request, "MembersChecker");
    const auditor = await registerOrg(request, "MembersAuditor");

    const makerSession = await request.get("/api/auth/session", {
      headers: { cookie: maker.cookie },
    });
    expect((await makerSession.json()).activeOrgRole).toBe("finance_admin");

    const inviteChecker = await request.post("/api/members", {
      headers: { cookie: maker.cookie },
      data: { email: checker.email, role: "mpc_approver" },
    });
    expect(inviteChecker.status()).toBe(201);
    expect(await inviteChecker.json()).toMatchObject({
      invited: true,
      email: checker.email.toLowerCase(),
      role: "mpc_approver",
      existingUser: true,
    });

    const inviteAuditor = await request.post("/api/members", {
      headers: { cookie: maker.cookie },
      data: { email: auditor.email, role: "compliance_auditor" },
    });
    expect(inviteAuditor.status()).toBe(201);

    const inviteFuture = await request.post("/api/members", {
      headers: { cookie: maker.cookie },
      data: { email: `future-${Date.now()}@confide.test`, role: "finance_admin" },
    });
    expect(inviteFuture.status()).toBe(201);
    expect((await inviteFuture.json()).existingUser).toBe(false);

    const duplicateInvite = await request.post("/api/members", {
      headers: { cookie: maker.cookie },
      data: { email: checker.email, role: "mpc_approver" },
    });
    expect(duplicateInvite.status()).toBe(409);

    const membersBody = await (
      await request.get("/api/members", { headers: { cookie: maker.cookie } })
    ).json();
    expect(membersBody.members).toHaveLength(3);
    expect(membersBody.members.map((m: { role: string }) => m.role)).toEqual(
      expect.arrayContaining(["finance_admin", "mpc_approver", "compliance_auditor"]),
    );
    expect(membersBody.invites.length).toBe(1);

    const checkerCookie = await loginAndSwitch(
      request,
      checker.email,
      checker.password,
      maker.org.id,
    );
    const checkerSession = await (
      await request.get("/api/auth/session", { headers: { cookie: checkerCookie } })
    ).json();
    expect(checkerSession.activeOrg.id).toBe(maker.org.id);
    expect(checkerSession.activeOrgRole).toBe("mpc_approver");

    const auditorCookie = await loginAndSwitch(
      request,
      auditor.email,
      auditor.password,
      maker.org.id,
    );

    const forbiddenInvite = await request.post("/api/members", {
      headers: { cookie: auditorCookie },
      data: { email: `nope-${Date.now()}@confide.test`, role: "finance_admin" },
    });
    expect(forbiddenInvite.status()).toBe(403);
    expect((await forbiddenInvite.json()).error.code).toBe("ROLE_FORBIDDEN");

    const roleChange = await request.patch(`/api/members/${auditor.userId}`, {
      headers: { cookie: maker.cookie },
      data: { role: "finance_admin" },
    });
    expect(roleChange.status()).toBe(200);
    expect((await roleChange.json()).role).toBe("finance_admin");
    const restore = await request.patch(`/api/members/${auditor.userId}`, {
      headers: { cookie: maker.cookie },
      data: { role: "compliance_auditor" },
    });
    expect(restore.status()).toBe(200);

    const invalidRole = await request.patch(`/api/members/${auditor.userId}`, {
      headers: { cookie: maker.cookie },
      data: { role: "super_admin" },
    });
    expect(invalidRole.status()).toBe(400);

    for (const [role, expectedEmail, expectedRole] of [
      ["maker", "demo.maker@confide.test", "finance_admin"],
      ["checker", "demo.checker@confide.test", "mpc_approver"],
      ["auditor", "demo.auditor@confide.test", "compliance_auditor"],
    ] as const) {
      const demo = await request.post("/api/auth/demo", { data: { role } });
      expect(demo.status()).toBe(200);
      const body = await demo.json();
      expect(body.user.email).toBe(expectedEmail);
      expect(body.activeOrgRole).toBe(expectedRole);
    }
    const defaultDemo = await request.post("/api/auth/demo");
    expect(defaultDemo.status()).toBe(200);
    const defaultBody = await defaultDemo.json();
    expect(defaultBody.user.email).toBe("demo@confide.test");
    expect(defaultBody.activeOrgRole).toBe("finance_admin_approver");

    const events = await (
      await request.get("/api/audit/events", { headers: { cookie: maker.cookie } })
    ).json();
    const types = events.events.map((event: { type: string }) => event.type);
    expect(types).toEqual(
      expect.arrayContaining(["MEMBER_INVITED", "MEMBER_ROLE_CHANGED"]),
    );
  });

  test("draft lifecycle, self-approval block, post-approval edit invalidation, org isolation and auditor read-only", async ({ request }) => {
    const maker = await registerOrg(request, "DraftMaker");
    const checker = await registerOrg(request, "DraftChecker");
    const auditor = await registerOrg(request, "DraftAuditor");
    const other = await registerOrg(request, "DraftOther");

    await request.post("/api/members", {
      headers: { cookie: maker.cookie },
      data: { email: checker.email, role: "mpc_approver" },
    });
    await request.post("/api/members", {
      headers: { cookie: maker.cookie },
      data: { email: auditor.email, role: "compliance_auditor" },
    });
    const checkerCookie = await loginAndSwitch(
      request,
      checker.email,
      checker.password,
      maker.org.id,
    );
    const auditorCookie = await loginAndSwitch(
      request,
      auditor.email,
      auditor.password,
      maker.org.id,
    );

    const payeeResponse = await request.post("/api/payees", {
      headers: { cookie: maker.cookie },
      data: {
        name: "Ana Rojas",
        email: `ana-${Date.now()}@example.com`,
        type: "employee",
        taxId: "CL-771234",
        kycVerified: true,
        payoutCurrency: "CLP",
        defaultGrossAmount: "1200000",
      },
    });
    expect(payeeResponse.status()).toBe(201);
    const payee = await payeeResponse.json();

    const created = await request.post("/api/drafts", {
      headers: { cookie: maker.cookie },
      data: { payeeIds: [payee.id] },
    });
    expect(created.status()).toBe(201);
    const draft = await created.json();
    expect(draft).toMatchObject({
      orgId: maker.org.id,
      source: "payee-directory",
      status: "draft",
      currencies: ["CLP"],
      approvalValid: false,
    });
    expect(draft.items[0].id).toBe(`PAY-${payee.id}`);
    expect(draft.draftedBy.email).toBe(maker.email);

    const crossOrgList = await request.get("/api/drafts", {
      headers: { cookie: other.cookie },
    });
    expect((await crossOrgList.json()).drafts).toEqual([]);
    const crossOrgRead = await request.get(`/api/drafts/${draft.id}`, {
      headers: { cookie: other.cookie },
    });
    expect(crossOrgRead.status()).toBe(404);

    const submitted = await request.post(`/api/drafts/${draft.id}/submit`, {
      headers: { cookie: maker.cookie },
    });
    expect(submitted.status()).toBe(200);
    const submittedBody = await submitted.json();
    expect(submittedBody.status).toBe("submitted");
    expect(submittedBody.totalUsdcStroops).toBe("12600000000");
    expect(submittedBody.solvencyBalanced).toBe(true);
    expect(submittedBody.fxQuoteAgeSeconds).toBeGreaterThanOrEqual(0);
    expect(submittedBody.contentHash).toMatch(/^[0-9a-f]{64}$/);

    const makerSelfApprove = await request.post(`/api/drafts/${draft.id}/approve`, {
      headers: { cookie: maker.cookie },
    });
    expect(makerSelfApprove.status()).toBe(403);
    expect((await makerSelfApprove.json()).error.code).toBe("ROLE_FORBIDDEN");

    const auditorApprove = await request.post(`/api/drafts/${draft.id}/approve`, {
      headers: { cookie: auditorCookie },
    });
    expect(auditorApprove.status()).toBe(403);

    const auditorRead = await request.get("/api/drafts?status=submitted", {
      headers: { cookie: auditorCookie },
    });
    expect(auditorRead.status()).toBe(200);
    const queue = await auditorRead.json();
    const queued = queue.drafts.find((entry: { id: string }) => entry.id === draft.id);
    expect(queued).toMatchObject({
      totalUsdcStroops: "12600000000",
      currencies: ["CLP"],
      solvencyBalanced: true,
      approvalValid: false,
    });
    expect(queued.auditSummary).toMatchObject({ errorCount: 0, warningCount: 0 });

    const auditorMutate = await request.post("/api/drafts", {
      headers: { cookie: auditorCookie },
      data: { items: sampleItems },
    });
    expect(auditorMutate.status()).toBe(403);

    const rejectWithoutReason = await request.post(`/api/drafts/${draft.id}/reject`, {
      headers: { cookie: checkerCookie },
      data: {},
    });
    expect(rejectWithoutReason.status()).toBe(400);

    const rejected = await request.post(`/api/drafts/${draft.id}/reject`, {
      headers: { cookie: checkerCookie },
      data: { reason: "Fix recipient tax metadata first" },
    });
    expect(rejected.status()).toBe(200);
    const rejectedBody = await rejected.json();
    expect(rejectedBody).toMatchObject({
      status: "rejected",
      rejectionReason: "Fix recipient tax metadata first",
    });

    const resubmitted = await request.post(`/api/drafts/${draft.id}/submit`, {
      headers: { cookie: maker.cookie },
    });
    expect(resubmitted.status()).toBe(200);

    const approved = await request.post(`/api/drafts/${draft.id}/approve`, {
      headers: { cookie: checkerCookie },
    });
    expect(approved.status()).toBe(200);
    const approvedBody = await approved.json();
    expect(approvedBody).toMatchObject({
      status: "approved",
      approvalValid: true,
    });
    expect(approvedBody.approvedContentHash).toBe(approvedBody.contentHash);
    expect(approvedBody.approver.email).toBe(checker.email);

    const edited = await request.patch(`/api/drafts/${draft.id}`, {
      headers: { cookie: maker.cookie },
      data: {
        items: [{ ...sampleItems[0], localAmount: 1300000 }],
      },
    });
    expect(edited.status()).toBe(200);
    const editedBody = await edited.json();
    expect(editedBody).toMatchObject({
      status: "draft",
      approvedContentHash: null,
      approvalValid: false,
    });

    const lockAfterEdit = await request.post(`/api/drafts/${draft.id}/lock`, {
      headers: { cookie: checkerCookie },
    });
    expect(lockAfterEdit.status()).toBe(409);
    expect((await lockAfterEdit.json()).error.code).toBe("DRAFT_NOT_APPROVED");

    await request.post(`/api/drafts/${draft.id}/submit`, { headers: { cookie: maker.cookie } });
    await request.post(`/api/drafts/${draft.id}/approve`, { headers: { cookie: checkerCookie } });

    const makerLock = await request.post(`/api/drafts/${draft.id}/lock`, {
      headers: { cookie: maker.cookie },
    });
    expect(makerLock.status()).toBe(403);
    const auditorLock = await request.post(`/api/drafts/${draft.id}/lock`, {
      headers: { cookie: auditorCookie },
    });
    expect(auditorLock.status()).toBe(403);

    const locked = await request.post(`/api/drafts/${draft.id}/lock`, {
      headers: { cookie: checkerCookie },
    });
    expect(locked.status()).toBe(201);
    const lockedBody = await locked.json();
    expect(lockedBody.draft.status).toBe("locked");
    expect(lockedBody.draft.batchId).toBe(lockedBody.batch.batchId);
    expect(lockedBody.batch.status).toBe("completed");
    const batch = await request.get(`/api/batches/${lockedBody.batch.batchId}`);
    expect(batch.status()).toBe(200);
    expect((await batch.json()).totalUsdcStroops).toBe(lockedBody.batch.totalUsdcStroops);

    const lockAgain = await request.post(`/api/drafts/${draft.id}/lock`, {
      headers: { cookie: checkerCookie },
    });
    expect(lockAgain.status()).toBe(409);
    expect((await lockAgain.json()).error.code).toBe("DRAFT_ALREADY_LOCKED");

    const events = await (
      await request.get("/api/audit/events", { headers: { cookie: maker.cookie } })
    ).json();
    const types = events.events.map((event: { type: string }) => event.type);
    expect(types).toEqual(
      expect.arrayContaining([
        "DRAFT_CREATED",
        "DRAFT_SUBMITTED",
        "DRAFT_REJECTED",
        "DRAFT_APPROVED",
        "DRAFT_EDITED",
        "DRAFT_APPROVAL_INVALIDATED",
        "DRAFT_LOCKED",
      ]),
    );
  });

  test("a dual-role demo user still cannot approve their own draft", async ({ request }) => {
    const demo = await request.post("/api/auth/demo");
    expect(demo.status()).toBe(200);
    const cookie = cookiePair(demo);
    const created = await request.post("/api/drafts", {
      headers: { cookie },
      data: { items: sampleItems },
    });
    expect(created.status()).toBe(201);
    const draft = await created.json();
    const submitted = await request.post(`/api/drafts/${draft.id}/submit`, {
      headers: { cookie },
    });
    expect(submitted.status()).toBe(200);
    const selfApprove = await request.post(`/api/drafts/${draft.id}/approve`, {
      headers: { cookie },
    });
    expect(selfApprove.status()).toBe(403);
    expect((await selfApprove.json()).error.code).toBe("SELF_APPROVAL_FORBIDDEN");
  });
});
