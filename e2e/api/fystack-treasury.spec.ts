import { expect, test } from "@playwright/test";
import type { APIRequestContext } from "@playwright/test";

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
  {
    id: "INV-TRY-002",
    recipientLabel: "Emre Yilmaz",
    localCurrency: "TRY",
    localAmount: 42000,
    kycVerified: true,
    taxId: "TR-998812",
    milestone: "November remote payroll",
    dueDate: "2026-12-20",
  },
  {
    id: "INV-IDR-003",
    recipientLabel: "Siti Pratama",
    localCurrency: "IDR",
    localAmount: 18500000,
    kycVerified: true,
    taxId: "VERIFIED-ON-FILE",
    milestone: "November remote payroll",
    dueDate: "2026-12-20",
  },
];

const TOTAL_STROOPS = "36435000000";

async function updateStubState(request: APIRequestContext, data: Record<string, unknown>) {
  const response = await request.put("/api/treasury/stub-state", { data });
  expect(response.status()).toBe(200);
  return response.json();
}

test.describe("Fystack MPC Treasury API, solvency & config guard", () => {
  test.beforeEach(async ({ request }) => {
    await updateStubState(request, { reset: true });
  });

  test.afterEach(async ({ request }) => {
    await request.put("/api/treasury/stub-state", { data: { reset: true } });
  });

  test("public config exposes only non-sensitive Fystack status", async ({ request }) => {
    const response = await request.get("/api/config");
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.fystackAdapterMode).toBe("stub");
    expect(body.fystack).toMatchObject({
      adapterMode: "stub",
      environment: "sandbox",
      credentialsConfigured: false,
      walletConfigured: false,
    });
    expect(body.fystack.apiKey).toBeUndefined();
    expect(body.fystack.apiSecret).toBeUndefined();
    expect(body.fystack.workspaceId).toBeUndefined();
    const serialized = JSON.stringify(body);
    expect(serialized).not.toContain("apiKey");
    expect(serialized).not.toContain("apiSecret");
  });

  test("reads 404 before provisioning, provisions deterministic MPC wallet, and refreshes exact stroops", async ({ request }) => {
    const missing = await request.get("/api/treasury");
    expect(missing.status()).toBe(404);
    expect((await missing.json()).error.code).toBe("TREASURY_WALLET_NOT_CONFIGURED");

    const provisioned = await request.post("/api/treasury/provision");
    expect(provisioned.status()).toBe(201);
    const wallet = await provisioned.json();
    expect(wallet).toMatchObject({
      adapter: "stub-fystack-mpc-treasury",
      walletId: "stub-fystack-mpc-wallet-testnet",
      xlmBalanceStroops: "100000000000",
      usdcBalanceStroops: "500000000000",
      usdcBalance: "50000.0000000",
      usdcTrustlineActive: true,
      network: "testnet",
    });
    expect(wallet.stellarAddress).toMatch(/^G[A-Z2-7]{55}$/);

    const read = await request.get("/api/treasury");
    expect(read.status()).toBe(200);
    expect((await read.json()).stellarAddress).toBe(wallet.stellarAddress);

    await updateStubState(request, {
      xlmBalanceStroops: "50000000",
      usdcBalanceStroops: "1234500000",
    });
    const refreshed = await request.post("/api/treasury/refresh");
    expect(refreshed.status()).toBe(200);
    const body = await refreshed.json();
    expect(body).toMatchObject({
      xlmBalanceStroops: "50000000",
      usdcBalanceStroops: "1234500000",
      usdcBalance: "123.4500000",
      usdcTrustlineActive: true,
    });
  });

  test("passes combined leaf-sum and MPC treasury coverage solvency check", async ({ request }) => {
    const response = await request.post("/api/fx/solvency", {
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.solvency).toMatchObject({
      balanced: true,
      leafSumStroops: TOTAL_STROOPS,
      fundingTotalStroops: TOTAL_STROOPS,
      differenceStroops: "0",
      treasurySufficient: true,
      treasuryUsdcStroops: "500000000000",
      shortfallStroops: "0",
      treasuryTrustlineActive: true,
      treasuryWalletId: "stub-fystack-mpc-wallet-testnet",
    });
    expect(body.solvency.treasuryStellarAddress).toMatch(/^G[A-Z2-7]{55}$/);
    expect(body.treasury.usdcBalance).toBe("50000.0000000");
  });

  test("blocks insufficient MPC treasury balance with exact shortfall and leaves batch unlocked", async ({ request }) => {
    await updateStubState(request, { usdcBalanceStroops: "1000000000" });

    const solvency = await request.post("/api/fx/solvency", {
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS },
    });
    expect(solvency.status()).toBe(422);
    const body = await solvency.json();
    expect(body.error.code).toBe("TREASURY_INSUFFICIENT_BALANCE");
    expect(body.error.message).toContain("35435000000 stroops");
    expect(body.error.details.join(" ")).toContain("shortfallStroops: 35435000000");
    expect(body.error.solvency).toMatchObject({
      balanced: true,
      treasurySufficient: false,
      treasuryUsdcStroops: "1000000000",
      shortfallStroops: "35435000000",
      treasuryTrustlineActive: true,
    });

    const batchId = `batch-underfunded-${Date.now()}`;
    const lock = await request.post("/api/batches/lock", {
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS, batchId },
    });
    expect(lock.status()).toBe(422);
    const lockBody = await lock.json();
    expect(lockBody.error.code).toBe("TREASURY_INSUFFICIENT_BALANCE");
    expect(lockBody.error.details.join(" ")).toContain("shortfallStroops: 35435000000");
    const detail = await request.get(`/api/batches/${batchId}`);
    expect(detail.status()).toBe(404);
  });

  test("blocks inactive USDC trustline before escrow lock", async ({ request }) => {
    await updateStubState(request, { usdcTrustlineActive: false });

    const solvency = await request.post("/api/fx/solvency", {
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS },
    });
    expect(solvency.status()).toBe(422);
    const body = await solvency.json();
    expect(body.error.code).toBe("TREASURY_TRUSTLINE_INACTIVE");
    expect(body.error.solvency).toMatchObject({
      balanced: true,
      treasurySufficient: false,
      treasuryTrustlineActive: false,
      shortfallStroops: "0",
    });

    const lock = await request.post("/api/batches/lock", {
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS },
    });
    expect(lock.status()).toBe(422);
    expect((await lock.json()).error.code).toBe("TREASURY_TRUSTLINE_INACTIVE");
  });
});
