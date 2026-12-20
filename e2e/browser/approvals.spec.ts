import { expect, test } from "@playwright/test";

test.describe("Maker/Checker approval workflow browser journey", () => {
  test("maker drafts/submits, auditor reads only, checker approves and locks", async ({ browser }) => {
    const unique = Date.now();
    const makerContext = await browser.newContext();
    const makerPage = await makerContext.newPage();
    await makerPage.goto("/login?next=/dashboard/payees");
    await makerPage.getByTestId("demo-login-maker").click();
    await makerPage.waitForURL(/\/dashboard\/payees/);
    await makerPage.locator('main[data-ready="true"]').waitFor();
    await makerPage.getByRole("button", { name: "New payee" }).click();
    await makerPage.getByLabel("Name").fill(`Approval Payee ${unique}`);
    await makerPage.getByLabel("Email").fill(`approval-${unique}@example.com`);
    await makerPage.getByLabel("Tax ID / KYC Reference").fill(`TX-${unique}`);
    await makerPage.getByLabel("Payout Currency").fill("USD");
    await makerPage.getByLabel("Default Gross Amount").fill("120.00");
    await makerPage.getByRole("button", { name: "Add payee" }).click();
    await expect(makerPage.locator("[data-sonner-toast]").filter({ hasText: `Approval Payee ${unique}` })).toBeVisible();

    await makerPage.getByLabel(`Select Approval Payee ${unique}`).check();
    await makerPage.getByTestId("start-payroll-run").click();
    await makerPage.waitForURL(/\/employer/);
    await makerPage.locator('main[data-ready="true"]').waitFor();
    await expect(
      makerPage.getByRole("table", { name: "Audited payout rows" }).getByText(`Approval Payee ${unique}`),
    ).toBeVisible();

    await makerPage.getByTestId("save-payroll-draft").click();
    await expect(makerPage.getByText(/Saved payroll draft draft_/)).toBeVisible();
    await makerPage.getByTestId("submit-payroll-draft").click();
    await expect(makerPage.getByText(/submitted for approval/)).toBeVisible();

    const auditorContext = await browser.newContext();
    const auditorPage = await auditorContext.newPage();
    await auditorPage.goto("/login?next=/dashboard/approvals");
    await auditorPage.getByTestId("demo-login-auditor").click();
    await auditorPage.waitForURL(/\/dashboard\/approvals/);
    await auditorPage.locator('main[data-ready="true"]').waitFor();
    const auditorCard = auditorPage
      .locator("section[aria-labelledby='submitted-heading'] article")
      .filter({ hasText: `Approval Payee ${unique}` });
    await expect(auditorCard).toBeVisible();
    await expect(auditorCard.getByText("Read-only auditor view")).toBeVisible();
    await expect(auditorCard.getByRole("button", { name: "Approve draft" })).toHaveCount(0);

    const checkerContext = await browser.newContext();
    const checkerPage = await checkerContext.newPage();
    await checkerPage.goto("/login?next=/dashboard/approvals");
    await checkerPage.getByTestId("demo-login-checker").click();
    await checkerPage.waitForURL(/\/dashboard\/approvals/);
    await checkerPage.locator('main[data-ready="true"]').waitFor();
    const checkerCard = checkerPage
      .locator("section[aria-labelledby='submitted-heading'] article")
      .filter({ hasText: `Approval Payee ${unique}` });
    await expect(checkerCard).toBeVisible();
    await expect(checkerCard.getByTestId("draft-currencies")).toContainText("USD");
    await expect(checkerCard.getByTestId("draft-solvency")).toContainText("100% balanced");
    await expect(checkerCard.getByTestId("draft-fx-age")).toContainText("s old");
    await expect(checkerCard.getByTestId("draft-anomalies")).toContainText("0 errors");

    await checkerCard.getByRole("button", { name: "Approve draft" }).click();
    await expect(checkerPage.locator("[data-sonner-toast]").filter({ hasText: /Approved draft/ })).toBeVisible();

    const approvedCard = checkerPage
      .locator("section[aria-labelledby='approved-heading'] article")
      .filter({ hasText: `Approval Payee ${unique}` });
    await approvedCard.getByRole("button", { name: "Lock Batch Escrow" }).click();
    await expect(checkerPage.getByText(/Locked draft draft_.* as batch batch-/)).toBeVisible();
    await expect(checkerPage.getByRole("link", { name: /Open batch detail/ })).toBeVisible();

    await makerContext.close();
    await auditorContext.close();
    await checkerContext.close();
  });
});
