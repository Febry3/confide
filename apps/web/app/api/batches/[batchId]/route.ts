import { NextResponse } from "next/server";
import {
  BatchDetailResponseSchema,
  BatchErrorResponseSchema,
} from "@/lib/batches/schema";
import { readStore } from "@/lib/store";
import { computeClaimProgress } from "@/lib/dashboard/service";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ batchId: string }> },
) {
  const { batchId } = await context.params;
  const store = readStore();
  const batch = store.batches[batchId];
  if (!batch) {
    return NextResponse.json(
      BatchErrorResponseSchema.parse({
        error: { code: "BATCH_NOT_FOUND", message: `Batch ${batchId} was not found` },
      }),
      { status: 404 },
    );
  }
  const progress = computeClaimProgress(batch, store);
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
  });
  return NextResponse.json(detail, { status: 200 });
}
