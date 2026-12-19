import { expect, test } from "@playwright/test";
import type { APIRequestContext } from "@playwright/test";

async function setStubState(request: APIRequestContext, data: Record<string, unknown>) {
  const response = await request.put("/api/treasury/stub-state", { data });
  expect(response.status()).toBe(200);
}

test.describe("Employer Dashboard Fystack MPC Treasury panel", () => {
  test.beforeEach(async ({ request }) => {
    await setStubState(request, { reset: true });
  });

  test.afterEach(async ({ request }) => {
    await request.put("/api/treasury/stub-state", { data: { reset: true } });
  });

  test("provisions MPC wallet, shows address/balances/trustline badge, and refreshes balances", async ({ page, request }) => {
    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();

    const panel = page.locator('[aria-label="Fystack MPC Treasury"]');
    await expect(panel.getByRole("button", { name: "Provision MPC Treasury Wallet" })).toBeVisible();
    await panel.getByRole("button", { name: "Provision MPC Treasury Wallet" }).click();
    await expect(panel.getByTestId("treasury-stellar-address")).toHaveText(/^G[A-Z2-7]{55}$/);
    await expect(panel.getByText("USDC trustline active")).toBeVisible();
    await expect(panel.getByTestId("treasury-usdc-balance")).toContainText("50000.0000000 USDC");
    await expect(panel.getByTestId("treasury-usdc-balance")).toContainText("500000000000 stroops");
    await expect(panel.getByText(/10000\.0000000 XLM/)).toBeVisible();

    await setStubState(request, { usdcBalanceStroops: "1234500000", xlmBalanceStroops: "50000000" });
    await panel.getByRole("button", { name: "Refresh MPC Treasury Balance" }).click();
    await expect(panel.getByTestId("treasury-usdc-balance")).toContainText("123.4500000 USDC");
    await expect(panel.getByTestId("treasury-usdc-balance")).toContainText("1234500000 stroops");
    await expect(panel.getByText(/5\.0000000 XLM/)).toBeVisible();
  });

  test("blocks escrow lock with exact shortfall when MPC treasury USDC is insufficient", async ({ page, request }) => {
    await setStubState(request, {
      usdcBalanceStroops: "1000000000",
      usdcTrustlineActive: true,
    });
    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();
    await page.getByRole("button", { name: "Load sample Q4 payroll" }).click();
    await page.getByRole("button", { name: "Resolve missing KYC for INV-IDR-003" }).click();
    await page.getByRole("button", { name: "Approve batch" }).click();
    await page.getByRole("button", { name: "Fetch Reflector FX quotes" }).click();

    await expect(page.getByText("Treasury reserve check blocked")).toBeVisible();
    await expect(page.getByText(/Exact shortfall: 35435000000 stroops/)).toBeVisible();
    const panel = page.locator('[aria-label="Fystack MPC Treasury"]');
    await expect(panel.getByTestId("treasury-usdc-balance")).toContainText("100.0000000 USDC");
    await expect(page.getByRole("button", { name: "Lock Batch Escrow" })).toBeDisabled();
  });

  test("shows inactive trustline badge and blocks escrow lock when USDC trustline is off", async ({ page, request }) => {
    await setStubState(request, {
      usdcBalanceStroops: "500000000000",
      usdcTrustlineActive: false,
    });
    await request.post("/api/treasury/provision");
    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();
    const panel = page.locator('[aria-label="Fystack MPC Treasury"]');
    await expect(panel.getByText("USDC trustline inactive")).toBeVisible();

    await page.getByRole("button", { name: "Load sample Q4 payroll" }).click();
    await page.getByRole("button", { name: "Resolve missing KYC for INV-IDR-003" }).click();
    await page.getByRole("button", { name: "Approve batch" }).click();
    await page.getByRole("button", { name: "Fetch Reflector FX quotes" }).click();

    await expect(page.getByText("Treasury reserve check blocked")).toBeVisible();
    await expect(
      panel.getByText(/USDC trustline is inactive.*Enable the Stellar Testnet USDC trustline/),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Lock Batch Escrow" })).toBeDisabled();
  });
});
