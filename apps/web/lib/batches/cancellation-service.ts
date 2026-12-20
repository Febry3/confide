import { z } from "zod";
import { getConfig } from "../config";
import { getDb } from "../db/client";
import type { SessionContext } from "../auth/service";
import { recordAuditEvent } from "../auth/service";
import { isApproverRole, isMakerRole } from "../auth/roles";
import {
  findSpentNullifiers,
  getBatchById,
  updateBatchCancellation,
  updateBatchExpiry,
} from "../db/repositories/batches";
import { batchOrgId } from "./schema";
import { getBatchClaimNullifiers } from "./nullifier";
import { getSorobanVerifierAdapter } from "../adapters/soroban-verifier-adapter";
import type { SorobanVerifierAdapter } from "../adapters/soroban-verifier-adapter";
import { getEscrowAdapter } from "../adapters/escrow-adapter";
import type { EscrowAdapter } from "../adapters/escrow-adapter";
import { getManagedBatchDetail } from "../dashboard/service";
import type { ManagedBatchDetail } from "../dashboard/schema";

export const BatchExpiryRequestSchema = z
  .object({
    expiresAt: z.string().datetime().nullable(),
  })
  .strict();

export class CancellationDomainError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: string[];

  constructor(code: string, message: string, status = 400, details: string[] = []) {
    super(message);
    this.name = "CancellationDomainError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export async function setBatchExpiry(
  context: SessionContext,
  batchId: string,
  rawInput: unknown,
): Promise<ManagedBatchDetail> {
  if (!isMakerRole(context.role) && !isApproverRole(context.role)) {
    throw new CancellationDomainError(
      "ROLE_FORBIDDEN",
      "Finance Admin (maker) or MPC Approver (checker) role is required to set batch expiry",
      403,
    );
  }
  const parsed = BatchExpiryRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new CancellationDomainError(
      "VALIDATION_FAILED",
      "expiresAt must be an ISO timestamp or null",
      400,
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  const db = await getDb();
  const orgId = context.activeOrg.id;
  const batch = await getBatchById(db, batchId);
  if (!batch || batchOrgId(batch) !== orgId) {
    throw new CancellationDomainError(
      "BATCH_NOT_FOUND",
      `Committed batch ${batchId} was not found for this organization`,
      404,
    );
  }
  if (batch.cancelledAt) {
    throw new CancellationDomainError(
      "BATCH_CANCELLED",
      "A cancelled batch cannot change its expiry",
      409,
    );
  }
  const normalized = parsed.data.expiresAt
    ? new Date(parsed.data.expiresAt).toISOString()
    : null;
  const updated = await updateBatchExpiry(db, orgId, batchId, normalized);
  if (!updated) {
    throw new CancellationDomainError(
      "BATCH_NOT_FOUND",
      `Committed batch ${batchId} was not found for this organization`,
      404,
    );
  }
  await recordAuditEvent({
    orgId,
    actorEmail: context.user.email,
    actorName: context.user.name,
    type: "BATCH_EXPIRY_SET",
    summary: normalized
      ? `Set expiry for batch ${batchId} to ${normalized}`
      : `Cleared expiry for batch ${batchId}`,
    metadata: { batchId, expiresAt: normalized ?? "" },
  });
  return getManagedBatchDetail(orgId, batchId);
}

export function computeUnclaimedStroops(
  batch: NonNullable<Awaited<ReturnType<typeof getBatchById>>>,
  spentNullifiers: ReadonlySet<string>,
): { unclaimedStroops: bigint; unclaimedClaimCount: number } {
  const nullifiers = getBatchClaimNullifiers(batch);
  let unclaimed = 0n;
  let count = 0;
  batch.claims.forEach((claim, index) => {
    const nullifier = nullifiers[index];
    const claimed = Boolean(nullifier && spentNullifiers.has(nullifier));
    if (!claimed) {
      unclaimed += BigInt(claim.amountUsdcStroops);
      count += 1;
    }
  });
  return { unclaimedStroops: unclaimed, unclaimedClaimCount: count };
}

export async function cancelExpiredBatch(
  context: SessionContext,
  batchId: string,
  dependencies: {
    verifier?: SorobanVerifierAdapter;
    escrow?: EscrowAdapter;
    now?: Date;
  } = {},
): Promise<ManagedBatchDetail> {
  if (!isApproverRole(context.role)) {
    throw new CancellationDomainError(
      "ROLE_FORBIDDEN",
      "MPC Approver (checker) role is required to cancel an expired batch",
      403,
    );
  }
  const db = await getDb();
  const orgId = context.activeOrg.id;
  const batch = await getBatchById(db, batchId);
  if (!batch || batchOrgId(batch) !== orgId) {
    throw new CancellationDomainError(
      "BATCH_NOT_FOUND",
      `Committed batch ${batchId} was not found for this organization`,
      404,
    );
  }
  if (batch.cancelledAt && batch.refundStatus === "refunded") {
    return getManagedBatchDetail(orgId, batchId);
  }
  const now = dependencies.now ?? new Date();
  const config = getConfig();
  const employerAddress = config.stellar.deployerPublicKey || "GEMPLOYERSTUB";
  const verifier = dependencies.verifier ?? getSorobanVerifierAdapter();
  const escrow = dependencies.escrow ?? getEscrowAdapter();

  let refundAmountStroops: string;
  if (!batch.cancelledAt) {
    if (!batch.expiresAt) {
      throw new CancellationDomainError(
        "BATCH_NO_EXPIRY",
        "Set an expiry for this batch before requesting cancellation",
        409,
      );
    }
    if (Date.parse(batch.expiresAt) > now.getTime()) {
      throw new CancellationDomainError(
        "BATCH_NOT_EXPIRED",
        `Batch ${batchId} has not expired yet (expires ${batch.expiresAt})`,
        409,
      );
    }
    const nullifiers = getBatchClaimNullifiers(batch);
    const spent = await findSpentNullifiers(db, nullifiers);
    const { unclaimedStroops, unclaimedClaimCount } = computeUnclaimedStroops(batch, spent);
    if (unclaimedStroops <= 0n || unclaimedClaimCount === 0) {
      throw new CancellationDomainError(
        "NO_UNCLAIMED_LEAVES",
        `Batch ${batchId} has no unclaimed leaves to refund`,
        409,
      );
    }
    const cancellation = await verifier.cancelBatch({
      batchId,
      employerAddress,
    });
    if (!cancellation.accepted) {
      throw new CancellationDomainError(
        "CANCEL_REJECTED",
        `Verifier contract rejected cancellation: ${cancellation.message ?? cancellation.code ?? "unknown error"}`,
        422,
        [
          ...(cancellation.code ? [`contractCode: ${cancellation.code}`] : []),
          ...(cancellation.message ? [`contractMessage: ${cancellation.message}`] : []),
        ],
      );
    }
    const cancelledAt = now.toISOString();
    refundAmountStroops = unclaimedStroops.toString();
    await updateBatchCancellation(db, orgId, batchId, {
      cancelledAt,
      cancelTxHash: cancellation.txHash ?? null,
      cancelExplorerUrl: cancellation.explorerUrl ?? null,
      refundAmountStroops,
      refundStatus: "pending",
      refundFailureReason: null,
    });
    await recordAuditEvent({
      orgId,
      actorEmail: context.user.email,
      actorName: context.user.name,
      type: "BATCH_CANCELLED",
      summary: `Cancelled expired batch ${batchId} on-chain; unclaimed escrow ${refundAmountStroops} stroops`,
      metadata: {
        batchId,
        cancelTxHash: cancellation.txHash ?? "",
        cancelExplorerUrl: cancellation.explorerUrl ?? "",
        refundAmountStroops,
        unclaimedClaimCount: unclaimedClaimCount.toString(),
        verifierContractId: verifier.contractId,
      },
    });
  } else {
    refundAmountStroops = batch.refundAmountStroops ?? "0";
  }

  try {
    const refund = await escrow.refundEscrow({
      escrowContractId: batch.escrowContractId,
      batchId,
      amountStroops: refundAmountStroops,
      employerAddress,
    });
    await updateBatchCancellation(db, orgId, batchId, {
      refundTxHash: refund.txHash,
      refundExplorerUrl: refund.explorerUrl,
      refundStatus: "refunded",
      refundFailureReason: null,
    });
    await recordAuditEvent({
      orgId,
      actorEmail: context.user.email,
      actorName: context.user.name,
      type: "BATCH_REFUNDED",
      summary: `Refunded unclaimed escrow ${refundAmountStroops} stroops for cancelled batch ${batchId}`,
      metadata: {
        batchId,
        refundTxHash: refund.txHash,
        refundExplorerUrl: refund.explorerUrl,
        refundAmountStroops,
        escrowContractId: batch.escrowContractId,
      },
    });
    return getManagedBatchDetail(orgId, batchId);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Escrow refund failed";
    await updateBatchCancellation(db, orgId, batchId, {
      refundStatus: "failed",
      refundFailureReason: message,
      refundAmountStroops,
    });
    await recordAuditEvent({
      orgId,
      actorEmail: context.user.email,
      actorName: context.user.name,
      type: "BATCH_REFUND_FAILED",
      summary: `Escrow refund failed for cancelled batch ${batchId}; on-chain cancellation persists and can be retried`,
      metadata: {
        batchId,
        refundAmountStroops,
        failureReason: message,
        retryable: "true",
      },
    });
    throw new CancellationDomainError(
      "ESCROW_REFUND_FAILED",
      `Batch ${batchId} was cancelled on-chain, but the escrow refund failed: ${message}. Retry the cancel action to request the refund again.`,
      502,
      [`refundAmountStroops: ${refundAmountStroops}`, "retryable: true"],
    );
  }
}
