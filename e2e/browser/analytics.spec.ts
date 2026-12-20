import { expect, test } from "@playwright/test";

function cookiePair(response: { headers(): Record<string, string> }): string {
  const raw = response.headers()["set-cookie"] ?? "";
  return raw.split(";")[0] ?? "";
}

function cookieValue(cookie: string): string {
  return cookie.split("=").slice(1).join("=");
}

test.describe("Payroll Analytics browser view", () => {
  test("shows guided empty state, populated analytics and print-ready report", async ({ browser, request }) => {
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
    const email = `analytics-ui-${stamp}@confide.test`;
    const password = "AnalyticsUi!2026";
    const register = await request.post("/api/auth/register", {
      data: {
        name: "Analytics UI Manager",
        email,
        password,
        organizationName: `Analytics UI Org ${stamp}`,
      },
    });
    expect(register.status()).toBe(201);
    const registered = await register.json();
    const cookie = cookiePair(register);

    const context = await browser.newContext();
    await context.addCookies([
      {
        name: "confide_session",
        value: cookieValue(cookie),
        url: "http://localhost:3100",
      },
    ]);
    const page = await context.newPage();
    await page.goto("/dashboard/analytics");
    await page.locator('main[data-ready="true"]').waitFor();

    await expect(page.getByTestId("analytics-empty-state")).toBeVisible();
    await expect(page.getByText("No payroll data to analyze yet")).toBeVisible();

    await page.getByTestId("print-ready-report").click();
    await page.waitForURL(/\/dashboard\/analytics\/report/);
    await page.locator('[data-testid="analytics-print-report"][data-ready="true"]').waitFor();
    await expect(page.getByRole("heading", { name: `Analytics UI Org ${stamp}` })).toBeVisible();
    await expect(page.getByRole("button", { name: /Print \/ Save as PDF/ })).toBeVisible();

    await page.goto("/dashboard/analytics");
    await page.locator('main[data-ready="true"]').waitFor();

    const checkerEmail = `analytics-ui-checker-${stamp}@confide.test`;
    const checkerRegister = await request.post("/api/auth/register", {
      data: {
        name: "Analytics UI Checker",
        email: checkerEmail,
        password,
        organizationName: `Analytics UI Checker Org ${stamp}`,
      },
    });
    expect(checkerRegister.status()).toBe(201);
    await request.post("/api/members", {
      headers: { cookie },
      data: { email: checkerEmail, role: "mpc_approver" },
    });
    const checkerLogin = await request.post("/api/auth/login", {
      data: { email: checkerEmail, password },
    });
    const switched = await request.post("/api/orgs/switch", {
      headers: { cookie: cookiePair(checkerLogin) },
      data: { orgId: registered.activeOrg.id },
    });
    const checkerCookie = cookiePair(switched);

    const draftResponse = await request.post("/api/drafts", {
      headers: { cookie },
      data: {
        source: "manual",
        items: [
          {
            id: "INV-UI-AN-001",
            recipientLabel: "UI Analytics Payee",
            localCurrency: "USD",
            localAmount: 500,
            kycVerified: true,
            taxId: "US-AN-1",
            milestone: "Analytics UI",
          },
        ],
      },
    });
    expect(draftResponse.status()).toBe(201);
    const draft = await draftResponse.json();
    await request.post(`/api/drafts/${draft.id}/submit`, { headers: { cookie } });
    await request.post(`/api/drafts/${draft.id}/approve`, { headers: { cookie: checkerCookie } });
    const locked = await request.post(`/api/drafts/${draft.id}/lock`, { headers: { cookie: checkerCookie } });
    expect(locked.status()).toBe(201);
    const lockedBody = await locked.json();

    await page.reload();
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByTestId("analytics-total-spend")).toContainText("$500.00 USDC");
    await expect(page.getByTestId("analytics-claim-rate")).toContainText("0.0%");
    await expect(page.getByRole("table", { name: "Spend by currency" })).toContainText("USD");
    await expect(page.getByRole("table", { name: "Batch claim analytics" })).toContainText(
      lockedBody.batch.batchId,
    );

    await context.close();
  });
});
