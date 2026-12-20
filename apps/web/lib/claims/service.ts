import { formatStroops } from "../fx/math";
import { getEscrowAdapter } from "../adapters/escrow-adapter";
import { getSorobanVerifierAdapter } from "../adapters/soroban-verifier-adapter";
import { getDb } from "../db/client";
import { isUniqueViolation } from "../db/errors";
import {
  getBatchById,
  insertEscrowReleaseRow,
  insertNullifierRow,
  isNullifierSpent,
} from "../db/repositories/batches";
import { ClaimSubmitResponseSchema } from "./schema";
import type { ClaimSubmitRequest, ClaimSubmitResponse } from "./schema";

export class ClaimDomainError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = "ClaimDomainError";
    this.code = code;
    this.status = status;
  }
}

function fieldHexFromDecimal(value: string): string {
  return BigInt(value).toString(16).padStart(64, "0");
}

function mapVerifierError(code: string | undefined): { code: string; status: number } {
  switch (code) {
    case "NULLIFIER_ALREADY_USED":
      return { code: "ALREADY_CLAIMED", status: 409 };
    case "BATCH_CANCELLED":
      return { code: "BATCH_CANCELLED", status: 409 };
    case "RECIPIENT_BINDING_MISMATCH":
      return { code: "RECIPIENT_BINDING_MISMATCH", status: 400 };
    case "ROOT_NOT_COMMITTED":
      return { code: "ROOT_NOT_COMMITTED", status: 409 };
    case "BATCH_NOT_FOUND":
      return { code: "BATCH_NOT_FOUND", status: 404 };
    case "VERIFICATION_FAILED":
    case "INVALID_PROOF_FORMAT":
      return { code: "VERIFICATION_FAILED", status: 422 };
    default:
      return { code: "CLAIM_REJECTED", status: 400 };
  }
}

export async function submitClaim(
  request: ClaimSubmitRequest,
  dependencies: {
    verifier?: ReturnType<typeof getSorobanVerifierAdapter>;
    escrow?: ReturnType<typeof getEscrowAdapter>;
  } = {},
): Promise<ClaimSubmitResponse> {
  const verifier = dependencies.verifier ?? getSorobanVerifierAdapter();
  const escrow = dependencies.escrow ?? getEscrowAdapter();
  const db = await getDb();
  const batch = await getBatchById(db, request.batchId);
  if (!batch) {
    throw new ClaimDomainError("BATCH_NOT_FOUND", `Batch ${request.batchId} was not found`, 404);
  }
  if (batch.cancelledAt) {
    throw new ClaimDomainError(
      "BATCH_CANCELLED",
      "This batch was cancelled by the employer — claims against a cancelled batch are no longer accepted",
      409,
    );
  }
  const committedRootDecimal = BigInt(`0x${batch.merkleRootHex}`).toString();
  if (request.publicSignals[0] !== committedRootDecimal) {
    throw new ClaimDomainError(
      "ROOT_NOT_COMMITTED",
      "Proof merkleRoot does not match committed batch root",
      409,
    );
  }
  const nullifierHex = fieldHexFromDecimal(request.publicSignals[1]);
  if ((await isNullifierSpent(db, nullifierHex)) || (await verifier.isNullifierUsed(nullifierHex))) {
    throw new ClaimDomainError(
      "ALREADY_CLAIMED",
      "Already claimed — this nullifier has already been spent",
      409,
    );
  }
  const verification = await verifier.verifyClaim({
    batchId: request.batchId,
    proof: request.proof,
    publicSignals: request.publicSignals,
    recipientAddress: request.recipientAddress,
    merkleRootHex: batch.merkleRootHex,
  });
  if (!verification.accepted) {
    const mapped = mapVerifierError(verification.code);
    throw new ClaimDomainError(
      mapped.code,
      verification.code === "NULLIFIER_ALREADY_USED"
        ? "Already claimed — this nullifier has already been spent"
        : verification.message ?? "Claim proof was rejected",
      mapped.status,
    );
  }

  let payoutTxHash = verification.txHash ?? "";
  let payoutExplorerUrl = verification.explorerUrl ?? "";
  let releaseRecord: {
    escrowContractId: string;
    recipientAddress: string;
    amountStroops: string;
    claimRefHex: string;
    txHash: string;
    explorerUrl: string;
    batchId: string;
  } | null = null;
  if (verifier.name === "stub-soroban-rpc") {
    const release = await escrow.releaseClaim({
      escrowContractId: batch.escrowContractId,
      recipientAddress: request.recipientAddress,
      amountStroops: request.publicSignals[3],
      claimRefHex: nullifierHex,
      batchId: request.batchId,
    });
    payoutTxHash = release.txHash;
    payoutExplorerUrl = release.explorerUrl;
    releaseRecord = {
      escrowContractId: batch.escrowContractId,
      recipientAddress: request.recipientAddress,
      amountStroops: request.publicSignals[3],
      claimRefHex: nullifierHex,
      txHash: payoutTxHash,
      explorerUrl: payoutExplorerUrl,
      batchId: request.batchId,
    };
  }
  if (!payoutTxHash || !payoutExplorerUrl) {
    throw new ClaimDomainError(
      "PAYOUT_FAILED",
      "Verifier accepted proof but no payout transaction was returned",
      500,
    );
  }
  try {
    await db.transaction(async (tx) => {
      await insertNullifierRow(tx, {
        nullifierHash: nullifierHex,
        batchId: request.batchId,
      });
      if (releaseRecord) {
        await insertEscrowReleaseRow(tx, releaseRecord);
      }
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ClaimDomainError(
        "ALREADY_CLAIMED",
        "Already claimed — this nullifier has already been spent",
        409,
      );
    }
    throw error;
  }
  const amountStroops = request.publicSignals[3];
  return ClaimSubmitResponseSchema.parse({
    status: "claimed",
    batchId: request.batchId,
    merkleRoot: request.publicSignals[0],
    nullifierHash: request.publicSignals[1],
    recipientAddress: request.recipientAddress,
    recipientField: request.publicSignals[2],
    amountUsdcStroops: amountStroops,
    amountUsdc: formatStroops(BigInt(amountStroops)),
    releasedAmountStroops: amountStroops,
    payoutTxHash,
    payoutExplorerUrl,
    escrowContractId: batch.escrowContractId,
  });
}

export async function isClaimNullifierUsed(
  batchId: string,
  nullifierHex: string,
): Promise<boolean> {
  const db = await getDb();
  const batch = await getBatchById(db, batchId);
  if (!batch) {
    throw new ClaimDomainError("BATCH_NOT_FOUND", `Batch ${batchId} was not found`, 404);
  }
  if (!/^[0-9a-f]{64}$/.test(nullifierHex)) {
    throw new ClaimDomainError(
      "VALIDATION_FAILED",
      "nullifierHex must be 64 lowercase hex characters",
      400,
    );
  }
  if (await isNullifierSpent(db, nullifierHex)) return true;
  const verifier = getSorobanVerifierAdapter();
  return verifier.isNullifierUsed(nullifierHex);
}
