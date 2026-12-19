import { expect, test } from "@playwright/test";

const approvedItems = [
  {
    id: "INV-CLP-001",
    recipientLabel: "Ana Rojas",
    localCurrency: "CLP",
    localAmount: 1200000,
    kycVerified: true,
    taxId: "CL-771234",
    milestone: "November remote payroll",
    dueDate: "2026-12-20",
  },
];

test.describe("High-trust landing page & contractor claim portal polish", () => {
  test.beforeEach(async ({ request }) => {
    const response = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(response.status()).toBe(200);
  });

  test("landing page shows live contract trust strip, lucide icons, custody guarantee and Sign In / Open Workspace CTAs", async ({ page }) => {
    const configResponse = await page.request.get("/api/config");
    expect(configResponse.status()).toBe(200);
    const config = await configResponse.json();

    await page.goto("/");
    const strip = page.getByTestId("contract-trust-strip");
    await expect(strip).toBeVisible();
    await expect(strip).toContainText("Stellar Testnet");
    await expect(strip).toContainText("Fystack Sandbox");
    const verifierLink = strip.getByRole("link", {
      name: /Verify ZK Payroll Verifier Contract on Stellar Expert/,
    });
    await expect(verifierLink).toBeVisible();
    await expect(verifierLink).toHaveAttribute(
      "href",
      `https://stellar.expert/explorer/testnet/contract/${config.stellar.verifierContractId}`,
    );
    const escrowLink = strip.getByRole("link", {
      name: /Verify Trustless Work Escrow Contract on Stellar Expert/,
    });
    await expect(escrowLink).toHaveAttribute(
      "href",
      `https://stellar.expert/explorer/testnet/contract/${config.stellar.escrowContractId}`,
    );

    await expect(page.getByRole("heading", { name: "Custody & Zero-Leak Guarantee" })).toBeVisible();
    const feature = page.locator("article").filter({ hasText: "Corporate MPC treasury" }).first();
    await expect(feature.locator("svg")).toHaveCount(1);

    const signIn = page.getByRole("link", { name: "Sign In", exact: true });
    await expect(signIn).toHaveAttribute("href", "/login");
    const openWorkspace = page.getByRole("link", { name: "Open Workspace", exact: true });
    await expect(openWorkspace).toHaveAttribute("href", "/dashboard");

    await signIn.click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("button", { name: "Enter Demo Workspace" })).toBeVisible();
  });

  test("claim portal shows Escrow Verified trust banner, bank-grade payout and zero-crypto reassurance without login", async ({ page }) => {
    const lock = await page.request.post("/api/batches/lock", {
      data: {
        items: approvedItems,
        fundingTotalStroops: "12600000000",
        batchId: `batch-claim-trust-${Date.now()}`,
      },
    });
    expect(lock.status()).toBe(201);
    const lockBody = await lock.json();
    const claimLink = String(lockBody.claims[0].claimLink);

    await page.goto(claimLink);
    await page.locator('main[data-ready="true"]').waitFor();
    const banner = page.getByTestId("claim-trust-banner");
    await expect(banner).toBeVisible();
    await expect(
      banner.getByRole("heading", { name: "Escrow Verified · Funds Locked on Stellar" }),
    ).toBeVisible();
    await expect(banner.getByText("No browser extension", { exact: true })).toBeVisible();
    await expect(banner.getByText("No seed phrase", { exact: true })).toBeVisible();
    await expect(banner.getByText("$0 gas fees", { exact: true })).toBeVisible();
    await expect(banner.getByText("Unlinkable fresh Passkey Smart Wallet", { exact: true })).toBeVisible();
    const escrowProof = banner.getByRole("link", {
      name: /Verify escrow proof on Stellar Explorer/,
    });
    await expect(escrowProof).toHaveAttribute("href", lockBody.escrow.explorerUrl);

    await expect(page.getByText("$1,260.00 USDC").first()).toBeVisible();
    await expect(page.getByTestId("claim-exact-amount")).toContainText("1260.0000000 USDC");
    await expect(page.getByTestId("claim-exact-amount")).toContainText("12600000000 stroops");
    await expect(page.getByText(/Committed batch verified/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in with Passkey" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Generate ZK Proof & Claim" })).toBeVisible();
  });
});
