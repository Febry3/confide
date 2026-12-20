import { and, desc, eq, inArray, notInArray } from "drizzle-orm";
import type { AppDbClient, AppTransaction } from "../client";
import { getDb } from "../client";
import {
  batches,
  fystackTransfers,
  fystackWallets,
  pendingBatches,
  treasuryStubState,
} from "../schema";
import {
  FystackTransferRecordSchema,
  StubTreasuryStateSchema,
} from "../../fystack/schema";
import type {
  FystackTransferRecord,
  StubTreasuryState,
  StubStateUpdate,
} from "../../fystack/schema";
import { TreasuryDomainError } from "../../fystack/errors";

type WalletRow = typeof fystackWallets.$inferSelect;
type TransferRow = typeof fystackTransfers.$inferSelect;
const STUB_STATE_ID = "default";

export function mapTransferRow(row: TransferRow): FystackTransferRecord {
  return FystackTransferRecordSchema.parse({
    adapter: row.adapter,
    walletId: row.walletId,
    transferId: row.transferId,
    idempotencyKey: row.idempotencyKey,
    status: row.status,
    amountStroops: row.amountStroops,
    assetId: row.assetId,
    destinationAddress: row.destinationAddress,
    batchRef: row.batchId,
    txHash: row.txHash,
    explorerUrl: row.explorerUrl,
    failureReason: row.failureReason,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

export async function getStubTreasuryState(
  db: AppDbClient,
): Promise<StubTreasuryState> {
  const [row] = await db
    .select()
    .from(treasuryStubState)
    .where(eq(treasuryStubState.id, STUB_STATE_ID))
    .limit(1);
  if (!row) return StubTreasuryStateSchema.parse({});
  return StubTreasuryStateSchema.parse({
    xlmBalanceStroops: row.xlmBalanceStroops,
    usdcBalanceStroops: row.usdcBalanceStroops,
    usdcTrustlineActive: row.usdcTrustlineActive,
    transferBehavior: row.transferBehavior,
    pendingPollsBeforeExecuted: row.pendingPollsBeforeExecuted,
  });
}

export async function saveStubTreasuryState(
  db: AppDbClient,
  state: StubTreasuryState,
): Promise<StubTreasuryState> {
  const parsed = StubTreasuryStateSchema.parse(state);
  const now = new Date();
  await db
    .insert(treasuryStubState)
    .values({
      id: STUB_STATE_ID,
      ...parsed,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: treasuryStubState.id,
      set: { ...parsed, updatedAt: now },
    });
  return parsed;
}

export async function findWalletRow(
  db: AppDbClient,
  walletId?: string,
): Promise<WalletRow | null> {
  if (walletId) {
    const [row] = await db
      .select()
      .from(fystackWallets)
      .where(eq(fystackWallets.walletId, walletId))
      .limit(1);
    return row ?? null;
  }
  const [row] = await db
    .select()
    .from(fystackWallets)
    .orderBy(desc(fystackWallets.updatedAt))
    .limit(1);
  return row ?? null;
}

export async function findWalletRowByAdapter(
  db: AppDbClient,
  adapterMode: string,
): Promise<WalletRow | null> {
  const [row] = await db
    .select()
    .from(fystackWallets)
    .where(eq(fystackWallets.adapterMode, adapterMode))
    .orderBy(desc(fystackWallets.updatedAt))
    .limit(1);
  return row ?? null;
}

export async function anyWalletProvisioned(db: AppDbClient): Promise<boolean> {
  const [row] = await db
    .select({ walletId: fystackWallets.walletId })
    .from(fystackWallets)
    .limit(1);
  return Boolean(row);
}

export type WalletUpsertInput = {
  walletId: string;
  organizationId?: string | null;
  workspaceId?: string;
  stellarAddress: string;
  xlmBalanceStroops: string;
  usdcBalanceStroops: string;
  usdcTrustlineActive: boolean;
  adapterMode: string;
  stubConfig?: StubTreasuryState | null;
  provisionedAt?: Date;
  updatedAt?: Date;
};

export async function upsertWallet(
  db: AppDbClient,
  input: WalletUpsertInput,
): Promise<WalletRow> {
  const now = input.updatedAt ?? new Date();
  const values = {
    walletId: input.walletId,
    organizationId: input.organizationId ?? null,
    workspaceId: input.workspaceId ?? "",
    stellarAddress: input.stellarAddress,
    xlmBalanceStroops: input.xlmBalanceStroops,
    usdcBalanceStroops: input.usdcBalanceStroops,
    usdcTrustlineActive: input.usdcTrustlineActive,
    adapterMode: input.adapterMode,
    stubConfig: input.stubConfig ?? null,
    provisionedAt: input.provisionedAt ?? now,
    updatedAt: now,
  };
  const [row] = await db
    .insert(fystackWallets)
    .values(values)
    .onConflictDoUpdate({
      target: fystackWallets.walletId,
      set: {
        organizationId: values.organizationId,
        workspaceId: values.workspaceId,
        stellarAddress: values.stellarAddress,
        xlmBalanceStroops: values.xlmBalanceStroops,
        usdcBalanceStroops: values.usdcBalanceStroops,
        usdcTrustlineActive: values.usdcTrustlineActive,
        adapterMode: values.adapterMode,
        stubConfig: values.stubConfig,
        updatedAt: now,
      },
    })
    .returning();
  if (!row) throw new Error(`Failed to upsert Fystack wallet ${input.walletId}`);
  return row;
}

export async function syncStubWalletBalances(
  db: AppDbClient,
  state: StubTreasuryState,
  walletId?: string,
): Promise<void> {
  const now = new Date();
  if (walletId) {
    await db
      .update(fystackWallets)
      .set({
        xlmBalanceStroops: state.xlmBalanceStroops,
        usdcBalanceStroops: state.usdcBalanceStroops,
        usdcTrustlineActive: state.usdcTrustlineActive,
        stubConfig: state,
        updatedAt: now,
      })
      .where(eq(fystackWallets.walletId, walletId));
    return;
  }
  await db
    .update(fystackWallets)
    .set({
      xlmBalanceStroops: state.xlmBalanceStroops,
      usdcBalanceStroops: state.usdcBalanceStroops,
      usdcTrustlineActive: state.usdcTrustlineActive,
      stubConfig: state,
      updatedAt: now,
    })
    .where(eq(fystackWallets.adapterMode, "stub-fystack-mpc-treasury"));
}

export async function applyStubTreasuryStateUpdate(
  input: StubStateUpdate,
): Promise<{ walletProvisioned: boolean; stub: StubTreasuryState }> {
  const db = await getDb();
  return db.transaction(async (tx) => {
    if (input.reset) {
      await tx.delete(pendingBatches);
      const kept = await tx
        .select({ transferId: batches.fystackTransferId })
        .from(batches);
      const keepIds = kept
        .map((row) => row.transferId)
        .filter((value): value is string => typeof value === "string");
      if (keepIds.length === 0) {
        await tx.delete(fystackTransfers);
      } else {
        await tx
          .delete(fystackTransfers)
          .where(notInArray(fystackTransfers.transferId, keepIds));
      }
      await tx.delete(fystackWallets);
      await tx.delete(treasuryStubState);
    }
    const current = input.reset
      ? StubTreasuryStateSchema.parse({})
      : await getStubTreasuryState(tx);
    const next = StubTreasuryStateSchema.parse({
      ...current,
      ...(input.xlmBalanceStroops !== undefined
        ? { xlmBalanceStroops: input.xlmBalanceStroops }
        : {}),
      ...(input.usdcBalanceStroops !== undefined
        ? { usdcBalanceStroops: input.usdcBalanceStroops }
        : {}),
      ...(input.usdcTrustlineActive !== undefined
        ? { usdcTrustlineActive: input.usdcTrustlineActive }
        : {}),
      ...(input.transferBehavior !== undefined
        ? { transferBehavior: input.transferBehavior }
        : {}),
      ...(input.pendingPollsBeforeExecuted !== undefined
        ? { pendingPollsBeforeExecuted: input.pendingPollsBeforeExecuted }
        : {}),
    });
    await saveStubTreasuryState(tx, next);
    await syncStubWalletBalances(tx, next);
    const wallet = await findWalletRow(tx);
    return { walletProvisioned: Boolean(wallet), stub: next };
  });
}

export async function findTransferById(
  db: AppDbClient,
  transferId: string,
): Promise<FystackTransferRecord | null> {
  const [row] = await db
    .select()
    .from(fystackTransfers)
    .where(eq(fystackTransfers.transferId, transferId))
    .limit(1);
  return row ? mapTransferRow(row) : null;
}

export async function findTransferByIdempotencyKey(
  db: AppDbClient,
  idempotencyKey: string,
): Promise<FystackTransferRecord | null> {
  const [row] = await db
    .select()
    .from(fystackTransfers)
    .where(eq(fystackTransfers.idempotencyKey, idempotencyKey))
    .limit(1);
  return row ? mapTransferRow(row) : null;
}

export async function getTransferPollCount(
  db: AppDbClient,
  transferId: string,
): Promise<number> {
  const [row] = await db
    .select({ pollCount: fystackTransfers.pollCount })
    .from(fystackTransfers)
    .where(eq(fystackTransfers.transferId, transferId))
    .limit(1);
  return row?.pollCount ?? 1;
}

export async function insertTransfer(
  db: AppDbClient,
  record: FystackTransferRecord,
  options: {
    pollCount?: number;
    organizationId?: string | null;
  } = {},
): Promise<{ record: FystackTransferRecord; inserted: boolean }> {
  const [row] = await db
    .insert(fystackTransfers)
    .values({
      transferId: record.transferId,
      idempotencyKey: record.idempotencyKey,
      organizationId: options.organizationId ?? null,
      batchId: record.batchRef,
      walletId: record.walletId,
      adapter: record.adapter,
      destinationAddress: record.destinationAddress,
      amountStroops: record.amountStroops,
      assetId: record.assetId,
      status: record.status,
      txHash: record.txHash,
      explorerUrl: record.explorerUrl,
      failureReason: record.failureReason,
      pollCount: options.pollCount ?? 0,
      createdAt: new Date(record.createdAt),
      updatedAt: new Date(record.updatedAt),
    })
    .onConflictDoNothing()
    .returning();
  if (row) {
    return { record: mapTransferRow(row), inserted: true };
  }
  const existing =
    (await findTransferByIdempotencyKey(db, record.idempotencyKey)) ??
    (await findTransferById(db, record.transferId));
  if (!existing) {
    throw new Error(`Failed to insert Fystack transfer ${record.transferId}`);
  }
  return { record: existing, inserted: false };
}

export async function updateTransfer(
  db: AppDbClient,
  record: FystackTransferRecord,
  options: {
    pollCount?: number;
    organizationId?: string | null;
    expectedStatus?: string;
  } = {},
): Promise<{ record: FystackTransferRecord; updated: boolean }> {
  const conditions = [eq(fystackTransfers.transferId, record.transferId)];
  if (options.expectedStatus) {
    conditions.push(eq(fystackTransfers.status, options.expectedStatus));
  }
  const [row] = await db
    .update(fystackTransfers)
    .set({
      status: record.status,
      txHash: record.txHash,
      explorerUrl: record.explorerUrl,
      failureReason: record.failureReason,
      updatedAt: new Date(record.updatedAt),
      ...(options.pollCount !== undefined ? { pollCount: options.pollCount } : {}),
      ...(options.organizationId !== undefined
        ? { organizationId: options.organizationId }
        : {}),
    })
    .where(and(...conditions))
    .returning();
  if (!row) {
    const existing = await findTransferById(db, record.transferId);
    if (!existing) throw new Error(`Fystack transfer ${record.transferId} not found`);
    return { record: existing, updated: false };
  }
  return { record: mapTransferRow(row), updated: true };
}

export async function upsertTransferRecord(
  db: AppDbClient,
  record: FystackTransferRecord,
  options: { pollCount?: number; organizationId?: string | null } = {},
): Promise<FystackTransferRecord> {
  const existing = await findTransferById(db, record.transferId);
  if (existing) {
    const result = await updateTransfer(db, record, {
      ...(options.pollCount !== undefined ? { pollCount: options.pollCount } : {}),
      ...(options.organizationId !== undefined
        ? { organizationId: options.organizationId }
        : {}),
    });
    return result.record;
  }
  const result = await insertTransfer(db, record, options);
  if (!result.inserted && result.record.transferId !== record.transferId) {
    const updated = await updateTransfer(db, record, options);
    return updated.record;
  }
  return result.record;
}

export async function debitStubBalance(
  tx: AppTransaction,
  amountStroops: string,
  walletId?: string,
): Promise<void> {
  const state = await getStubTreasuryState(tx);
  const balance = BigInt(state.usdcBalanceStroops);
  const amount = BigInt(amountStroops);
  if (balance < amount) {
    throw new TreasuryDomainError(
      "TREASURY_INSUFFICIENT_BALANCE",
      "Fystack MPC Treasury USDC balance fell below the pending transfer amount.",
      422,
    );
  }
  const next = StubTreasuryStateSchema.parse({
    ...state,
    usdcBalanceStroops: (balance - amount).toString(),
  });
  await saveStubTreasuryState(tx, next);
  await syncStubWalletBalances(tx, next, walletId);
}

export async function findTransfersByIds(
  db: AppDbClient,
  ids: readonly string[],
): Promise<Map<string, FystackTransferRecord>> {
  if (ids.length === 0) return new Map();
  const rows = await db
    .select()
    .from(fystackTransfers)
    .where(inArray(fystackTransfers.transferId, [...ids]));
  return new Map(rows.map((row) => [row.transferId, mapTransferRow(row)]));
}
