import { expect, test } from "@playwright/test";

test.describe("Full SaaS workspace end-to-end journey", () => {
  test.beforeEach(async ({ request }) => {
    const response = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(response.status()).toBe(200);
  });

  test("landing -> demo login -> dashboard -> invoice studio -> employer lock -> batch detail -> email inbox -> claim portal real ZK claim -> privacy -> treasury -> settings -> sign out", async ({ page }) => {
    const stamp = Date.now();
    const recipientName = `Journey Vendor ${stamp}`;
    const recipientEmail = `journey-${stamp}@example.com`;

    // 1. Landing page + 1-click demo workspace
    await page.goto("/");
    await expect(page.getByTestId("contract-trust-strip")).toBeVisible();
    await page.getByRole("link", { name: "Sign In", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole("button", { name: "Enter Demo Workspace" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByRole("heading", { name: "Executive Dashboard" })).toBeVisible();
    await expect(page.getByTestId("active-org-name")).toHaveText("Acme Global Ltd.");

    // 2. Invoice Studio: AI draft + manual invoice + email dispatch
    await page.goto("/dashboard/invoices");
    await page.locator('main[data-ready="true"]').waitFor();
    await page.getByRole("button", { name: "New invoice" }).click();
    await page.getByRole("button", { name: "Generate AI Draft" }).click();
    await expect(page.getByLabel("Recipient Name")).toHaveValue("Ana Rojas");
    await expect(page.getByTestId("invoice-total")).toHaveText("CLP 1,200,000.00");

    await page.getByRole("button", { name: "Manual Builder" }).click();
    await page.getByLabel("Recipient Name").fill(recipientName);
    await page.getByLabel("Recipient Email").fill(recipientEmail);
    await page.getByLabel("Tax ID").fill("US-JOURNEY-001");
    await page.getByLabel("Currency").selectOption("USD");
    await page.getByLabel("Milestone").fill("Confidential advisory retainer");
    await page.getByLabel("Due Date").fill("2026-12-30");
    await page.getByLabel("Notes").fill("Full SaaS journey invoice");
    await page.getByLabel("Line item description 1").fill("Advisory retainer");
    await page.getByLabel("Line item amount 1").fill("1500");
    await expect(page.getByTestId("invoice-total")).toHaveText("USD 1,500.00");
    await page.getByRole("button", { name: "Save Invoice" }).click();
    const saveStatus = page.getByText(/Invoice INV-.* saved to Acme Global Ltd\./);
    await expect(saveStatus).toBeVisible();
    const saveStatusText = (await saveStatus.textContent()) ?? "";
    const invoiceId = /Invoice (INV-[A-Za-z0-9_-]+) saved/.exec(saveStatusText)?.[1] ?? "";
    expect(invoiceId.length).toBeGreaterThan(4);
    await page.getByRole("button", { name: "Send to Employee Email" }).first().click();
    await expect(page.getByText(new RegExp(`Email delivered_sandbox to ${recipientEmail}`))).toBeVisible();

    // 3. Payroll Run: import Studio invoice, audit, FX, MPC solvency, escrow lock
    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();
    await page.getByRole("button", { name: "Import Invoices from Studio" }).click();
    await expect(page.getByRole("heading", { name: "Import Invoices from Studio" })).toBeVisible();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(recipientName).first()).toBeVisible();
    const checkboxes = dialog.getByRole("checkbox");
    const checkboxCount = await checkboxes.count();
    expect(checkboxCount).toBeGreaterThan(0);
    for (let index = 0; index < checkboxCount; index += 1) {
      const checkbox = checkboxes.nth(index);
      const ariaLabel = (await checkbox.getAttribute("aria-label")) ?? "";
      const shouldCheck = ariaLabel === `Select invoice ${invoiceId}`;
      const checked = await checkbox.isChecked();
      if (shouldCheck && !checked) await checkbox.check();
      if (!shouldCheck && checked) await checkbox.uncheck();
    }
    await page.getByRole("button", { name: "Import Selected Invoices" }).click();
    await expect(page.getByText("Imported 1 invoice from Invoice Studio")).toBeVisible();
    const auditedTable = page.getByRole("table", { name: "Audited payout rows" });
    await expect(auditedTable.locator("tbody tr")).toHaveCount(1);
    await expect(auditedTable).toContainText(recipientName);
    await expect(auditedTable).toContainText("USD");
    await page.getByRole("button", { name: "Approve batch" }).click();
    await page.getByRole("button", { name: "Fetch Reflector FX quotes" }).click();
    await expect(page.getByText("100% Solvent / Reserve Check passed")).toBeVisible();
    await page.getByRole("button", { name: "Lock Batch Escrow" }).click();
    await expect(page.getByText("Escrow funded & root committed")).toBeVisible();
    await expect(page.getByTestId("fystack-funding-status")).toHaveText("EXECUTED");
    const batchHref = await page.getByRole("link", { name: /Open Batch Detail/ }).first().getAttribute("href");
    const batchId = batchHref?.split("/").pop() ?? "";
    expect(batchId.length).toBeGreaterThan(3);

    // 4. Batch Detail: claim email dispatch + compliance attestation download
    await page.getByRole("link", { name: /Open Batch Detail/ }).first().click();
    await expect(page).toHaveURL(new RegExp(`/dashboard/batches/${batchId}$`));
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByTestId("batch-claim-progress")).toContainText("0 / 1");
    const emailInput = page.getByLabel(`Email for ${invoiceId}`);
    await expect(emailInput).toHaveValue(recipientEmail);
    await page.getByRole("button", { name: "Save Contractor Emails" }).click();
    await expect(page.getByText("Saved 1 contractor email address")).toBeVisible();
    await page.getByRole("button", { name: "Dispatch Claim Emails" }).click();
    await expect(page.getByText("Dispatched 1 Confidential Payout Claim Email")).toBeVisible();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: /Download Compliance Attestation JSON/ }).first().click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain(`confide-compliance-attestation-${batchId}.json`);

    // 5. Email Inbox Preview -> Claim Portal -> Passkey + real client-side Groth16 claim
    await page.goto("/dashboard/emails");
    await page.locator('main[data-ready="true"]').waitFor();
    await page.getByRole("button", { name: /Preview email to/ }).first().click();
    const preview = page.getByTestId("email-preview");
    await expect(preview).toContainText("Your private USDC payout is ready");
    const claimCta = preview.getByRole("link", { name: /Claim USDC Privately with Passkey/i });
    await expect(claimCta).toHaveAttribute("href", /\/claim\//);
    await claimCta.click();
    await expect(page).toHaveURL(/\/claim\/.+/);
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByTestId("claim-trust-banner")).toContainText(
      "Escrow Verified · Funds Locked on Stellar",
    );
    await expect(page.getByText("$1,500.00 USDC").first()).toBeVisible();
    await page.getByRole("button", { name: "Sign in with Passkey" }).click();
    await expect(page.getByTestId("passkey-wallet-address")).toHaveText(/^C[A-Z2-7]{55}$/);
    await page.getByRole("button", { name: "Generate ZK Proof & Claim" }).click();
    await expect(page.getByText("Payout complete")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole("heading", { name: "ZK Proof Inspector" })).toBeVisible();
    await expect(page.getByTestId("inspector-amount")).toHaveText("15000000000");

    // 6. Privacy Explorer
    await page.goto("/dashboard/privacy");
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByTestId("zero-leak-badge")).toHaveText("0 bytes of salary/PII leaked");
    await expect(page.getByTestId("private-vault-redacted")).toBeVisible();
    await expect(page.getByText(recipientName)).toHaveCount(0);
    await page.getByTestId("privacy-toggle").click();
    await expect(page.getByTestId("private-vault-revealed")).toContainText(recipientName);
    await expect(page.getByTestId("private-vault-revealed")).toContainText("KYC flag = 1");

    // 7. MPC Treasury Console
    await page.goto("/dashboard/treasury");
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByTestId("treasury-console-address")).toHaveText(/^G[A-Z2-7]{55}$/);
    const ledger = page.getByRole("table", { name: "Aggregate lump-sum funding transfer ledger" });
    await expect(ledger).toContainText(batchId);
    await expect(ledger).toContainText("EXECUTED");

    // 8. Settings -> Sign Out
    await page.goto("/dashboard/settings");
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByText("Finance Admin", { exact: true })).toBeVisible();
    await expect(page.getByText("MPC Approver", { exact: true })).toBeVisible();
    await expect(page.getByText("Compliance Auditor", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Sign Out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("button", { name: "Enter Demo Workspace" })).toBeVisible();
  });
});
