import { expect, test } from "@playwright/test";

async function registerFreshOrg(page: import("@playwright/test").Page, label: string) {
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const orgName = `${label} Org ${stamp}`;
  await page.goto("/login");
  await page.getByRole("button", { name: "Register" }).click();
  await page.getByLabel("Full Name").fill("Governance Tester");
  await page.getByLabel("Work Email").fill(`${label.toLowerCase()}-${stamp}@confide.test`);
  await page.getByLabel("Password (min 8 characters)").fill("GovernancePass!2026");
  await page.getByLabel("Organization Name").fill(orgName);
  await page.getByRole("button", { name: "Create Organization" }).click();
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
  const href = await page.getByRole("link", { name: /Open Batch Detail/ }).first().getAttribute("href");
  const batchId = href?.split("/").pop() ?? "";
  expect(batchId.length).toBeGreaterThan(3);
  return batchId;
}

test.describe("Privacy Explorer, MPC Treasury Console & Settings browser journeys", () => {
  test.beforeEach(async ({ request }) => {
    const response = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(response.status()).toBe(200);
  });

  test("Privacy Explorer shows public-vs-private split, Redact/Reveal toggle, zero-leak badge and 6-layer matrix", async ({ page }) => {
    await registerFreshOrg(page, "Privacy");
    const batchId = await lockSampleBatch(page);
    await page.goto(`/dashboard/privacy?batchId=${batchId}`);
    await page.locator('main[data-ready="true"]').waitFor();

    await expect(page.getByRole("heading", { name: "Privacy & ZK Explorer" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Public Stellar Blockchain" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Private Organization Vault" })).toBeVisible();
    await expect(page.getByTestId("zero-leak-badge")).toHaveText("0 bytes of salary/PII leaked");

    const publicPane = page.getByTestId("public-pane");
    await expect(publicPane).toContainText("$3,643.50 USDC");
    await expect(publicPane).toContainText("32 bytes");
    await expect(publicPane).toContainText("256 bytes");
    await expect(publicPane).toContainText("KYC enforced = true");
    await expect(publicPane).not.toContainText("Ana Rojas");
    await expect(publicPane).not.toContainText("INV-CLP-001");
    await expect(page.getByRole("link", { name: /Verify ZK Payroll Verifier contract on Stellar Expert/ })).toHaveAttribute(
      "href",
      /https:\/\/stellar\.expert\/explorer\/testnet\/contract\//,
    );

    await expect(page.getByTestId("private-vault-redacted")).toBeVisible();
    await expect(page.getByText("Ana Rojas")).toHaveCount(0);
    await expect(page.getByText("INV-CLP-001")).toHaveCount(0);

    await page.getByTestId("privacy-toggle").click();
    await expect(page.getByTestId("private-vault-revealed")).toBeVisible();
    await expect(page.getByText("Ana Rojas")).toBeVisible();
    await expect(page.getByText("INV-CLP-001")).toBeVisible();
    await expect(page.getByTestId("private-claim-INV-CLP-001")).toContainText("$1,260.00 USDC");
    await expect(page.getByTestId("private-claim-INV-CLP-001")).toContainText("KYC flag = 1");

    await page.getByTestId("privacy-toggle").click();
    await expect(page.getByTestId("private-vault-redacted")).toBeVisible();
    await expect(page.getByText("Ana Rojas")).toHaveCount(0);

    for (const layer of [
      "Fystack MPC Treasury",
      "Reflector Oracle",
      "Trustless Work Escrow",
      "ZK Payroll Verifier Contract",
      "Passkey Smart Wallet",
      "OpenZeppelin Relayer",
    ]) {
      await expect(page.getByRole("heading", { name: layer, exact: true })).toBeVisible();
    }

    await page.goto("/dashboard");
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByTestId("checklist-privacy_inspected")).toHaveAttribute("data-complete", "true");
  });

  test("MPC Treasury Console provisions wallet, shows balances/trustline and Aggregate Lump-Sum Funding Transfer Ledger", async ({ page }) => {
    await registerFreshOrg(page, "Treasury");
    await page.goto("/dashboard/treasury");
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByRole("heading", { name: "MPC Treasury Console" })).toBeVisible();
    await expect(page.getByText("No aggregate funding transfers yet")).toBeVisible();
    await page.getByRole("button", { name: "Provision MPC Treasury Wallet" }).click();
    await expect(page.getByTestId("treasury-console-address")).toHaveText(/^G[A-Z2-7]{55}$/);
    await expect(page.getByText("USDC trustline active")).toBeVisible();
    await expect(page.getByTestId("treasury-console-usdc")).toContainText("$50,000.00 USDC");
    await expect(page.getByTestId("treasury-console-usdc")).toContainText("500000000000 stroops");

    const batchId = await lockSampleBatch(page);
    await page.goto("/dashboard/treasury");
    await page.locator('main[data-ready="true"]').waitFor();
    const ledger = page.getByRole("table", { name: "Aggregate lump-sum funding transfer ledger" });
    await expect(ledger).toContainText(batchId);
    await expect(ledger).toContainText(/fys_stub_/);
    await expect(ledger).toContainText("EXECUTED");
    await expect(ledger).toContainText("$3,643.50 USDC");
    await expect(ledger).toContainText("36435000000 stroops");
    await expect(ledger.getByRole("link", { name: /View transfer on Stellar Explorer/ })).toHaveAttribute(
      "href",
      /https:\/\/stellar\.expert\/explorer\/testnet\/tx\/[0-9a-f]{64}/,
    );
  });

  test("Settings updates org profile and policy cap, logs audit event, reflects on /employer, shows roles and signs out", async ({ page }) => {
    const orgName = await registerFreshOrg(page, "Settings");
    await page.goto("/dashboard/settings");
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByRole("heading", { name: "Organization & Compliance Settings" })).toBeVisible();
    await expect(page.getByText("Finance Admin", { exact: true })).toBeVisible();
    await expect(page.getByText("MPC Approver", { exact: true })).toBeVisible();
    await expect(page.getByText("Compliance Auditor", { exact: true })).toBeVisible();

    await page.getByLabel("Organization Name").fill(`${orgName} Holding`);
    await page.getByLabel("Legal Entity Name").fill("Settings Holdings S.A.");
    await page.getByLabel("Tax ID").fill("CL-777000");
    await page.getByLabel("Registered Address").fill("Av. Apoquindo 4501, Santiago");
    await page.getByLabel("Default AI Policy Cap (USD)").fill("50");
    await page.getByRole("button", { name: "Save Organization Settings" }).click();
    await expect(page.getByText(/Organization settings saved · default AI policy cap \$50/)).toBeVisible();
    await expect(page.getByTestId("active-org-name")).toHaveText(`${orgName} Holding`);
    const auditLog = page.getByRole("list", { name: "Full organization compliance audit log" });
    await expect(auditLog).toContainText("ORG_POLICY_UPDATED");

    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();
    await page.getByRole("button", { name: "Load sample Q4 payroll" }).click();
    await expect(page.getByText(/CAP_EXCEEDED/).first()).toBeVisible();

    await page.goto("/dashboard/settings");
    await page.locator('main[data-ready="true"]').waitFor();
    await page.getByRole("button", { name: "Sign Out" }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
});
