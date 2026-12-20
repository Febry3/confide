import { expect, test } from "@playwright/test";

const recipientEmail = "browser-reminder@example.com";

test.describe("Claim Reminders & local My Payouts browser flow", () => {
  test("manual reminder from Batch Detail, real claim populates local history, export and clear", async ({ browser, request }) => {
    const reset = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(reset.status()).toBe(200);
    const batchId = `batch-ui-rem-${Date.now()}`;
    const lock = await request.post("/api/batches/lock", {
      data: {
        batchId,
        fundingTotalStroops: "12600000000",
        items: [
          {
            id: "INV-UI-REM-001",
            recipientLabel: "Ana UI Reminder",
            recipientEmail,
            localCurrency: "CLP",
            localAmount: 1200000,
            kycVerified: true,
            taxId: "CL-771234",
            milestone: "Reminder UI",
            dueDate: "2026-12-20",
          },
        ],
      },
    });
    expect(lock.status()).toBe(201);
    const lockBody = await lock.json();
    const claimLink = String(lockBody.claims[0].claimLink);

    const makerContext = await browser.newContext();
    const makerPage = await makerContext.newPage();
    await makerPage.goto(`/login?next=/dashboard/batches/${batchId}`);
    await Promise.all([
      makerPage.waitForURL((url) => url.pathname.startsWith(`/dashboard/batches/${batchId}`)),
      makerPage.getByTestId("demo-login-maker").click(),
    ]);
    await makerPage.locator('[data-testid="batch-detail-ready"]').waitFor();
    await expect(makerPage.getByTestId("claim-reminder-count-INV-UI-REM-001")).toContainText(
      "Reminders: 0",
    );
    await makerPage.getByTestId("send-reminder-INV-UI-REM-001").click();
    await expect(
      makerPage.locator("[data-sonner-toast]").filter({ hasText: "Sent 1 reminder for INV-UI-REM-001" }),
    ).toBeVisible();
    await expect(makerPage.getByTestId("claim-reminder-count-INV-UI-REM-001")).toContainText(
      "Reminders: 1",
    );

    const claimerContext = await browser.newContext();
    const claimerPage = await claimerContext.newPage();
    await claimerPage.goto(claimLink);
    await claimerPage.locator('main[data-ready="true"]').waitFor();
    await claimerPage.getByRole("button", { name: "Sign in with Passkey" }).click();
    await expect(claimerPage.getByTestId("passkey-wallet-address")).toBeVisible();
    await claimerPage.getByRole("button", { name: "Generate ZK Proof & Claim" }).click();
    await expect(claimerPage.getByText("Private Payout Confirmed")).toBeVisible({
      timeout: 60_000,
    });
    await expect(claimerPage.getByText(/1260\.0/).first()).toBeVisible();
    await expect(claimerPage.getByRole("link", { name: /View payout on Stellar Explorer/ })).toHaveAttribute(
      "href",
      /https:\/\/stellar\.expert\/explorer\/testnet\/tx\/[0-9a-f]{64}/,
    );

    await claimerPage.goto("/my-payouts");
    await claimerPage.locator('main[data-ready="true"]').waitFor();
    const payoutRow = claimerPage.getByTestId(`my-payout-${batchId}`);
    await expect(payoutRow).toBeVisible();
    await expect(payoutRow).toContainText(batchId);
    await expect(payoutRow).toContainText("INV-UI-REM-001");
    await expect(payoutRow).toContainText("$1,260.00 USDC");
    await expect(payoutRow.getByRole("link", { name: /Stellar Explorer/ })).toBeVisible();

    const downloadPromise = claimerPage.waitForEvent("download");
    await claimerPage.getByTestId("export-my-payouts").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^confide-my-payouts-.*\.csv$/);

    await claimerPage.reload();
    await claimerPage.locator('main[data-ready="true"]').waitFor();
    await expect(claimerPage.getByTestId(`my-payout-${batchId}`)).toBeVisible();

    await claimerPage.getByTestId("clear-my-payouts").click();
    await expect(claimerPage.getByTestId("my-payouts-empty")).toBeVisible();
    const stored = await claimerPage.evaluate(() =>
      window.localStorage.getItem("confide:my-payouts:v1"),
    );
    expect(stored).toBeNull();

    await makerContext.close();
    await claimerContext.close();
  });
});
