import { expect, test } from "@playwright/test";

test.describe("Employer Dashboard Fystack MPC funding lifecycle", () => {
  test.beforeEach(async ({ request }) => {
    const response = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(response.status()).toBe(200);
  });

  test.afterEach(async ({ request }) => {
    await request.put("/api/treasury/stub-state", { data: { reset: true } });
  });

  test("polls PENDING_APPROVAL transfer via refresh button and reveals root commitment + claim links after EXECUTED", async ({ page, request }) => {
    const stateResponse = await request.put("/api/treasury/stub-state", {
      data: { transferBehavior: "pending", pendingPollsBeforeExecuted: 1 },
    });
    expect(stateResponse.status()).toBe(200);

    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();
    await page.getByRole("button", { name: "Load sample Q4 payroll" }).click();
    await page.getByRole("button", { name: "Resolve missing KYC for INV-IDR-003" }).click();
    await page.getByRole("button", { name: "Approve batch" }).click();
    await page.getByRole("button", { name: "Fetch Reflector FX quotes" }).click();
    await expect(page.getByText("100% Solvent / Reserve Check passed")).toBeVisible();
    await page.getByRole("button", { name: "Lock Batch Escrow" }).click();

    await expect(
      page.getByRole("heading", { name: "Fystack MPC Funding Pending Approval" }),
    ).toBeVisible();
    await expect(page.getByTestId("fystack-pending-status")).toContainText("PENDING_APPROVAL");
    await expect(page.getByTestId("fystack-pending-transfer-id")).toHaveText(/^fys_stub_/);
    await expect(page.getByTestId("fystack-pending-idempotency-key")).toHaveText(/^[0-9a-f-]{36}$/);
    await expect(page.getByRole("table", { name: "Private claim links" })).toHaveCount(0);

    await page.getByRole("button", { name: "Refresh Fystack Transfer Status" }).click();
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
    await expect(
      page.getByRole("table", { name: "Private claim links" }).locator("tbody tr"),
    ).toHaveCount(3);
  });

  test("shows actionable error and no claim links when Fystack MPC transfer fails", async ({ page, request }) => {
    const stateResponse = await request.put("/api/treasury/stub-state", {
      data: { transferBehavior: "fail" },
    });
    expect(stateResponse.status()).toBe(200);

    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();
    await page.getByRole("button", { name: "Load sample Q4 payroll" }).click();
    await page.getByRole("button", { name: "Resolve missing KYC for INV-IDR-003" }).click();
    await page.getByRole("button", { name: "Approve batch" }).click();
    await page.getByRole("button", { name: "Fetch Reflector FX quotes" }).click();
    await expect(page.getByText("100% Solvent / Reserve Check passed")).toBeVisible();
    await page.getByRole("button", { name: "Lock Batch Escrow" }).click();

    await expect(page.getByText(/Fystack MPC funding transfer .* ended with status FAILED/)).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Fystack MPC Funding Pending Approval" }),
    ).toHaveCount(0);
    await expect(page.getByText("Escrow funded & root committed")).toHaveCount(0);
    await expect(page.getByRole("table", { name: "Private claim links" })).toHaveCount(0);
  });
});
