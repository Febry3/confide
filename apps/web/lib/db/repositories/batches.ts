import crypto from "node:crypto";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { AppDbClient, AppTransaction } from "../client";
import { getDb } from "../client";
import {
  batchClaims,
  batches,
  escrowReleases,
  fystackTransfers,
  nullifiers,
  pendingBatches,
} from "../schema";
import {
  PendingBatchSchema,
  StoredBatchSchema,
  StoredClaimSchema,
} from "../../batches/schema";
import type {
  PendingBatch,
  StoredBatch,
  StoredClaim,
} from "../../batches/schema";
import type { FystackTransferRecord } from "../../fystack/schema";
import { getBatchClaimNullifiers } from "../../batches/nullifier";
import { findTransfersByIds } from "./treasury";

type BatchRow = typeof batches.$inferSelect;
type PendingBatchRow = typeof pendingBatches.$inferSelect;
type BatchClaimRow = typeof batchClaims.$inferSelect;

function mapClaimRow(row: BatchClaimRow): StoredClaim {
  return StoredClaimSchema.parse({
    invoiceId: row.invoiceId,
    recipientLabel: row.recipientLabel,
    ...(row.recipientEmail ? { recipientEmail: row.recipientEmail } : {}),
    amountUsdcStroops: row.amountUsdcStroops,
    amountUsdc: row.amountUsdc,
    claimToken: row.claimToken,
    claimLink: row.claimLink,
    reminderCount: row.reminderCount ?? 0,
    lastRemindedAt: row.lastRemindedAt ? row.lastRemindedAt.toISOString() : null,
  });
}

function mapStoredBatchRow(
  row: BatchRow,
  claims: StoredClaim[],
  transfer: FystackTransferRecord | undefined,
): StoredBatch {
  return StoredBatchSchema.parse({
    batchId: row.batchId,
    orgId: row.organizationId,
    createdAt: row.createdAt.toISOString(),
    merkleRootDecimal: row.merkleRootDecimal,
    merkleRootHex: row.merkleRootHex,
    totalUsdcStroops: row.totalUsdcStroops,
    totalUsdc: row.totalUsdc,
    escrowAdapter: row.escrowAdapter,
    escrowContractId: row.escrowContractId,
    escrowStatus: row.escrowStatus,
    escrowDeployTxHash: row.escrowDeployTxHash,
    escrowFundTxHash: row.escrowFundTxHash,
    escrowExplorerUrl: row.escrowExplorerUrl,
    sorobanAdapter: row.sorobanAdapter,
    verifierContractId: row.verifierContractId,
    commitTxHash: row.commitTxHash,
    commitExplorerUrl: row.commitExplorerUrl,
    claims,
    ...(transfer ? { fystackFunding: transfer } : {}),
    currencyBreakdown: row.currencyBreakdown ?? [],
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    cancelledAt: row.cancelledAt ? row.cancelledAt.toISOString() : null,
    cancelTxHash: row.cancelTxHash ?? null,
    cancelExplorerUrl: row.cancelExplorerUrl ?? null,
    refundTxHash: row.refundTxHash ?? null,
    refundExplorerUrl: row.refundExplorerUrl ?? null,
    refundAmountStroops: row.refundAmountStroops ?? null,
    refundStatus: (() => {
      const parsed = StoredBatchSchema.shape.refundStatus.safeParse(row.refundStatus);
      return parsed.success ? parsed.data : "none";
    })(),
    refundFailureReason: row.refundFailureReason ?? null,
  });
}

async function loadClaimsByBatchIds(
  db: AppDbClient,
  batchIds: readonly string[],
): Promise<Map<string, StoredClaim[]>> {
  const result = new Map<string, StoredClaim[]>();
  if (batchIds.length === 0) return result;
  const rows = await db
    .select()
    .from(batchClaims)
    .orderBy(asc(batchClaims.position), asc(batchClaims.id));
  const wanted = new Set(batchIds);
  for (const row of rows) {
    if (!wanted.has(row.batchId)) continue;
    const list = result.get(row.batchId) ?? [];
    list.push(mapClaimRow(row));
    result.set(row.batchId, list);
  }
  return result;
}

async function hydrateBatches(
  db: AppDbClient,
  rows: readonly BatchRow[],
): Promise<StoredBatch[]> {
  if (rows.length === 0) return [];
  const [claimsByBatch, transfersById] = await Promise.all([
    loadClaimsByBatchIds(db, rows.map((row) => row.batchId)),
    findTransfersByIds(
      db,
      rows
        .map((row) => row.fystackTransferId)
        .filter((value): value is string => typeof value === "string"),
    ),
  ]);
  return rows.map((row) =>
    mapStoredBatchRow(
      row,
      claimsByBatch.get(row.batchId) ?? [],
      row.fystackTransferId ? transfersById.get(row.fystackTransferId) : undefined,
    ),
  );
}

async function hydratePendingBatches(
  db: AppDbClient,
  rows: readonly PendingBatchRow[],
): Promise<PendingBatch[]> {
  if (rows.length === 0) return [];
  const transfersById = await findTransfersByIds(
    db,
    rows.map((row) => row.fystackTransferId),
  );
  const result: PendingBatch[] = [];
  for (const row of rows) {
    const transfer = transfersById.get(row.fystackTransferId);
    if (!transfer) {
      throw new Error(
        `Pending batch ${row.batchId} references missing Fystack transfer ${row.fystackTransferId}`,
      );
    }
    result.push(
      PendingBatchSchema.parse({
        batchId: row.batchId,
        orgId: row.organizationId,
        createdAt: row.createdAt.toISOString(),
        merkleRootDecimal: row.merkleRootDecimal,
        merkleRootHex: row.merkleRootHex,
        totalUsdcStroops: row.totalUsdcStroops,
        totalUsdc: row.totalUsdc,
        leaves: row.leaves,
        quotes: row.quotes,
        escrow: row.escrow,
        fystackFunding: transfer,
        currencyBreakdown: row.currencyBreakdown ?? [],
        expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
      }),
    );
  }
  return result;
}

export async function getBatchById(
  db: AppDbClient,
  batchId: string,
): Promise<StoredBatch | null> {
  const [row] = await db
    .select()
    .from(batches)
    .where(eq(batches.batchId, batchId))
    .limit(1);
  if (!row) return null;
  const [hydrated] = await hydrateBatches(db, [row]);
  return hydrated ?? null;
}

export async function getBatchesByOrg(
  db: AppDbClient,
  orgId: string,
): Promise<StoredBatch[]> {
  const rows = await db
    .select()
    .from(batches)
    .where(eq(batches.organizationId, orgId))
    .orderBy(desc(batches.createdAt));
  return hydrateBatches(db, rows);
}

export async function getPendingBatchById(
  db: AppDbClient,
  batchId: string,
): Promise<PendingBatch | null> {
  const [row] = await db
    .select()
    .from(pendingBatches)
    .where(eq(pendingBatches.batchId, batchId))
    .limit(1);
  if (!row) return null;
  const [hydrated] = await hydratePendingBatches(db, [row]);
  return hydrated ?? null;
}

export async function getPendingBatchesByOrg(
  db: AppDbClient,
  orgId: string,
): Promise<PendingBatch[]> {
  const rows = await db
    .select()
    .from(pendingBatches)
    .where(eq(pendingBatches.organizationId, orgId))
    .orderBy(desc(pendingBatches.createdAt));
  return hydratePendingBatches(db, rows);
}

export async function insertPendingBatchRow(
  db: AppDbClient,
  pending: PendingBatch,
): Promise<void> {
  await db.insert(pendingBatches).values({
    batchId: pending.batchId,
    organizationId: pending.orgId ?? "org_acme_global",
    merkleRootDecimal: pending.merkleRootDecimal,
    merkleRootHex: pending.merkleRootHex,
    totalUsdcStroops: pending.totalUsdcStroops,
    totalUsdc: pending.totalUsdc,
    leaves: pending.leaves,
    quotes: pending.quotes,
    escrow: pending.escrow,
    fystackTransferId: pending.fystackFunding.transferId,
    currencyBreakdown: pending.currencyBreakdown ?? [],
    expiresAt: pending.expiresAt ? new Date(pending.expiresAt) : null,
    createdAt: new Date(pending.createdAt),
  });
}

export async function deletePendingBatchRow(
  db: AppDbClient,
  batchId: string,
): Promise<void> {
  await db.delete(pendingBatches).where(eq(pendingBatches.batchId, batchId));
}

export async function finalizePendingBatchToCommitted(
  pending: PendingBatch,
  storedBatch: StoredBatch,
): Promise<{ committed: boolean; existing: StoredBatch | null }> {
  const db = await getDb();
  const result = await db.transaction(async (tx) => {
    const [existingRow] = await tx
      .select()
      .from(batches)
      .where(eq(batches.batchId, pending.batchId))
      .limit(1);
    if (existingRow) {
      await tx.delete(pendingBatches).where(eq(pendingBatches.batchId, pending.batchId));
      return { committed: false, batchId: pending.batchId };
    }
    const [inserted] = await tx
      .insert(batches)
      .values({
        batchId: storedBatch.batchId,
        organizationId: storedBatch.orgId ?? pending.orgId ?? "org_acme_global",
        merkleRootDecimal: storedBatch.merkleRootDecimal,
        merkleRootHex: storedBatch.merkleRootHex,
        totalUsdcStroops: storedBatch.totalUsdcStroops,
        totalUsdc: storedBatch.totalUsdc,
        escrowAdapter: storedBatch.escrowAdapter,
        escrowContractId: storedBatch.escrowContractId,
        escrowStatus: storedBatch.escrowStatus,
        escrowDeployTxHash: storedBatch.escrowDeployTxHash,
        escrowFundTxHash: storedBatch.escrowFundTxHash,
        escrowExplorerUrl: storedBatch.escrowExplorerUrl,
        sorobanAdapter: storedBatch.sorobanAdapter,
        verifierContractId: storedBatch.verifierContractId,
        commitTxHash: storedBatch.commitTxHash,
        commitExplorerUrl: storedBatch.commitExplorerUrl,
        fystackTransferId: storedBatch.fystackFunding?.transferId ?? null,
        currencyBreakdown: storedBatch.currencyBreakdown ?? [],
        expiresAt: storedBatch.expiresAt ? new Date(storedBatch.expiresAt) : null,
        createdAt: new Date(storedBatch.createdAt),
      })
      .onConflictDoNothing()
      .returning();
    if (!inserted) {
      await tx.delete(pendingBatches).where(eq(pendingBatches.batchId, pending.batchId));
      return { committed: false, batchId: pending.batchId };
    }
    if (storedBatch.claims.length > 0) {
      await tx
        .insert(batchClaims)
        .values(
          storedBatch.claims.map((claim, index) => ({
            id: `${storedBatch.batchId}:${claim.invoiceId}`,
            batchId: storedBatch.batchId,
            invoiceId: claim.invoiceId,
            recipientLabel: claim.recipientLabel,
            recipientEmail: claim.recipientEmail ?? null,
            amountUsdcStroops: claim.amountUsdcStroops,
            amountUsdc: claim.amountUsdc,
            claimToken: claim.claimToken,
            claimLink: claim.claimLink,
            position: index,
          })),
        )
        .onConflictDoNothing();
    }
    const orgId = storedBatch.orgId ?? pending.orgId ?? "org_acme_global";
    if (storedBatch.fystackFunding) {
      await tx
        .update(fystackTransfers)
        .set({ organizationId: orgId })
        .where(eq(fystackTransfers.transferId, storedBatch.fystackFunding.transferId));
    }
    await tx.delete(pendingBatches).where(eq(pendingBatches.batchId, pending.batchId));
    return { committed: true, batchId: storedBatch.batchId };
  });
  if (result.committed) return { committed: true, existing: null };
  return { committed: false, existing: await getBatchById(db, result.batchId) };
}

export async function findSpentNullifiers(
  db: AppDbClient,
  hashes: readonly string[],
): Promise<Set<string>> {
  if (hashes.length === 0) return new Set();
  const unique = [...new Set(hashes)];
  const rows = await db
    .select({ nullifierHash: nullifiers.nullifierHash })
    .from(nullifiers)
    .where(inArray(nullifiers.nullifierHash, unique));
  return new Set(rows.map((row) => row.nullifierHash));
}

export async function findSpentNullifierTimestamps(
  db: AppDbClient,
  hashes: readonly string[],
): Promise<Map<string, string>> {
  if (hashes.length === 0) return new Map();
  const unique = [...new Set(hashes)];
  const rows = await db
    .select({
      nullifierHash: nullifiers.nullifierHash,
      spentAt: nullifiers.spentAt,
    })
    .from(nullifiers)
    .where(inArray(nullifiers.nullifierHash, unique));
  return new Map(rows.map((row) => [row.nullifierHash, row.spentAt.toISOString()]));
}

export async function isNullifierSpent(
  db: AppDbClient,
  nullifierHash: string,
): Promise<boolean> {
  const [row] = await db
    .select({ nullifierHash: nullifiers.nullifierHash })
    .from(nullifiers)
    .where(eq(nullifiers.nullifierHash, nullifierHash))
    .limit(1);
  return Boolean(row);
}

export async function insertNullifierRow(
  tx: AppTransaction,
  input: { nullifierHash: string; batchId: string },
): Promise<void> {
  await tx.insert(nullifiers).values({
    nullifierHash: input.nullifierHash,
    batchId: input.batchId,
    spentAt: new Date(),
  });
}

export async function insertEscrowReleaseRow(
  tx: AppTransaction,
  input: {
    escrowContractId: string;
    recipientAddress: string;
    amountStroops: string;
    claimRefHex: string;
    txHash: string;
    explorerUrl: string;
    batchId?: string;
  },
): Promise<void> {
  await tx.insert(escrowReleases).values({
    id: `rel_${crypto.randomBytes(8).toString("hex")}`,
    escrowContractId: input.escrowContractId,
    recipientAddress: input.recipientAddress,
    amountStroops: input.amountStroops,
    claimRefHex: input.claimRefHex,
    txHash: input.txHash,
    explorerUrl: input.explorerUrl,
    createdAt: new Date(),
  });
}

export async function batchExists(
  db: AppDbClient,
  batchId: string,
): Promise<boolean> {
  const batch = await getBatchById(db, batchId);
  if (batch) return true;
  const pending = await getPendingBatchById(db, batchId);
  return Boolean(pending);
}

export async function getBatchClaimNullifierHashes(
  db: AppDbClient,
  batch: StoredBatch,
): Promise<string[]> {
  const hashes = getBatchClaimNullifiers(batch);
  const spent = await findSpentNullifiers(db, hashes);
  return hashes.filter((hash) => spent.has(hash));
}

export async function updateBatchExpiry(
  db: AppDbClient,
  orgId: string,
  batchId: string,
  expiresAt: string | null,
): Promise<boolean> {
  const [row] = await db
    .update(batches)
    .set({ expiresAt: expiresAt ? new Date(expiresAt) : null })
    .where(and(eq(batches.organizationId, orgId), eq(batches.batchId, batchId)))
    .returning({ batchId: batches.batchId });
  return Boolean(row);
}

export async function updateBatchCancellation(
  db: AppDbClient,
  orgId: string,
  batchId: string,
  patch: Partial<{
    cancelledAt: string | null;
    cancelTxHash: string | null;
    cancelExplorerUrl: string | null;
    refundTxHash: string | null;
    refundExplorerUrl: string | null;
    refundAmountStroops: string | null;
    refundStatus: "none" | "pending" | "refunded" | "failed";
    refundFailureReason: string | null;
  }>,
): Promise<boolean> {
  const values: Partial<typeof batches.$inferInsert> = {};
  if (patch.cancelledAt !== undefined) {
    values.cancelledAt = patch.cancelledAt ? new Date(patch.cancelledAt) : null;
  }
  if (patch.cancelTxHash !== undefined) values.cancelTxHash = patch.cancelTxHash;
  if (patch.cancelExplorerUrl !== undefined) values.cancelExplorerUrl = patch.cancelExplorerUrl;
  if (patch.refundTxHash !== undefined) values.refundTxHash = patch.refundTxHash;
  if (patch.refundExplorerUrl !== undefined) values.refundExplorerUrl = patch.refundExplorerUrl;
  if (patch.refundAmountStroops !== undefined) {
    values.refundAmountStroops = patch.refundAmountStroops;
  }
  if (patch.refundStatus !== undefined) values.refundStatus = patch.refundStatus;
  if (patch.refundFailureReason !== undefined) {
    values.refundFailureReason = patch.refundFailureReason;
  }
  const [row] = await db
    .update(batches)
    .set(values)
    .where(and(eq(batches.organizationId, orgId), eq(batches.batchId, batchId)))
    .returning({ batchId: batches.batchId });
  return Boolean(row);
}

export async function updateBatchClaimRecipientEmail(
  db: AppDbClient,
  batchId: string,
  invoiceId: string,
  email: string,
): Promise<boolean> {
  const [row] = await db
    .update(batchClaims)
    .set({ recipientEmail: email })
    .where(
      and(eq(batchClaims.batchId, batchId), eq(batchClaims.invoiceId, invoiceId)),
    )
    .returning({ id: batchClaims.id });
  return Boolean(row);
}

export async function updateBatchClaimReminderState(
  db: AppDbClient,
  batchId: string,
  invoiceId: string,
  input: { reminderCount: number; lastRemindedAt: string },
): Promise<boolean> {
  const [row] = await db
    .update(batchClaims)
    .set({
      reminderCount: input.reminderCount,
      lastRemindedAt: new Date(input.lastRemindedAt),
    })
    .where(
      and(eq(batchClaims.batchId, batchId), eq(batchClaims.invoiceId, invoiceId)),
    )
    .returning({ id: batchClaims.id });
  return Boolean(row);
}
