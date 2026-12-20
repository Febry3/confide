import { expect, test } from "@playwright/test";

test.describe("Batch expiry, cancellation & refund browser flow", () => {
  test("checker sets past expiry, cancels batch, sees refund links and claim portal rejects cancelled batch", async ({ browser, request }) => {
    const reset = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(reset.status()).toBe(200);
    const batchId = `batch-ui-cancel-${Date.now()}`;
    const lock = await request.post("/api/batches/lock", {
      data: {
        batchId,
        fundingTotalStroops: "12600000000",
        items: [
          {
            id: "INV-UI-CXL-001",
            recipientLabel: "Cancel UI Payee",
            recipientEmail: "cancel-ui@example.com",
            localCurrency: "CLP",
            localAmount: 1200000,
            kycVerified: true,
            taxId: "CL-771234",
            milestone: "Cancellation UI",
            dueDate: "2026-12-20",
          },
        ],
      },
    });
    expect(lock.status()).toBe(201);
    const lockBody = await lock.json();
    const claimLink = String(lockBody.claims[0].claimLink);

    const checkerContext = await browser.newContext();
    const checkerPage = await checkerContext.newPage();
    await checkerPage.goto(`/login?next=/dashboard/batches/${batchId}`);
    await Promise.all([
      checkerPage.waitForURL((url) => url.pathname.startsWith(`/dashboard/batches/${batchId}`)),
      checkerPage.getByTestId("demo-login-checker").click(),
    ]);
    await checkerPage.locator('[data-testid="batch-detail-ready"]').waitFor();
    await expect(checkerPage.getByTestId("batch-lifecycle-status")).toContainText(
      "Escrow funded & root committed",
    );

    await checkerPage.locator('input[aria-label="Batch expiry"]').fill("2020-01-01T00:00");
    await checkerPage.getByTestId("set-batch-expiry").click();
    await expect(checkerPage.locator("[data-sonner-toast]").filter({ hasText: "Batch expiry set" })).toBeVisible();
    await expect(checkerPage.getByTestId("batch-lifecycle-status")).toContainText("Expired");

    await checkerPage.getByTestId("cancel-expired-batch").click();
    await expect(
      checkerPage
        .locator("[data-sonner-toast]")
        .filter({ hasText: "cancelled on-chain; unclaimed escrow refund status: refunded" }),
    ).toBeVisible();
    await expect(checkerPage.getByTestId("batch-lifecycle-status")).toContainText("Cancelled");
    const details = checkerPage.getByTestId("batch-cancellation-details");
    await expect(details).toBeVisible();
    await expect(checkerPage.getByTestId("refund-status")).toContainText("refunded");
    await expect(details.getByRole("link", { name: /On-chain cancellation tx/ })).toHaveAttribute(
      "href",
      /https:\/\/stellar\.expert\/explorer\/testnet\/tx\/[0-9a-f]{64}/,
    );
    await expect(details.getByRole("link", { name: /Escrow refund tx/ })).toHaveAttribute(
      "href",
      /https:\/\/stellar\.expert\/explorer\/testnet\/tx\/[0-9a-f]{64}/,
    );

    await checkerPage.goto(`/dashboard/privacy?batchId=${batchId}`);
    await checkerPage.locator('main[data-ready="true"]').waitFor();
    await expect(checkerPage.getByTestId("privacy-cancel-link")).toBeVisible();
    await expect(checkerPage.getByTestId("privacy-refund-link")).toBeVisible();

    const claimerContext = await browser.newContext();
    const claimerPage = await claimerContext.newPage();
    await claimerPage.goto(claimLink);
    await claimerPage.locator('main[data-ready="true"]').waitFor();
    await expect(claimerPage.getByTestId("claim-cancelled-message")).toContainText(
      "This batch was cancelled by the employer",
    );
    await expect(claimerPage.getByRole("button", { name: "Generate ZK Proof & Claim" })).toBeDisabled();

    await checkerContext.close();
    await claimerContext.close();
  });
});
