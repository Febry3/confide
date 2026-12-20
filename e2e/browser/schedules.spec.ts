import { expect, test } from "@playwright/test";

test.describe("Recurring Payroll Schedules browser flow", () => {
  test("maker creates a schedule, simulates next period, sees dashboard notice, checker approves and locks", async ({ browser }) => {
    const unique = Date.now();
    const payeeName = `Recurring Payee ${unique}`;
    const scheduleName = `Monthly Payroll ${unique}`;

    const makerContext = await browser.newContext();
    const makerPage = await makerContext.newPage();
    await makerPage.goto("/login?next=/dashboard/payees");
    await makerPage.getByTestId("demo-login-maker").click();
    await makerPage.waitForURL(/\/dashboard\/payees/);
    await makerPage.locator('main[data-ready="true"]').waitFor();

    await makerPage.getByRole("button", { name: "New payee" }).click();
    await makerPage.getByLabel("Name").fill(payeeName);
    await makerPage.getByLabel("Email").fill(`recurring-${unique}@example.com`);
    await makerPage.getByLabel("Tax ID / KYC Reference").fill(`ID-${unique}`);
    await makerPage.getByLabel("Payout Currency").fill("USD");
    await makerPage.getByLabel("Default Gross Amount").fill("75.00");
    await makerPage.getByRole("button", { name: "Add payee" }).click();
    await expect(makerPage.locator("[data-sonner-toast]").filter({ hasText: payeeName })).toBeVisible();

    await makerPage.getByRole("link", { name: "Recurring Payroll" }).click();
    await makerPage.waitForURL(/\/dashboard\/schedules/);
    await makerPage.locator('main[data-ready="true"]').waitFor();

    await makerPage.getByRole("button", { name: "New schedule" }).click();
    await makerPage.getByPlaceholder("Monthly IDR payroll").fill(scheduleName);
    await makerPage.getByLabel("Schedule cadence").selectOption("monthly");
    await makerPage.getByLabel("Schedule anchor day").fill("25");
    await makerPage.getByLabel("Time zone (IANA)").fill("Asia/Jakarta");
    await makerPage.getByLabel(`Schedule payee ${payeeName}`).check();
    await makerPage.getByLabel(`Schedule amount for ${payeeName}`).fill("75.00");
    await makerPage.getByTestId("create-schedule").click();
    await expect(makerPage.locator("[data-sonner-toast]").filter({ hasText: `Created schedule "${scheduleName}"` })).toBeVisible();

    const card = makerPage.getByTestId(`schedule-card-${scheduleName}`);
    await expect(card).toBeVisible();
    await card.getByRole("button", { name: "Simulate next period" }).click();
    await expect(
      makerPage.locator("[data-sonner-toast]").filter({ hasText: /Simulated next period.*submitted for approval/ }),
    ).toBeVisible();
    await expect(card.getByText(/Last run succeeded/)).toBeVisible();
    await expect(card.getByText(/draft draft_/)).toBeVisible();

    await makerPage.goto("/dashboard");
    await makerPage.locator('main[data-ready="true"]').waitFor();
    await expect(makerPage.getByTestId("dashboard-notifications")).toContainText(
      "Recurring payroll draft",
    );

    const checkerContext = await browser.newContext();
    const checkerPage = await checkerContext.newPage();
    await checkerPage.goto("/login?next=/dashboard/approvals");
    await checkerPage.getByTestId("demo-login-checker").click();
    await checkerPage.waitForURL(/\/dashboard\/approvals/);
    await checkerPage.locator('main[data-ready="true"]').waitFor();
    const draftCard = checkerPage
      .locator("section[aria-labelledby='submitted-heading'] article")
      .filter({ hasText: payeeName });
    await expect(draftCard).toBeVisible();
    await expect(draftCard.getByTestId("draft-solvency")).toContainText("100% balanced");
    await draftCard.getByRole("button", { name: "Approve draft" }).click();
    await expect(checkerPage.locator("[data-sonner-toast]").filter({ hasText: /Approved draft/ })).toBeVisible();
    const approvedCard = checkerPage
      .locator("section[aria-labelledby='approved-heading'] article")
      .filter({ hasText: payeeName });
    await approvedCard.getByRole("button", { name: "Lock Batch Escrow" }).click();
    await expect(checkerPage.getByText(/Locked draft draft_.* as batch batch-/)).toBeVisible();

    await makerContext.close();
    await checkerContext.close();
  });
});
