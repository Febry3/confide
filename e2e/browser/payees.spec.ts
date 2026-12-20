import { expect, test } from "@playwright/test";

test.describe("Payee Directory browser flow", () => {
  test("adds, searches, deactivates and starts a payroll run from saved payees", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /Enter Demo Workspace/i }).click();
    await page.waitForURL(/\/dashboard/);
    await page.locator('main[data-ready="true"]').waitFor();

    await page.getByRole("link", { name: "Payee Directory" }).click();
    await page.locator('main[data-ready="true"]').waitFor();

    const unique = Date.now();
    await page.getByRole("button", { name: "New payee" }).click();
    await page.getByLabel("Name").fill("Rin Prasetyo");
    await page.getByLabel("Email").fill(`rin-${unique}@example.com`);
    await page.getByLabel("Payee Type").selectOption("employee");
    await page.getByLabel("Tax ID / KYC Reference").fill(`ID-${unique}`);
    await page.getByLabel("Payout Currency").fill("USD");
    await page.getByLabel("Default Gross Amount").fill("150.00");
    await page.getByRole("button", { name: "Add payee" }).click();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "Added payee Rin Prasetyo" })).toBeVisible();

    const table = page.getByRole("table", { name: "Payee directory" });
    await expect(table.getByText("Rin Prasetyo")).toBeVisible();
    await expect(table.getByText(`rin-${unique}@example.com`)).toBeVisible();

    await page.getByLabel("Search payees").fill("Rin Prasetyo");
    await expect(table.locator("tbody tr")).toHaveCount(1);
    await page.getByLabel("Search payees").fill("");

    await table.getByRole("button", { name: "Deactivate" }).first().click();
    await expect(table.getByText("Inactive").first()).toBeVisible();
    await table.getByRole("button", { name: "Reactivate" }).first().click();
    await expect(table.getByText("Active").first()).toBeVisible();

    await page.getByRole("button", { name: "Import from CSV" }).click();
    await page
      .getByLabel("Payee CSV text")
      .fill(
        [
          "name,email,type,tax_id,kyc_verified,payout_currency,default_gross_amount",
          `Broken Row,not-an-email,contractor,TX-${unique},true,USD,45`,
        ].join("\n"),
      );
    await page.getByRole("button", { name: "Import CSV" }).click();
    await expect(
      page.locator("[data-sonner-toast]").filter({ hasText: "CSV import failed" }),
    ).toContainText("Row 1");
    await expect(page.getByRole("table", { name: "Payee directory" }).getByText("Broken Row")).toHaveCount(0);
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();

    await page.getByLabel("Select Rin Prasetyo").check();
    await page.getByTestId("start-payroll-run").click();
    await page.waitForURL(/\/employer/);
    await page.locator('main[data-ready="true"]').waitFor();
    const audited = page.getByRole("table", { name: "Audited payout rows" });
    await expect(audited.getByText("Rin Prasetyo")).toBeVisible();
    await expect(audited.getByText("PAY-")).toBeVisible();
  });
});
