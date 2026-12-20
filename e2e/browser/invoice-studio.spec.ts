import { expect, test } from "@playwright/test";
import { registerWorkspace } from "./register-workspace";

async function registerFreshOrg(page: import("@playwright/test").Page, label: string) {
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const orgName = `${label} Org ${stamp}`;
  await page.goto("/login");
  await registerWorkspace(page, {
    fullName: "Invoice Studio Tester",
    email: `${label.toLowerCase()}-${stamp}@confide.test`,
    password: "InvoicePass!2026",
    organizationName: orgName,
  });
  await expect(page).toHaveURL(/\/dashboard$/);
  return orgName;
}

test.describe("Invoice & Payslip Template Studio browser journeys", () => {
  test.beforeEach(async ({ request }) => {
    const response = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(response.status()).toBe(200);
  });

  test("AI draft, manual line items, custom template, live preview, PDF print and import into /employer through escrow lock", async ({ page }) => {
    await registerFreshOrg(page, "Studio");
    await page.goto("/dashboard/invoices");
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByRole("heading", { name: "Invoice & Payslip Studio" })).toBeVisible();
    await expect(page.getByTestId("invoice-preview")).toHaveCount(0);
    await page.getByRole("button", { name: "New invoice" }).click();

    await page.getByRole("button", { name: "Generate AI Draft" }).click();
    await expect(page.getByLabel("Recipient Name")).toHaveValue("Ana Rojas");
    await expect(page.getByLabel("Recipient Email")).toHaveValue("ana.rojas@example.com");
    await expect(page.getByLabel("Currency")).toHaveValue("CLP");
    await expect(page.getByLabel("Tax ID")).toHaveValue("CL-771234");
    await expect(page.getByTestId("invoice-total")).toHaveText("CLP 1,200,000.00");

    const editorDialog = page.getByRole("dialog", { name: "New Invoice & Payslip" });
    await editorDialog.getByRole("button", { name: "Preview document" }).click();
    const previewDialog = page.getByRole("dialog", { name: "Document Preview" });
    await expect(previewDialog).toBeVisible();
    await expect(page.getByTestId("invoice-preview")).toContainText("Ana Rojas");
    await expect(page.getByTestId("invoice-preview")).toContainText("CLP 1,200,000.00");
    await previewDialog.getByRole("button", { name: "Back to editor" }).click();
    await expect(editorDialog).toBeVisible();

    await page.getByRole("button", { name: "Manual Builder" }).click();
    await page.getByLabel("Recipient Name").fill("Manual Studio Vendor");
    await page.getByLabel("Recipient Email").fill("vendor@manual.studio");
    await page.getByLabel("Tax ID").fill("US-881122");
    await page.getByLabel("Currency").selectOption("USD");
    await page.getByLabel("Milestone").fill("Brand identity sprint");
    await page.getByLabel("Due Date").fill("2026-12-28");
    await page.getByLabel("Notes").fill("Net 15 · Confide Studio invoice");
    await page.getByLabel("Line item description 1").fill("Design system");
    await page.getByLabel("Line item amount 1").fill("1000");
    await page.getByRole("button", { name: "Add line item" }).click();
    await page.getByLabel("Line item description 2").fill("Prototype");
    await page.getByLabel("Line item amount 2").fill("500");
    await expect(page.getByTestId("invoice-total")).toHaveText("USD 1,500.00");
    await editorDialog.getByRole("button", { name: "Preview document" }).click();
    await expect(page.getByTestId("invoice-preview")).toContainText("USD 1,500.00");
    await previewDialog.getByRole("button", { name: "Back to editor" }).click();

    await page.getByLabel("Invoice Template").selectOption({ label: "Corporate Ledger" });
    await page.getByRole("button", { name: "New custom template" }).click();
    await page.getByLabel("Template Name").fill("Retainer Studio");
    await page.getByLabel("Accent Color").fill("#ff8800");
    await page.getByLabel("Legal Header").fill("Manual Studio Vendor Agency");
    await page.getByLabel("Footer").fill("Confidential B2B settlement");
    await page.getByRole("button", { name: "Create Template" }).click();
    await expect(page.getByLabel("Invoice Template")).toHaveValue(/tpl_/);
    await editorDialog.getByRole("button", { name: "Preview document" }).click();
    await expect(page.getByTestId("invoice-preview")).toContainText("Manual Studio Vendor Agency");
    await previewDialog.getByRole("button", { name: "Back to editor" }).click();

    await page.getByRole("button", { name: "Print / Export PDF" }).click();
    await page.getByRole("button", { name: "Save Invoice" }).click();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: /Invoice INV-.* saved/ })).toBeVisible();
    const savedTable = page.getByRole("table", { name: "Saved invoices" });
    await expect(savedTable).toContainText("Manual Studio Vendor");
    await expect(savedTable).toContainText("USD 1,500.00");

    await page.getByRole("button", { name: /Preview invoice/ }).first().click();
    const savedPreviewDialog = page.getByRole("dialog", { name: "Document Preview" });
    await expect(savedPreviewDialog).toBeVisible();
    await expect(page.getByTestId("invoice-preview")).toContainText("Manual Studio Vendor Agency");
    await expect(page.getByTestId("invoice-preview")).toContainText("USD 1,500.00");
    await savedPreviewDialog.getByRole("button", { name: "Close preview" }).click();
    await expect(savedPreviewDialog).toBeHidden();

    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();
    await page.getByRole("button", { name: "Import Invoices from Studio" }).click();
    await expect(page.getByRole("heading", { name: "Import Invoices from Studio" })).toBeVisible();
    await expect(page.getByRole("dialog").getByText("Manual Studio Vendor")).toBeVisible();
    await page.getByRole("button", { name: "Import Selected Invoices" }).click();
    await expect(page.getByText("Imported 1 invoice from Invoice Studio")).toBeVisible();
    const table = page.getByRole("table", { name: "Audited payout rows" });
    await expect(table.locator("tbody tr")).toHaveCount(1);
    await expect(table).toContainText("Manual Studio Vendor");
    await expect(table).toContainText("USD");
    await expect(page.getByRole("button", { name: "Approve batch" })).toBeEnabled();
    await page.getByRole("button", { name: "Approve batch" }).click();
    await page.getByRole("button", { name: "Fetch Reflector FX quotes" }).click();
    await expect(page.getByText("100% Solvent / Reserve Check passed")).toBeVisible();
    await page.getByRole("button", { name: "Lock Batch Escrow" }).click();
    await expect(page.getByText("Escrow funded & root committed")).toBeVisible();
  });
});
