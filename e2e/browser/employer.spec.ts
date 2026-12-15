import { expect, test } from "@playwright/test";

test.describe("Employer Dashboard payroll intake", () => {
  test("loads sample Q4 CSV, gates approval on MISSING_KYC, and resolves in one click", async ({ page }) => {
    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();
    await page.getByRole("button", { name: "Load sample Q4 payroll" }).click();

    const table = page.getByRole("table", { name: "Audited payout rows" });
    await expect(table).toBeVisible();
    await expect(table.locator("tbody tr")).toHaveCount(3);
    await expect(table.getByText("INV-CLP-001")).toBeVisible();
    await expect(table.getByText("INV-TRY-002")).toBeVisible();
    await expect(table.getByText("INV-IDR-003")).toBeVisible();
    await expect(table.getByText("error: MISSING_KYC")).toBeVisible();

    const approve = page.getByRole("button", { name: "Approve batch" });
    await expect(approve).toBeDisabled();

    await page.getByRole("button", { name: "Resolve missing KYC for INV-IDR-003" }).click();
    await expect(page.getByText("0 error(s)")).toBeVisible();
    await expect(approve).toBeEnabled();
    await approve.click();
    await expect(page.getByText("Batch approved. Ready for Reflector FX pricing.")).toBeVisible();
  });

  test("removes a duplicate row inline to unblock approval", async ({ page }) => {
    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();
    const csv = [
      "invoice_id,recipient,kyc_verified,tax_id,local_currency,local_amount,milestone,due_date",
      "INV-DUP-UI,Alice,true,TX-1,USD,100,Design,2026-12-20",
      "INV-DUP-UI,Alice,true,TX-1,USD,100,Design,2026-12-20",
    ].join("\n");
    await page.getByLabel("Payroll CSV or vendor invoice (PDF/PNG/JPEG)").setInputFiles({
      name: "duplicates.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(csv),
    });
    await page.getByRole("button", { name: "Run AI Audit" }).click();
    const table = page.getByRole("table", { name: "Audited payout rows" });
    await expect(table.locator("tbody tr")).toHaveCount(2);
    await expect(table.getByText("error: DUPLICATE_INVOICE").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Approve batch" })).toBeDisabled();

    await page.getByRole("button", { name: "Remove INV-DUP-UI" }).first().click();
    await expect(table.locator("tbody tr")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Approve batch" })).toBeEnabled();
  });
});
