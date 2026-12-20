import { NextResponse } from "next/server";
import {
  BatchDetailResponseSchema,
  BatchErrorResponseSchema,
} from "@/lib/batches/schema";
import { getDb } from "@/lib/db/client";
import {
  findSpentNullifiers,
  getBatchById,
} from "@/lib/db/repositories/batches";
import {
  computeBatchLifecycleStatus,
  computeClaimProgress,
  getBatchClaimNullifiers,
} from "@/lib/dashboard/service";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ batchId: string }> },
) {
  const { batchId } = await context.params;
  const db = await getDb();
  const batch = await getBatchById(db, batchId);
  if (!batch) {
    return NextResponse.json(
      BatchErrorResponseSchema.parse({
        error: { code: "BATCH_NOT_FOUND", message: `Batch ${batchId} was not found` },
      }),
      { status: 404 },
    );
  }
  const nullifiers = getBatchClaimNullifiers(batch);
  const spent = await findSpentNullifiers(db, nullifiers);
  const progress = computeClaimProgress(batch, spent);
  const status = computeBatchLifecycleStatus(
    batch,
    progress.claimedCount,
    progress.totalClaims,
  );
  const detail = BatchDetailResponseSchema.parse({
    batchId: batch.batchId,
    createdAt: batch.createdAt,
    merkleRootHex: batch.merkleRootHex,
    totalUsdc: batch.totalUsdc,
    totalUsdcStroops: batch.totalUsdcStroops,
    escrowContractId: batch.escrowContractId,
    verifierContractId: batch.verifierContractId,
    commitTxHash: batch.commitTxHash,
    commitExplorerUrl: batch.commitExplorerUrl,
    escrowExplorerUrl: batch.escrowExplorerUrl,
    claimCount: batch.claims.length,
    totalClaims: progress.totalClaims,
    claimedCount: progress.claimedCount,
    fystack: batch.fystackFunding,
    status,
    expiresAt: batch.expiresAt ?? null,
    cancelledAt: batch.cancelledAt ?? null,
    cancelExplorerUrl: batch.cancelExplorerUrl ?? null,
    refundExplorerUrl: batch.refundExplorerUrl ?? null,
    refundStatus: batch.refundStatus ?? "none",
  });
  return NextResponse.json(detail, { status: 200 });
}
