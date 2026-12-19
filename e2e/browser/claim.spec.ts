import { expect, test } from "@playwright/test";
import { parseClaimCredential } from "@payroll/zk-compliance";

test.describe("Contractor claim portal browser journey", () => {
  test.beforeEach(async ({ request }) => {
    const response = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(response.status()).toBe(200);
  });

  test.afterEach(async ({ request }) => {
    await request.put("/api/treasury/stub-state", { data: { reset: true } });
  });

  test("invalid or malformed claim token shows a clear error state", async ({ page }) => {
    await page.goto("/claim/not-a-valid-claim-token");
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByRole("heading", { name: "Invalid Claim Link" })).toBeVisible();
    await expect(page.getByText(/Invalid claim link/)).toBeVisible();
  });

  test("opens private claim link in fresh browser, passkey onboards, generates real ZK proof locally, pays out, and blocks replay", async ({ browser, page }) => {
    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();
    await page.getByRole("button", { name: "Load sample Q4 payroll" }).click();
    await page.getByRole("button", { name: "Resolve missing KYC for INV-IDR-003" }).click();
    await page.getByRole("button", { name: "Approve batch" }).click();
    await page.getByRole("button", { name: "Fetch Reflector FX quotes" }).click();
    await expect(page.getByText("100% Solvent / Reserve Check passed")).toBeVisible();
    await expect(page.locator('[aria-label="Fystack MPC Treasury"]').getByText("USDC trustline active")).toBeVisible();
    await page.getByRole("button", { name: "Lock Batch Escrow" }).click();
    await expect(page.getByText("Escrow funded & root committed")).toBeVisible();
    await expect(page.getByTestId("fystack-funding-status")).toHaveText("EXECUTED");
    await expect(page.getByTestId("fystack-transfer-id")).toHaveText(/^fys_stub_/);
    await expect(page.getByTestId("fystack-idempotency-key")).toHaveText(/^[0-9a-f-]{36}$/);
    await expect(
      page.getByRole("link", { name: "View Fystack MPC funding on Stellar Explorer" }).first(),
    ).toHaveAttribute(
      "href",
      /https:\/\/stellar\.expert\/explorer\/testnet\/tx\/[0-9a-f]{64}/,
    );
    const claimLink = await page.getByLabel("Claim link for INV-CLP-001").inputValue();
    const token = claimLink.split("/claim/")[1] ?? "";
    const credential = parseClaimCredential(token);
    const secret = credential.secret;

    const incognitoContext = await browser.newContext();
    const claimPage = await incognitoContext.newPage();
    let submittedBody = "";
    claimPage.on("request", (request) => {
      if (request.url().includes("/api/claims/submit") && request.method() === "POST") {
        submittedBody = request.postData() ?? "";
      }
    });
    await claimPage.goto(claimLink);
    await claimPage.locator('main[data-ready="true"]').waitFor();
    await expect(claimPage.getByText("1260.0000000 USDC")).toBeVisible();
    await expect(claimPage.getByText(/Batch reference:/)).toBeVisible();
    await expect(claimPage.getByText(/Committed batch verified/)).toBeVisible();

    await claimPage.getByRole("button", { name: "Sign in with Passkey" }).click();
    const addressLocator = claimPage.getByTestId("passkey-wallet-address");
    await expect(addressLocator).toHaveText(/^C[A-Z2-7]{55}$/);
    const passkeyAddress = await addressLocator.textContent();
    expect(passkeyAddress).toBeTruthy();

    await claimPage.getByRole("button", { name: "Generate ZK Proof & Claim" }).click();
    await expect(claimPage.getByText("Payout complete")).toBeVisible({ timeout: 60_000 });
    await expect(claimPage.getByRole("heading", { name: "ZK Proof Inspector" })).toBeVisible();
    await expect(claimPage.getByLabel("Groth16 proof payload")).toContainText('"pi_a"');
    await expect(claimPage.getByLabel("Serialized 256-byte proof")).toHaveText(/^[0-9a-f]{512}$/);
    await expect(claimPage.getByTestId("inspector-nullifier")).toHaveText(/^\d+$/);
    await expect(claimPage.getByTestId("inspector-amount")).toHaveText("12600000000");
    const payoutLink = claimPage.getByRole("link", { name: "View payout on Stellar Explorer" });
    await expect(payoutLink).toHaveAttribute(
      "href",
      /https:\/\/stellar\.expert\/explorer\/testnet\/tx\/[0-9a-f]{64}/,
    );
    expect(submittedBody.length).toBeGreaterThan(0);
    expect(submittedBody).not.toContain(secret);
    expect(submittedBody).not.toContain('"secret"');
    expect(submittedBody).toContain(passkeyAddress ?? "");

    const replayContext = await browser.newContext();
    const replayPage = await replayContext.newPage();
    await replayPage.goto(claimLink);
    await replayPage.locator('main[data-ready="true"]').waitFor();
    await expect(replayPage.getByText("Already claimed").first()).toBeVisible();
    await expect(replayPage.getByRole("button", { name: "Already claimed" })).toBeDisabled();
    await replayContext.close();
    await incognitoContext.close();
  });
});
