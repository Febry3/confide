import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import type { APIRequestContext } from "@playwright/test";
import { FystackTransferStatusSchema } from "../../apps/web/lib/fystack/schema";
import { deriveFystackIdempotencyKey } from "../../apps/web/lib/fystack/idempotency";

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
const DEFAULT_TREASURY_STROOPS = 500000000000n;
const EXPECTED_AFTER_FUNDING = (DEFAULT_TREASURY_STROOPS - BigInt(TOTAL_STROOPS)).toString();
const STORE_PATH = path.resolve(__dirname, "../.data/store.json");

async function setStubState(request: APIRequestContext, data: Record<string, unknown>) {
  const response = await request.put("/api/treasury/stub-state", { data });
  expect(response.status()).toBe(200);
}

function readStoreFile(): {
  batches: Record<string, Record<string, unknown>>;
  pendingBatches: Record<string, unknown>;
  fystack: { transfers: Record<string, Record<string, unknown>> };
} {
  return JSON.parse(fs.readFileSync(STORE_PATH, "utf8")) as {
    batches: Record<string, Record<string, unknown>>;
    pendingBatches: Record<string, unknown>;
    fystack: { transfers: Record<string, Record<string, unknown>> };
  };
}

function collectFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return collectFiles(fullPath);
    return entry.isFile() && /\.(ts|tsx)$/.test(entry.name) ? [fullPath] : [];
  });
}

test.describe("Fystack MPC batch funding & approval lifecycle", () => {
  test.beforeEach(async ({ request }) => {
    await setStubState(request, { reset: true });
  });

  test.afterEach(async ({ request }) => {
    await request.put("/api/treasury/stub-state", { data: { reset: true } });
  });

  test("locks batch with idempotent aggregate Fystack funding, debits exact Stroops, and blocks duplicate debit", async ({ request }) => {
    await request.post("/api/treasury/provision");
    const batchId = `batch-fystack-${Date.now()}`;
    const expectedKey = deriveFystackIdempotencyKey(batchId);
    expect(expectedKey).toBe(deriveFystackIdempotencyKey(batchId));
    expect(expectedKey).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(deriveFystackIdempotencyKey(`${batchId}-other`)).not.toBe(expectedKey);

    const lock = await request.post("/api/batches/lock", {
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS, batchId },
    });
    expect(lock.status()).toBe(201);
    const body = await lock.json();
    expect(body.status).toBe("completed");
    expect(body.fystack).toMatchObject({
      adapter: "stub-fystack-mpc-treasury",
      walletId: "stub-fystack-mpc-wallet-testnet",
      idempotencyKey: expectedKey,
      status: "EXECUTED",
      amountStroops: TOTAL_STROOPS,
      destinationAddress: body.escrow.contractId,
      batchRef: batchId,
      failureReason: null,
    });
    expect(body.fystack.transferId).toMatch(/^fys_stub_[0-9a-f]+$/);
    expect(body.fystack.assetId).toBeTruthy();
    expect(body.fystack.txHash).toMatch(/^[0-9a-f]{64}$/);
    expect(body.fystack.explorerUrl).toBe(
      `https://stellar.expert/explorer/testnet/tx/${body.fystack.txHash}`,
    );
    expect(body.escrow).toMatchObject({ adapter: "stub-trustless-work", status: "funded" });
    expect(body.verifier).toMatchObject({ adapter: "stub-soroban-rpc" });
    expect(body.claims).toHaveLength(3);

    const treasuryAfter = await request.get("/api/treasury");
    expect(treasuryAfter.status()).toBe(200);
    const walletAfter = await treasuryAfter.json();
    expect(walletAfter.usdcBalanceStroops).toBe(EXPECTED_AFTER_FUNDING);
    expect(walletAfter.usdcBalance).toBe("46356.5000000");

    const retry = await request.post("/api/batches/lock", {
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS, batchId },
    });
    expect(retry.status()).toBe(409);
    expect((await retry.json()).error.code).toBe("BATCH_EXISTS");

    const treasuryRetry = await request.get("/api/treasury");
    expect((await treasuryRetry.json()).usdcBalanceStroops).toBe(EXPECTED_AFTER_FUNDING);
    const store = readStoreFile();
    const matchingTransfers = Object.values(store.fystack.transfers).filter(
      (transfer) => transfer.idempotencyKey === expectedKey,
    );
    expect(matchingTransfers).toHaveLength(1);

    const detail = await request.get(`/api/batches/${batchId}`);
    expect(detail.status()).toBe(200);
    const detailBody = await detail.json();
    expect(detailBody.fystack.transferId).toBe(body.fystack.transferId);
    expect(detailBody.claimCount).toBe(3);
  });

  test("keeps Fystack transfer records free of salaries, identities, leaves, and claim secrets; AI Auditor stays read-only", async ({ request }) => {
    const batchId = `batch-privacy-${Date.now()}`;
    const lock = await request.post("/api/batches/lock", {
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS, batchId },
    });
    expect(lock.status()).toBe(201);
    const body = await lock.json();
    const idempotencyKey = deriveFystackIdempotencyKey(batchId);
    const store = readStoreFile();
    const transferRecord = Object.values(store.fystack.transfers).find(
      (transfer) => transfer.idempotencyKey === idempotencyKey,
    );
    expect(transferRecord).toBeDefined();
    const storedBatch = store.batches[batchId];
    expect(storedBatch).toBeDefined();
    const storedFunding = storedBatch?.fystackFunding;
    expect(storedFunding).toBeDefined();

    const serializedFunding = JSON.stringify({
      response: body.fystack,
      transferRecord,
      storedFunding,
    });
    const sensitiveValues = [
      "Ana Rojas",
      "Emre Yilmaz",
      "Siti Pratama",
      "INV-CLP-001",
      "INV-TRY-002",
      "INV-IDR-003",
      "recipientLabel",
      "invoiceId",
      "localAmount",
      "pathElements",
      "claimToken",
      "secret",
      "merkleRoot",
      body.merkleRootHex,
      ...body.claims.map((claim: { claimLink: string }) => claim.claimLink.split("/claim/")[1] ?? ""),
    ].filter((value) => value.length > 0);
    for (const sensitive of sensitiveValues) {
      expect(serializedFunding).not.toContain(sensitive);
    }
    expect(Object.keys(transferRecord ?? {}).sort()).toEqual(
      [
        "adapter",
        "assetId",
        "batchRef",
        "createdAt",
        "destinationAddress",
        "explorerUrl",
        "failureReason",
        "idempotencyKey",
        "status",
        "txHash",
        "transferId",
        "updatedAt",
        "walletId",
        "amountStroops",
      ].sort(),
    );

    const auditSources = [
      ...collectFiles(path.resolve(__dirname, "../../apps/web/lib/audit")),
      ...collectFiles(path.resolve(__dirname, "../../apps/web/app/api/audit")),
    ];
    expect(auditSources.length).toBeGreaterThan(0);
    const forbidden = /fystack|withdrawal|requestwithdrawal|treasuryadapter|createfundingtransfer|apisecret/i;
    for (const file of auditSources) {
      expect(fs.readFileSync(file, "utf8")).not.toMatch(forbidden);
    }
  });

  test("polls pending approval through lifecycle states and commits Merkle root only after EXECUTED", async ({ request }) => {
    await setStubState(request, {
      reset: true,
      transferBehavior: "pending",
      pendingPollsBeforeExecuted: 2,
    });
    await request.post("/api/treasury/provision");
    const batchId = `batch-pending-${Date.now()}`;
    const key = deriveFystackIdempotencyKey(batchId);
    const lock = await request.post("/api/batches/lock", {
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS, batchId },
    });
    expect(lock.status()).toBe(202);
    const pending = await lock.json();
    expect(pending.status).toBe("pending");
    expect(pending.fystack).toMatchObject({
      idempotencyKey: key,
      status: "PENDING_APPROVAL",
      txHash: null,
      explorerUrl: null,
      amountStroops: TOTAL_STROOPS,
      batchRef: batchId,
    });
    expect(pending.verifier).toBeUndefined();
    expect(pending.claims).toBeUndefined();
    expect((await request.get(`/api/batches/${batchId}`)).status()).toBe(404);
    expect((await (await request.get("/api/treasury")).json()).usdcBalanceStroops).toBe(
      DEFAULT_TREASURY_STROOPS.toString(),
    );

    const firstPoll = await request.post(`/api/batches/${batchId}/funding/refresh`);
    expect(firstPoll.status()).toBe(202);
    const firstPollBody = await firstPoll.json();
    expect(firstPollBody.status).toBe("pending");
    expect(firstPollBody.fystack.status).toBe("QUEUED");
    expect(firstPollBody.fystack.transferId).toBe(pending.fystack.transferId);
    expect(firstPollBody.claims).toBeUndefined();
    expect((await request.get(`/api/batches/${batchId}`)).status()).toBe(404);

    const secondPoll = await request.post(`/api/batches/${batchId}/funding/refresh`);
    expect(secondPoll.status()).toBe(200);
    const completed = await secondPoll.json();
    expect(completed.status).toBe("completed");
    expect(completed.fystack).toMatchObject({
      transferId: pending.fystack.transferId,
      idempotencyKey: key,
      status: "EXECUTED",
      amountStroops: TOTAL_STROOPS,
    });
    expect(completed.fystack.txHash).toMatch(/^[0-9a-f]{64}$/);
    expect(completed.fystack.explorerUrl).toContain("https://stellar.expert/explorer/testnet/tx/");
    expect(completed.verifier.commitTxHash).toMatch(/^[0-9a-f]{64}$/);
    expect(completed.claims).toHaveLength(3);
    expect((await (await request.get("/api/treasury")).json()).usdcBalanceStroops).toBe(
      EXPECTED_AFTER_FUNDING,
    );
    expect((await request.get(`/api/batches/${batchId}`)).status()).toBe(200);

    const replayPoll = await request.post(`/api/batches/${batchId}/funding/refresh`);
    expect(replayPoll.status()).toBe(200);
    const replayBody = await replayPoll.json();
    expect(replayBody.fystack.transferId).toBe(completed.fystack.transferId);
    expect(replayBody.merkleRootHex).toBe(completed.merkleRootHex);
    expect((await (await request.get("/api/treasury")).json()).usdcBalanceStroops).toBe(
      EXPECTED_AFTER_FUNDING,
    );
  });

  test("aborts failed and cancelled Fystack transfers without Merkle commit, claim links, or treasury debit", async ({ request }) => {
    for (const scenario of [
      { behavior: "fail", expectedCode: "FSTACK_TRANSFER_FAILED", expectedStatus: "FAILED" },
      { behavior: "cancel", expectedCode: "FSTACK_TRANSFER_CANCELLED", expectedStatus: "CANCELLED" },
    ] as const) {
      await setStubState(request, { reset: true, transferBehavior: scenario.behavior });
      await request.post("/api/treasury/provision");
      const batchId = `batch-${scenario.behavior}-${Date.now()}`;
      const lock = await request.post("/api/batches/lock", {
        data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS, batchId },
      });
      expect(lock.status()).toBe(422);
      const body = await lock.json();
      expect(body.error.code).toBe(scenario.expectedCode);
      expect(body.error.details.join(" ")).toContain(`status: ${scenario.expectedStatus}`);
      expect(body.error.details.join(" ")).toContain("transferId: fys_stub_");
      expect(JSON.stringify(body)).not.toContain("claimLink");
      expect(JSON.stringify(body)).not.toContain("merkleRootHex");

      expect((await request.get(`/api/batches/${batchId}`)).status()).toBe(404);
      const wallet = await (await request.get("/api/treasury")).json();
      expect(wallet.usdcBalanceStroops).toBe(DEFAULT_TREASURY_STROOPS.toString());
      const store = readStoreFile();
      expect(store.batches[batchId]).toBeUndefined();
      expect(store.pendingBatches[batchId]).toBeUndefined();
      const failedTransfer = Object.values(store.fystack.transfers).find(
        (transfer) => transfer.idempotencyKey === deriveFystackIdempotencyKey(batchId),
      );
      expect(failedTransfer?.status).toBe(scenario.expectedStatus);
    }
  });

  test("models the seven Fystack transfer lifecycle statuses exhaustively", () => {
    const statuses = [
      "PENDING_APPROVAL",
      "QUEUED",
      "FUNDING_GAS",
      "PROCESSING",
      "EXECUTED",
      "FAILED",
      "CANCELLED",
    ];
    for (const status of statuses) {
      expect(FystackTransferStatusSchema.safeParse(status).success).toBe(true);
    }
    expect(FystackTransferStatusSchema.safeParse("SUCCESS").success).toBe(false);
    expect(FystackTransferStatusSchema.safeParse("REJECTED").success).toBe(false);
  });
});
