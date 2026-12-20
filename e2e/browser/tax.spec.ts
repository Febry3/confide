import { expect, test } from "@playwright/test";

test.describe("PPh 21 estimator browser flow", () => {
  test("enables estimator, adds tax profile payee, reviews gross-to-net estimate and locks the run", async ({ browser }) => {
    const unique = Date.now();
    const payeeName = `Tax Employee ${unique}`;

    const makerContext = await browser.newContext();
    const makerPage = await makerContext.newPage();
    await makerPage.goto("/login?next=/dashboard/settings");
    await makerPage.getByTestId("demo-login-maker").click();
    await makerPage.waitForURL(/\/dashboard\/settings/);
    await makerPage.locator('main[data-ready="true"]').waitFor();

    await makerPage.getByRole("button", { name: "Edit organization" }).click();
    const toggle = makerPage.getByTestId("tax-estimator-toggle");
    if (!(await toggle.isChecked())) {
      await toggle.check();
    }
    await makerPage.getByRole("button", { name: /Save Organization Settings/ }).click();
    await expect(makerPage.locator("[data-sonner-toast]").filter({ hasText: /settings saved/i })).toBeVisible();

    await makerPage.goto("/dashboard/payees");
    await makerPage.locator('main[data-ready="true"]').waitFor();
    await makerPage.getByRole("button", { name: "New payee" }).click();
    await makerPage.getByLabel("Name").fill(payeeName);
    await makerPage.getByLabel("Email").fill(`tax-ui-${unique}@example.com`);
    await makerPage.getByLabel("Payee Type").selectOption("employee");
    await makerPage.getByLabel("Tax ID / KYC Reference").fill(`ID-${unique}`);
    await makerPage.getByLabel("Payout Currency").fill("IDR");
    await makerPage.getByLabel("Default Gross Amount").fill("10000000");
    await makerPage.getByLabel("Tax resident status").selectOption("resident");
    await makerPage.getByLabel("Tax marital status").selectOption("single");
    await makerPage.getByLabel("Tax dependents").fill("0");
    await makerPage.getByLabel("Tax employment type").selectOption("employee");
    await makerPage.getByRole("button", { name: "Add payee" }).click();
    await expect(makerPage.locator("[data-sonner-toast]").filter({ hasText: payeeName })).toBeVisible();

    await makerPage.getByLabel(`Select ${payeeName}`).check();
    await makerPage.getByTestId("start-payroll-run").click();
    await makerPage.waitForURL(/\/employer/);
    await makerPage.locator('main[data-ready="true"]').waitFor();

    await makerPage.getByTestId("save-payroll-draft").click();
    await expect(makerPage.getByText(/Saved payroll draft draft_/)).toBeVisible();
    await makerPage.getByTestId("submit-payroll-draft").click();
    await expect(makerPage.getByText(/submitted for approval/)).toBeVisible();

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
    const taxSummary = draftCard.getByTestId("draft-tax-summary");
    await expect(taxSummary).toBeVisible();
    await expect(taxSummary).toContainText("estimate only");
    await expect(taxSummary).toContainText("off-chain tax liability");
    await expect(taxSummary).toContainText("10000000.00");
    await expect(taxSummary).toContainText("200000.00");
    await expect(taxSummary).toContainText("9800000.00");
    await expect(taxSummary).toContainText("PMK 168");
    await expect(draftCard.getByRole("columnheader", { name: "Est. PPh 21" })).toBeVisible();
    await expect(draftCard.getByText("TER_CATEGORY_A · estimate only")).toBeVisible();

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
