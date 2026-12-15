import { expect, test } from "@playwright/test";
import { makePng, makeTextPdf } from "../fixtures/files";

test.describe("Employer Dashboard PDF & image invoice flow", () => {
  test("uploads PDF invoice and resolves a line-item math mismatch inline", async ({ page }) => {
    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();
    const pdf = makeTextPdf([
      "Invoice ID: INV-PDF-UI",
      "Vendor: Pacific Studio",
      "KYC Verified: yes",
      "Tax ID: US-9001",
      "Currency: USD",
      "Milestone: Motion graphics",
      "Due Date: 2026-12-20",
      "Line Item: Storyboard | 1000",
      "Line Item: Render | 300",
      "Invoice Total: 1500",
    ]);
    await page.getByLabel("Payroll CSV or vendor invoice (PDF/PNG/JPEG)").setInputFiles({
      name: "pacific.pdf",
      mimeType: "application/pdf",
      buffer: pdf,
    });
    await page.getByRole("button", { name: "Run AI Audit" }).click();

    const table = page.getByRole("table", { name: "Audited payout rows" });
    await expect(table).toBeVisible();
    await expect(table.getByText("INV-PDF-UI")).toBeVisible();
    await expect(table.getByText("error: MATH_MISMATCH")).toBeVisible();
    await expect(page.getByRole("button", { name: "Approve batch" })).toBeDisabled();

    const amountInput = page.getByLabel("Amount for INV-PDF-UI");
    await amountInput.fill("1300");
    await amountInput.blur();
    await expect(table.getByText("error: MATH_MISMATCH")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Approve batch" })).toBeEnabled();
  });

  test("uploads PNG invoice and resolves missing KYC in one click", async ({ page }) => {
    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();
    await page.getByLabel("Payroll CSV or vendor invoice (PDF/PNG/JPEG)").setInputFiles({
      name: "unknown_vendor.png",
      mimeType: "image/png",
      buffer: makePng(),
    });
    await page.getByRole("button", { name: "Run AI Audit" }).click();
    const table = page.getByRole("table", { name: "Audited payout rows" });
    await expect(table.getByText(/INV-IMG-UNKNOWN-VENDOR/)).toBeVisible();

    const pdf = makeTextPdf([
      "Invoice ID: INV-NOKYC",
      "Vendor: Unverified Vendor",
      "KYC Verified: no",
      "Tax ID:",
      "Currency: USD",
      "Milestone: Consulting",
      "Invoice Total: 120",
    ]);
    await page.getByLabel("Payroll CSV or vendor invoice (PDF/PNG/JPEG)").setInputFiles({
      name: "nokyc.pdf",
      mimeType: "application/pdf",
      buffer: pdf,
    });
    await page.getByRole("button", { name: "Run AI Audit" }).click();
    await expect(table.getByText("error: MISSING_KYC")).toBeVisible();
    await page.getByRole("button", { name: "Resolve missing KYC for INV-NOKYC" }).click();
    await expect(table.getByText("error: MISSING_KYC")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Approve batch" })).toBeEnabled();
  });
});
