import fs from "node:fs/promises";
import { expect, test } from "@playwright/test";

const SCHEDULER_SECRET = process.env.SCHEDULER_SECRET ?? "";

function cookiePair(response: { headers(): Record<string, string> }): string {
  const raw = response.headers()["set-cookie"] ?? "";
  return raw.split(";")[0] ?? "";
}

function cookieValue(cookie: string): string {
  return cookie.split("=").slice(1).join("=");
}

async function registerUser(
  request: import("@playwright/test").APIRequestContext,
  label: string,
) {
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const email = `${label.toLowerCase()}-${stamp}@confide.test`;
  const password = "JourneyPass!2026";
  const response = await request.post("/api/auth/register", {
    data: {
      name: `${label} User`,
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

async function contextWithCookie(
  browser: import("@playwright/test").Browser,
  cookie: string,
) {
  const context = await browser.newContext();
  await context.addCookies([
    {
      name: "confide_session",
      value: cookieValue(cookie),
      url: "http://localhost:3100",
    },
  ]);
  return context;
}

test.describe("Payroll Operations end-to-end journey", () => {
  test("payees → schedule → simulate → checker approve/lock → emails → claim → reminder/analytics → export", async ({ browser, request }) => {
    test.setTimeout(180_000);
    const reset = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(reset.status()).toBe(200);

    const maker = await registerUser(request, "JourneyMaker");
    const checkerUser = await registerUser(request, "JourneyChecker");
    const auditorUser = await registerUser(request, "JourneyAuditor");
    await request.post("/api/members", {
      headers: { cookie: maker.cookie },
      data: { email: checkerUser.email, role: "mpc_approver" },
    });
    await request.post("/api/members", {
      headers: { cookie: maker.cookie },
      data: { email: auditorUser.email, role: "compliance_auditor" },
    });
    const checkerCookie = await loginAndSwitch(
      request,
      checkerUser.email,
      checkerUser.password,
      maker.org.id,
    );
    const auditorCookie = await loginAndSwitch(
      request,
      auditorUser.email,
      auditorUser.password,
      maker.org.id,
    );

    const unique = Date.now();
    const payeeA = `Journey Payee A ${unique}`;
    const payeeB = `Journey Payee B ${unique}`;
    const makerContext = await contextWithCookie(browser, maker.cookie);
    const makerPage = await makerContext.newPage();
    await makerPage.goto("/dashboard/payees");
    await makerPage.locator('main[data-ready="true"]').waitFor();

    for (const [label, emailLocal] of [
      [payeeA, `journey-a-${unique}@example.com`],
      [payeeB, `journey-b-${unique}@example.com`],
    ] as const) {
      await makerPage.getByRole("button", { name: "New payee" }).click();
      await makerPage.getByLabel("Name").fill(label);
      await makerPage.getByLabel("Email").fill(emailLocal);
      await makerPage.getByLabel("Tax ID / KYC Reference").fill(`TX-${unique}`);
      await makerPage.getByLabel("Payout Currency").fill("USD");
      await makerPage.getByLabel("Default Gross Amount").fill("120.00");
      await makerPage.getByRole("button", { name: "Add payee" }).click();
      await expect(makerPage.locator("[data-sonner-toast]").filter({ hasText: label })).toBeVisible();
    }

    await makerPage.getByRole("link", { name: "Recurring Payroll" }).click();
    await makerPage.waitForURL(/\/dashboard\/schedules/);
    await makerPage.locator('main[data-ready="true"]').waitFor();
    const scheduleName = `Journey Schedule ${unique}`;
    await makerPage.getByRole("button", { name: "New schedule" }).click();
    await makerPage.getByPlaceholder("Monthly IDR payroll").fill(scheduleName);
    await makerPage.getByLabel("Schedule cadence").selectOption("monthly");
    await makerPage.getByLabel("Schedule anchor day").fill("25");
    await makerPage.getByLabel("Time zone (IANA)").fill("UTC");
    for (const label of [payeeA, payeeB]) {
      await makerPage.getByLabel(`Schedule payee ${label}`).check();
      await makerPage.getByLabel(`Schedule amount for ${label}`).fill("120.00");
    }
    await makerPage.getByTestId("create-schedule").click();
    await expect(makerPage.locator("[data-sonner-toast]").filter({ hasText: `Created schedule "${scheduleName}"` })).toBeVisible();
    const scheduleCard = makerPage.getByTestId(`schedule-card-${scheduleName}`);
    await scheduleCard.getByRole("button", { name: "Simulate next period" }).click();
    await expect(
      makerPage.locator("[data-sonner-toast]").filter({ hasText: /Simulated next period.*submitted for approval/ }),
    ).toBeVisible();

    const draftsResponse = await request.get("/api/drafts?status=submitted", {
      headers: { cookie: maker.cookie },
    });
    const drafts = (await draftsResponse.json()).drafts as Array<{
      id: string;
      items: Array<{ recipientLabel: string }>;
    }>;
    const journeyDraft = drafts.find((draft) =>
      draft.items.some((item) => item.recipientLabel === payeeA),
    );
    expect(journeyDraft).toBeTruthy();
    const draftId = journeyDraft?.id ?? "";

    const checkerContext = await contextWithCookie(browser, checkerCookie);
    const checkerPage = await checkerContext.newPage();
    await checkerPage.goto("/dashboard/approvals");
    await checkerPage.locator('main[data-ready="true"]').waitFor();
    const submittedCard = checkerPage
      .locator("section[aria-labelledby='submitted-heading'] article")
      .filter({ hasText: payeeA });
    await expect(submittedCard).toBeVisible();
    await expect(submittedCard.getByTestId("draft-solvency")).toContainText("100% balanced");
    await submittedCard.getByRole("button", { name: "Approve draft" }).click();
    const approvedCard = checkerPage
      .locator("section[aria-labelledby='approved-heading'] article")
      .filter({ hasText: payeeA });
    await expect(approvedCard).toBeVisible({ timeout: 30_000 });
    await approvedCard.getByRole("button", { name: "Lock Batch Escrow" }).click();
    await expect(checkerPage.getByText(/Locked draft draft_.* as batch batch-/)).toBeVisible({
      timeout: 30_000,
    });

    const draftAfterLock = await (
      await request.get(`/api/drafts/${draftId}`, { headers: { cookie: maker.cookie } })
    ).json();
    expect(draftAfterLock.status).toBe("locked");
    const batchId = String(draftAfterLock.batchId);
    expect(batchId).toMatch(/^batch-/);

    const dispatch = await request.post("/api/emails/claim", {
      headers: { cookie: maker.cookie },
      data: { batchId, dispatchAll: true },
    });
    expect(dispatch.status()).toBe(200);
    expect((await dispatch.json()).count).toBe(2);

    const batchDetail = await (
      await request.get(`/api/dashboard/batches/${batchId}`, {
        headers: { cookie: maker.cookie },
      })
    ).json();
    const claimA = batchDetail.claims.find(
      (claim: { recipientLabel: string }) => claim.recipientLabel === payeeA,
    );
    const claimB = batchDetail.claims.find(
      (claim: { recipientLabel: string }) => claim.recipientLabel === payeeB,
    );
    expect(claimA).toBeTruthy();
    expect(claimB).toBeTruthy();

    const claimerContext = await browser.newContext();
    const claimerPage = await claimerContext.newPage();
    await claimerPage.goto(String(claimA.claimLink));
    await claimerPage.locator('main[data-ready="true"]').waitFor();
    await claimerPage.getByRole("button", { name: "Sign in with Passkey" }).click();
    await expect(claimerPage.getByTestId("passkey-wallet-address")).toBeVisible();
    await claimerPage.getByRole("button", { name: "Generate ZK Proof & Claim" }).click();
    await expect(claimerPage.getByText("Private Payout Confirmed")).toBeVisible({
      timeout: 60_000,
    });
    await claimerPage.goto("/my-payouts");
    await claimerPage.locator('main[data-ready="true"]').waitFor();
    await expect(claimerPage.getByTestId(`my-payout-${batchId}`)).toBeVisible();

    await request.patch("/api/orgs/active", {
      headers: { cookie: maker.cookie },
      data: { reminderDelayDays: 0, reminderMaxCount: 3 },
    });
    const reminderTrigger = await request.post("/api/reminders/trigger", {
      headers: { "x-scheduler-secret": SCHEDULER_SECRET },
    });
    expect(reminderTrigger.status()).toBe(200);
    const reminderBody = await reminderTrigger.json();
    expect(reminderBody.sent).toBe(1);
    expect(reminderBody.reminders[0].invoiceId).toBe(claimB.invoiceId);
    expect(reminderBody.reminders[0].recipientEmail).toBe(claimB.recipientEmail);

    const analyticsResponse = await request.get("/api/analytics", {
      headers: { cookie: auditorCookie },
    });
    expect(analyticsResponse.status()).toBe(200);
    const analytics = await analyticsResponse.json();
    expect(analytics.totals).toMatchObject({
      totalCommittedStroops: "2400000000",
      totalCommittedUsdc: "240.0000000",
      totalBatches: 1,
      payeesPaid: 2,
      totalClaims: 2,
      claimedClaims: 1,
      claimRatePercent: 50,
      unclaimedStroops: "1200000000",
      unclaimedUsdc: "120.0000000",
    });
    expect(analytics.spendByCurrency).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ currency: "USD", localAmount: "240", totalUsdcStroops: "2400000000" }),
      ]),
    );

    await makerPage.goto("/dashboard/analytics");
    await makerPage.locator('main[data-ready="true"]').waitFor();
    await expect(makerPage.getByTestId("analytics-total-spend")).toContainText("$240.00 USDC");
    await expect(makerPage.getByTestId("analytics-claim-rate")).toContainText("50.0%");
    const downloadPromise = makerPage.waitForEvent("download");
    await makerPage.getByRole("link", { name: /Batch CSV/ }).first().click();
    const download = await downloadPromise;
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();
    const csv = await fs.readFile(String(downloadPath), "utf8");
    expect(csv).toContain(batchId);
    expect(csv).toContain("2400000000");
    expect(csv).toContain("USD:240");
    expect(csv).not.toContain(payeeA);
    expect(csv).not.toContain(payeeB);

    await makerPage.goto("/dashboard/analytics/report");
    await makerPage.locator('[data-testid="analytics-print-report"][data-ready="true"]').waitFor();
    await expect(makerPage.getByRole("heading", { name: maker.org.name })).toBeVisible();

    const events = await (
      await request.get("/api/audit/events", { headers: { cookie: maker.cookie } })
    ).json();
    const types = events.events.map((event: { type: string }) => event.type);
    expect(types).toEqual(
      expect.arrayContaining([
        "PAYEE_CREATED",
        "SCHEDULE_CREATED",
        "SCHEDULE_RUN_SUCCEEDED",
        "DRAFT_APPROVED",
        "DRAFT_LOCKED",
        "EMAIL_DISPATCHED",
        "CLAIM_REMINDER_SENT",
        "REPORT_EXPORTED",
      ]),
    );

    const summary = await (
      await request.get("/api/dashboard/summary", { headers: { cookie: maker.cookie } })
    ).json();
    for (const id of [
      "payee_added",
      "recurring_schedule",
      "draft_approved",
      "escrow_locked",
      "email_dispatched",
      "private_claim",
      "reminder_sent",
      "analytics_exported",
    ]) {
      expect(summary.checklist.find((step: { id: string }) => step.id === id)?.complete).toBe(true);
    }

    await makerContext.close();
    await checkerContext.close();
    await claimerContext.close();
  });
});
