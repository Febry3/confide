import { expect, test } from "@playwright/test";
import { registerWorkspace } from "./register-workspace";

async function registerFreshOrg(page: import("@playwright/test").Page, label: string) {
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const orgName = `${label} Org ${stamp}`;
  await page.goto("/login");
  await registerWorkspace(page, {
    fullName: "Email Journey Tester",
    email: `${label.toLowerCase()}-${stamp}@confide.test`,
    password: "EmailPass!2026",
    organizationName: orgName,
  });
  await expect(page).toHaveURL(/\/dashboard$/);
  return orgName;
}

async function lockSampleBatch(page: import("@playwright/test").Page): Promise<string> {
  await page.goto("/employer");
  await page.locator('main[data-ready="true"]').waitFor();
  await page.getByRole("button", { name: "Load sample Q4 payroll" }).click();
  await page.getByRole("button", { name: "Resolve missing KYC for INV-IDR-003" }).click();
  await page.getByRole("button", { name: "Approve batch" }).click();
  await page.getByRole("button", { name: "Fetch Reflector FX quotes" }).click();
  await expect(page.getByText("100% Solvent / Reserve Check passed")).toBeVisible();
  await page.getByRole("button", { name: "Lock Batch Escrow" }).click();
  await expect(page.getByText("Escrow funded & root committed")).toBeVisible();
  const link = page.getByRole("link", { name: /Open Batch Detail/ }).first();
  const href = await link.getAttribute("href");
  const batchId = href?.split("/").pop() ?? "";
  expect(batchId.length).toBeGreaterThan(3);
  return batchId;
}

test.describe("Private email dispatch & Contractor Inbox Preview browser journeys", () => {
  test.beforeEach(async ({ request }) => {
    const response = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(response.status()).toBe(200);
  });

  test("sends an invoice email from the Studio and previews it in the Email Inbox", async ({ page }) => {
    await registerFreshOrg(page, "InvoiceMail");
    await page.goto("/dashboard/invoices");
    await page.locator('main[data-ready="true"]').waitFor();
    await page.getByRole("button", { name: "New invoice" }).click();
    await page.getByRole("button", { name: "Generate AI Draft" }).click();
    await expect(page.getByLabel("Recipient Name")).toHaveValue("Ana Rojas");
    await page.getByRole("button", { name: "Save Invoice" }).click();
    await expect(page.getByText(/Invoice INV-.* saved/)).toBeVisible();
    await page.getByRole("button", { name: "Send to Employee Email" }).first().click();
    await expect(page.getByText(/Email delivered_sandbox to ana\.rojas@example\.com/)).toBeVisible();

    await page.goto("/dashboard/emails");
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByRole("heading", { name: "Email Dispatch & Contractor Inbox Preview" })).toBeVisible();
    const log = page.getByRole("table", { name: "Email dispatch log" });
    await expect(log).toContainText("Ana Rojas");
    await expect(log).toContainText("ana.rojas@example.com");
    await expect(log).toContainText("delivered_sandbox");
    await page.getByRole("button", { name: "Preview email to ana.rojas@example.com" }).click();
    const previewDialog = page.getByRole("dialog", { name: "Contractor Inbox Preview" });
    await expect(previewDialog).toBeVisible();
    const preview = page.getByTestId("email-preview");
    await expect(preview).toContainText("Ana Rojas");
    await expect(preview).toContainText("Invoice / Payslip Notification");
    await expect(preview).toContainText("CLP 1,200,000.00");
  });

  test("dispatches single and bulk claim emails from batch detail and clicks the rendered claim CTA into /claim/[token]", async ({ page }) => {
    await registerFreshOrg(page, "ClaimMail");
    const batchId = await lockSampleBatch(page);
    await page.goto(`/dashboard/batches/${batchId}`);
    await page.locator('main[data-ready="true"]').waitFor();

    await page.getByLabel("Email for INV-CLP-001").fill("ana@example.com");
    await page.getByLabel("Email for INV-TRY-002").fill("emre@example.com");
    await page.getByLabel("Email for INV-IDR-003").fill("siti@example.com");
    await page.getByRole("button", { name: "Save Contractor Emails" }).click();
    await expect(page.getByText("Saved 3 contractor email addresses")).toBeVisible();

    const table = page.getByRole("table", { name: "Private claim links" });
    const firstRow = table.locator("tbody tr").first();
    await firstRow.getByRole("button", { name: "Send Claim Email" }).click();
    await expect(page.getByText(/Claim email delivered_sandbox to ana@example\.com/)).toBeVisible();

    await page.getByRole("button", { name: "Dispatch Claim Emails" }).click();
    await expect(page.getByText("Dispatched 3 Confidential Payout Claim Emails")).toBeVisible();

    await page.goto("/dashboard/emails");
    await page.locator('main[data-ready="true"]').waitFor();
    const log = page.getByRole("table", { name: "Email dispatch log" });
    await expect(log).toContainText("ana@example.com");
    await expect(log).toContainText("emre@example.com");
    await expect(log).toContainText("siti@example.com");
    await expect(log).toContainText("claim");
    await page.getByRole("button", { name: /Preview email to/ }).first().click();
    const preview = page.getByTestId("email-preview");
    await expect(preview).toContainText("Your private USDC payout is ready");
    await expect(preview).toContainText("Claim USDC Privately with Passkey");
    const cta = preview.getByRole("link", { name: /Claim USDC Privately with Passkey/i });
    await expect(cta).toHaveAttribute("href", /\/claim\//);
    await cta.click();
    await expect(page).toHaveURL(/\/claim\/.+/);
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByRole("heading", { name: "Private ZK Payout Claim" })).toBeVisible();
    await expect(page.getByText(/Committed batch verified/)).toBeVisible();
  });
});
