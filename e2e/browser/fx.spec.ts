import { expect, test } from "@playwright/test";

test.describe("Employer Dashboard Reflector FX & solvency UI", () => {
  test("prices approved sample batch and passes 100% solvency check", async ({ page }) => {
    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();
    await page.getByRole("button", { name: "Load sample Q4 payroll" }).click();
    await page.getByRole("button", { name: "Resolve missing KYC for INV-IDR-003" }).click();
    await page.getByRole("button", { name: "Approve batch" }).click();
    await expect(page.getByRole("button", { name: "Fetch Reflector FX quotes" })).toBeEnabled();
    await page.getByRole("button", { name: "Fetch Reflector FX quotes" }).click();

    const fxTable = page.getByRole("table", { name: "FX quotes" });
    await expect(fxTable).toBeVisible();
    await expect(fxTable.getByText("1260.0000000")).toBeVisible();
    await expect(fxTable.getByText("1218.0000000")).toBeVisible();
    await expect(fxTable.getByText("1165.5000000")).toBeVisible();
    await expect(page.getByText("3643.5000000 USDC")).toBeVisible();
    await expect(page.getByText("100% Solvent / Reserve Check passed")).toBeVisible();
    await expect(page.getByRole("button", { name: "Lock Batch Escrow" })).toBeEnabled();
  });

  test("blocks escrow locking when a quote is stale", async ({ page }) => {
    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();
    const csv = [
      "invoice_id,recipient,kyc_verified,tax_id,local_currency,local_amount,milestone,due_date",
      "INV-STALE-1,Stale Corp,true,TX-1,XST,100,Stale quote test,2026-12-20",
    ].join("\n");
    await page.getByLabel("Payroll CSV or vendor invoice (PDF/PNG/JPEG)").setInputFiles({
      name: "stale.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(csv),
    });
    await page.getByRole("button", { name: "Run AI Audit" }).click();
    await expect(page.getByText("INV-STALE-1")).toBeVisible();
    await page.getByRole("button", { name: "Approve batch" }).click();
    await page.getByRole("button", { name: "Fetch Reflector FX quotes" }).click();
    await expect(page.getByText(/QUOTE_STALE/)).toBeVisible();
    await expect(page.getByText("Solvency / FX check blocked")).toBeVisible();
    await expect(page.getByRole("button", { name: "Lock Batch Escrow" })).toBeDisabled();
  });

  test("blocks escrow locking when a quote is unavailable", async ({ page }) => {
    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();
    const csv = [
      "invoice_id,recipient,kyc_verified,tax_id,local_currency,local_amount,milestone,due_date",
      "INV-MISS-1,Missing Corp,true,TX-2,XNA,100,Missing quote test,2026-12-20",
    ].join("\n");
    await page.getByLabel("Payroll CSV or vendor invoice (PDF/PNG/JPEG)").setInputFiles({
      name: "missing.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(csv),
    });
    await page.getByRole("button", { name: "Run AI Audit" }).click();
    await expect(page.getByText("INV-MISS-1")).toBeVisible();
    await page.getByRole("button", { name: "Approve batch" }).click();
    await page.getByRole("button", { name: "Fetch Reflector FX quotes" }).click();
    await expect(page.getByText(/QUOTE_UNAVAILABLE/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Lock Batch Escrow" })).toBeDisabled();
  });
});
