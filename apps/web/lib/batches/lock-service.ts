import crypto from "node:crypto";
import {
  buildPayoutMerkleTree,
  createClaimCredential,
  encodeClaimCredential,
  fieldToBytes32,
  batchIdToField,
  randomFieldElement,
  bytesToHexString,
} from "@payroll/zk-compliance";
import { getConfig } from "../config";
import { validateAuditItems, countAnomalies } from "../audit/validator";
import { numberToDecimalString } from "../fx/math";
import { getReflectorAdapter } from "../fx/reflector-adapter";
import { quoteBatch, enforceSolvency, FxDomainError } from "../fx/service";
import { getEscrowAdapter } from "../adapters/escrow-adapter";
import { getSorobanVerifierAdapter } from "../adapters/soroban-verifier-adapter";
import { getFystackTreasuryAdapter } from "../adapters/fystack-treasury-adapter";
import { TreasuryDomainError } from "../fystack/errors";
import { deriveFystackIdempotencyKey } from "../fystack/idempotency";
import { evaluateTreasuryCoverage } from "../fystack/solvency";
import { ensureTreasuryWallet } from "../fystack/service";
import { isFailedTransferStatus, isTerminalTransferStatus } from "../fystack/schema";
import type { FystackTransferRecord } from "../fystack/schema";
import { getDb } from "../db/client";
import {
  deletePendingBatchRow,
  finalizePendingBatchToCommitted,
  getBatchById,
  getPendingBatchById,
  insertPendingBatchRow,
} from "../db/repositories/batches";
import { PRIMARY_DEMO_ORG_ID } from "../auth/constants";
import {
  BatchLockPendingResponseSchema,
  BatchLockResponseSchema,
  PendingBatchSchema,
  batchOrgId,
} from "./schema";
import type {
  BatchLockPendingResponse,
  BatchLockRequest,
  BatchLockResponse,
  BatchLockResult,
  PendingBatch,
  StoredBatch,
  StoredClaim,
} from "./schema";

export class BatchDomainError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: string[];

  constructor(code: string, message: string, status = 400, details: string[] = []) {
    super(message);
    this.name = "BatchDomainError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

function throwFundingFailed(transfer: FystackTransferRecord): never {
  const code = transfer.status === "CANCELLED" ? "FSTACK_TRANSFER_CANCELLED" : "FSTACK_TRANSFER_FAILED";
  const details = [
    `transferId: ${transfer.transferId}`,
    `status: ${transfer.status}`,
    `idempotencyKey: ${transfer.idempotencyKey}`,
  ];
  if (transfer.failureReason) details.push(`reason: ${transfer.failureReason}`);
  throw new BatchDomainError(
    code,
    `Fystack MPC funding transfer ${transfer.transferId} ended with status ${transfer.status}${
      transfer.failureReason ? `: ${transfer.failureReason}` : ""
    }`,
    422,
    details,
  );
}

async function fundDeferredEscrowIfNeeded(
  escrow: {
    adapter: string;
    contractId: string;
    status: "funded";
    deployTxHash: string;
    fundTxHash: string;
    explorerUrl: string;
  },
  batchId: string,
  totalUsdcStroops: string,
  escrowAdapter: ReturnType<typeof getEscrowAdapter>,
): Promise<typeof escrow> {
  const deferredAdapters = new Set([
    "trustless-work-core-v2-testnet",
    "soroban-payout-escrow-testnet",
  ]);
  if (!deferredAdapters.has(escrow.adapter) || !escrowAdapter.fundEscrow) {
    return escrow;
  }
  const config = getConfig();
  const funded = await escrowAdapter.fundEscrow({
    escrowContractId: escrow.contractId,
    amountStroops: totalUsdcStroops,
    employerAddress: config.stellar.deployerPublicKey,
    batchId,
  });
  return {
    ...escrow,
    fundTxHash: funded.txHash,
    explorerUrl: funded.explorerUrl,
  };
}

function pendingToResponse(pending: PendingBatch): BatchLockPendingResponse {
  return BatchLockPendingResponseSchema.parse({
    status: "pending",
    batchId: pending.batchId,
    createdAt: pending.createdAt,
    totalUsdcStroops: pending.totalUsdcStroops,
    totalUsdc: pending.totalUsdc,
    escrow: pending.escrow,
    fystack: pending.fystackFunding,
  });
}

async function finalizePendingBatch(
  pending: PendingBatch,
  dependencies: {
    sorobanAdapter?: ReturnType<typeof getSorobanVerifierAdapter>;
  } = {},
): Promise<BatchLockResponse> {
  const config = getConfig();
  const sorobanAdapter = dependencies.sorobanAdapter ?? getSorobanVerifierAdapter();
  const batchIdField = batchIdToField(pending.batchId);
  const leaves = pending.leaves.map((leaf) => ({
    secret: BigInt(leaf.secret),
    amountUsdcStroops: BigInt(leaf.amountUsdcStroops),
    kycVerified: true,
    batchId: batchIdField,
  }));
  const tree = buildPayoutMerkleTree(leaves, config.zk.circuitDepth);
  const recomputedRootHex = bytesToHexString(fieldToBytes32(tree.root));
  if (recomputedRootHex !== pending.merkleRootHex) {
    throw new BatchDomainError(
      "MERKLE_ROOT_MISMATCH",
      "Pending batch Merkle root could not be reproduced from stored leaves",
      500,
    );
  }

  const commit = await sorobanAdapter.commitRoot({
    batchId: pending.batchId,
    merkleRootHex: pending.merkleRootHex,
    employerAddress: config.stellar.deployerPublicKey || "GEMPLOYERSTUB",
    // The verifier invokes the narrow escrow release hook interface; the configured
    // Testnet hook is distinct from the Trustless Work V2 escrow contract address.
    escrowContractId: config.stellar.escrowContractId || pending.escrow.contractId,
    totalAmountStroops: pending.totalUsdcStroops,
  });

  const claimLinks: StoredClaim[] = pending.quotes.map((quote, index) => {
    const leaf = pending.leaves[index];
    if (!leaf) throw new Error("Missing leaf while creating claim link");
    const path = tree.getProof(index);
    const credential = createClaimCredential({
      batchId: pending.batchId,
      invoiceId: quote.id,
      recipientLabel: quote.recipientLabel,
      amountUsdcStroops: quote.amountUsdcStroops,
      secret: leaf.secret,
      merkleRoot: tree.root,
      pathElements: path.pathElements,
      pathIndices: path.pathIndices,
    });
    const token = encodeClaimCredential(credential);
    const claimLink = `${config.app.baseUrl.replace(/\/$/, "")}/claim/${encodeURIComponent(token)}`;
    return {
      invoiceId: quote.id,
      recipientLabel: quote.recipientLabel,
      ...(quote.recipientEmail ? { recipientEmail: quote.recipientEmail } : {}),
      amountUsdcStroops: quote.amountUsdcStroops,
      amountUsdc: quote.amountUsdc,
      claimToken: token,
      claimLink,
      reminderCount: 0,
      lastRemindedAt: null,
    };
  });

  const storedBatch: StoredBatch = {
    batchId: pending.batchId,
    orgId: batchOrgId(pending),
    createdAt: pending.createdAt,
    merkleRootDecimal: pending.merkleRootDecimal,
    merkleRootHex: pending.merkleRootHex,
    totalUsdcStroops: pending.totalUsdcStroops,
    totalUsdc: pending.totalUsdc,
    escrowAdapter: pending.escrow.adapter,
    escrowContractId: pending.escrow.contractId,
    escrowStatus: "funded",
    escrowDeployTxHash: pending.escrow.deployTxHash,
    escrowFundTxHash: pending.escrow.fundTxHash,
    escrowExplorerUrl: pending.escrow.explorerUrl,
    sorobanAdapter: sorobanAdapter.name,
    verifierContractId: commit.contractId,
    commitTxHash: commit.txHash,
    commitExplorerUrl: commit.explorerUrl,
    claims: claimLinks,
    fystackFunding: pending.fystackFunding,
    currencyBreakdown: pending.currencyBreakdown ?? [],
    expiresAt: pending.expiresAt ?? null,
    cancelledAt: null,
    cancelTxHash: null,
    cancelExplorerUrl: null,
    refundTxHash: null,
    refundExplorerUrl: null,
    refundAmountStroops: null,
    refundStatus: "none",
    refundFailureReason: null,
  };
  const finalized = await finalizePendingBatchToCommitted(pending, storedBatch);
  if (!finalized.committed && finalized.existing) {
    return batchLockResponseFromStored(finalized.existing);
  }

  return BatchLockResponseSchema.parse({
    status: "completed",
    batchId: pending.batchId,
    merkleRootHex: pending.merkleRootHex,
    totalUsdcStroops: pending.totalUsdcStroops,
    totalUsdc: pending.totalUsdc,
    createdAt: pending.createdAt,
    escrow: pending.escrow,
    verifier: {
      adapter: sorobanAdapter.name,
      contractId: commit.contractId,
      commitTxHash: commit.txHash,
      explorerUrl: commit.explorerUrl,
      committedData: {
        batchId: pending.batchId,
        merkleRootHex: pending.merkleRootHex,
        escrowContractId: pending.escrow.contractId,
        verifierContractId: commit.contractId,
        totalAmountStroops: pending.totalUsdcStroops,
      },
    },
    claims: claimLinks.map((claim) => ({
      invoiceId: claim.invoiceId,
      recipientLabel: claim.recipientLabel,
      amountUsdcStroops: claim.amountUsdcStroops,
      amountUsdc: claim.amountUsdc,
      claimLink: claim.claimLink,
    })),
    fystack: pending.fystackFunding,
  });
}

function batchLockResponseFromStored(batch: StoredBatch): BatchLockResponse {
  if (!batch.fystackFunding) {
    throw new BatchDomainError(
      "FSTACK_FUNDING_NOT_FOUND",
      `Batch ${batch.batchId} has no Fystack MPC funding record`,
      404,
    );
  }
  return BatchLockResponseSchema.parse({
    status: "completed",
    batchId: batch.batchId,
    merkleRootHex: batch.merkleRootHex,
    totalUsdcStroops: batch.totalUsdcStroops,
    totalUsdc: batch.totalUsdc,
    createdAt: batch.createdAt,
    escrow: {
      adapter: batch.escrowAdapter,
      contractId: batch.escrowContractId,
      status: "funded",
      deployTxHash: batch.escrowDeployTxHash,
      fundTxHash: batch.escrowFundTxHash,
      explorerUrl: batch.escrowExplorerUrl,
    },
    verifier: {
      adapter: batch.sorobanAdapter,
      contractId: batch.verifierContractId,
      commitTxHash: batch.commitTxHash,
      explorerUrl: batch.commitExplorerUrl,
      committedData: {
        batchId: batch.batchId,
        merkleRootHex: batch.merkleRootHex,
        escrowContractId: batch.escrowContractId,
        verifierContractId: batch.verifierContractId,
        totalAmountStroops: batch.totalUsdcStroops,
      },
    },
    claims: batch.claims.map((claim) => ({
      invoiceId: claim.invoiceId,
      recipientLabel: claim.recipientLabel,
      amountUsdcStroops: claim.amountUsdcStroops,
      amountUsdc: claim.amountUsdc,
      claimLink: claim.claimLink,
    })),
    fystack: batch.fystackFunding,
  });
}

export async function lockBatch(
  request: BatchLockRequest,
  dependencies: {
    escrowAdapter?: ReturnType<typeof getEscrowAdapter>;
    sorobanAdapter?: ReturnType<typeof getSorobanVerifierAdapter>;
    reflectorAdapter?: ReturnType<typeof getReflectorAdapter>;
    treasuryAdapter?: ReturnType<typeof getFystackTreasuryAdapter>;
    orgId?: string;
    policyCapUsd?: number;
  } = {},
): Promise<BatchLockResult> {
  const config = getConfig();
  const orgId = dependencies.orgId ?? PRIMARY_DEMO_ORG_ID;
  const escrowAdapter = dependencies.escrowAdapter ?? getEscrowAdapter();
  const sorobanAdapter = dependencies.sorobanAdapter ?? getSorobanVerifierAdapter();
  const reflectorAdapter = dependencies.reflectorAdapter ?? getReflectorAdapter();
  const treasuryAdapter = dependencies.treasuryAdapter ?? getFystackTreasuryAdapter();

  const audited = validateAuditItems(request.items, {
    policyCapUsd: dependencies.policyCapUsd ?? config.ai.policyCapUsd,
  });
  const counts = countAnomalies(audited);
  if (counts.hasBlockingErrors) {
    const details = audited.flatMap((item) =>
      item.anomalies
        .filter((anomaly) => anomaly.severity === "error")
        .map((anomaly) => `${item.id}: ${anomaly.code} — ${anomaly.message}`),
    );
    throw new BatchDomainError(
      "BLOCKING_ANOMALIES",
      "Resolve all blocking audit errors before locking escrow",
      400,
      details,
    );
  }
  const kycFailures = audited.filter((item) => !item.kycVerified || !item.taxId?.trim());
  if (kycFailures.length > 0) {
    throw new BatchDomainError(
      "KYC_REQUIRED",
      "Every payout leaf must have kycVerified === true and tax metadata",
      400,
      kycFailures.map((item) => `${item.id}: KYC verification required`),
    );
  }

  let fx;
  try {
    fx = await quoteBatch(request.items, reflectorAdapter);
  } catch (error) {
    if (error instanceof FxDomainError) {
      throw new BatchDomainError(error.code, error.message, error.status, error.details);
    }
    throw error;
  }
  if (!fx.valid) {
    throw new BatchDomainError(
      "INVALID_FX_QUOTES",
      "Cannot lock escrow while oracle quotes are unavailable or stale",
      422,
      fx.errors.map((issue) => `${issue.code}: ${issue.message}`),
    );
  }
  enforceSolvency(
    fx.quotes.map((quote) => quote.amountUsdcStroops),
    request.fundingTotalStroops,
  );

  const batchId =
    request.batchId ??
    `batch-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${crypto
      .randomBytes(4)
      .toString("hex")}`;
  const db = await getDb();
  if (await getBatchById(db, batchId)) {
    throw new BatchDomainError("BATCH_EXISTS", `Batch ${batchId} already exists`, 409);
  }
  const existingPending = await getPendingBatchById(db, batchId);
  if (existingPending) {
    return pendingToResponse(existingPending);
  }

  let treasuryWallet;
  try {
    treasuryWallet = await ensureTreasuryWallet(treasuryAdapter);
  } catch (error) {
    if (error instanceof TreasuryDomainError) {
      throw new BatchDomainError(error.code, error.message, error.status, error.details);
    }
    throw error;
  }
  const treasuryCoverage = evaluateTreasuryCoverage(treasuryWallet, fx.totalUsdcStroops);
  if (!treasuryCoverage.treasuryTrustlineActive) {
    throw new BatchDomainError(
      "TREASURY_TRUSTLINE_INACTIVE",
      "Fystack MPC Treasury USDC trustline is not active. Enable the Stellar Testnet USDC trustline before locking escrow.",
      422,
      [
        `treasuryWalletId: ${treasuryCoverage.treasuryWalletId}`,
        `treasuryStellarAddress: ${treasuryCoverage.treasuryStellarAddress}`,
      ],
    );
  }
  if (!treasuryCoverage.treasurySufficient) {
    throw new BatchDomainError(
      "TREASURY_INSUFFICIENT_BALANCE",
      `Fystack MPC Treasury USDC balance ${treasuryCoverage.treasuryUsdcStroops} stroops is below the required batch total ${fx.totalUsdcStroops} stroops (shortfall ${treasuryCoverage.shortfallStroops} stroops).`,
      422,
      [
        `shortfallStroops: ${treasuryCoverage.shortfallStroops}`,
        `treasuryUsdcStroops: ${treasuryCoverage.treasuryUsdcStroops}`,
        `requiredStroops: ${fx.totalUsdcStroops}`,
      ],
    );
  }

  const batchIdField = batchIdToField(batchId);
  const secrets = fx.quotes.map(() => randomFieldElement());
  const leafRecords = fx.quotes.map((quote, index) => ({
    secret: secrets[index] ?? randomFieldElement(),
    amountUsdcStroops: BigInt(quote.amountUsdcStroops),
  }));
  const leaves = leafRecords.map((leaf) => ({
    secret: leaf.secret,
    amountUsdcStroops: leaf.amountUsdcStroops,
    kycVerified: true,
    batchId: batchIdField,
  }));
  const tree = buildPayoutMerkleTree(leaves, config.zk.circuitDepth);
  const merkleRootHex = bytesToHexString(fieldToBytes32(tree.root));

  const escrow = await escrowAdapter.deployAndFund({
    batchId,
    totalStroops: fx.totalUsdcStroops,
    employerAddress: config.stellar.deployerPublicKey || "GEMPLOYERSTUB",
    itemCount: fx.quotes.length,
  });

  const idempotencyKey = deriveFystackIdempotencyKey(batchId);
  let transfer: FystackTransferRecord;
  try {
    transfer = await treasuryAdapter.createFundingTransfer({
      batchId,
      amountStroops: fx.totalUsdcStroops,
      destinationAddress: escrow.fundingDestination ?? escrow.escrowContractId,
      idempotencyKey,
      organizationId: orgId,
    });
  } catch (error) {
    if (error instanceof TreasuryDomainError) {
      throw new BatchDomainError(error.code, error.message, error.status, error.details);
    }
    throw error;
  }
  if (isFailedTransferStatus(transfer.status)) {
    throwFundingFailed(transfer);
  }
  let escrowRecord = {
    adapter: escrow.adapter,
    contractId: escrow.escrowContractId,
    status: "funded" as const,
    deployTxHash: escrow.deployTxHash,
    fundTxHash: escrow.fundTxHash,
    explorerUrl: escrow.explorerUrl,
  };
  if (transfer.status === "EXECUTED") {
    escrowRecord = await fundDeferredEscrowIfNeeded(
      escrowRecord,
      batchId,
      fx.totalUsdcStroops,
      escrowAdapter,
    );
  }

  const createdAt = new Date().toISOString();
  const pending = PendingBatchSchema.parse({
    batchId,
    orgId,
    createdAt,
    merkleRootDecimal: tree.root.toString(),
    merkleRootHex,
    totalUsdcStroops: fx.totalUsdcStroops,
    totalUsdc: fx.totalUsdc,
    leaves: leafRecords.map((leaf) => ({
      secret: leaf.secret.toString(),
      amountUsdcStroops: leaf.amountUsdcStroops.toString(),
    })),
    quotes: fx.quotes.map((quote) => ({
      id: quote.id,
      recipientLabel: quote.recipientLabel,
      ...(quote.recipientEmail ? { recipientEmail: quote.recipientEmail } : {}),
      amountUsdcStroops: quote.amountUsdcStroops,
      amountUsdc: quote.amountUsdc,
    })),
    escrow: escrowRecord,
    fystackFunding: transfer,
    currencyBreakdown: fx.quotes.map((quote) => ({
      currency: quote.localCurrency.toUpperCase(),
      localAmount: numberToDecimalString(quote.localAmount),
      amountUsdcStroops: quote.amountUsdcStroops,
    })),
    expiresAt: request.expiresAt ? new Date(request.expiresAt).toISOString() : null,
  });

  if (!isTerminalTransferStatus(transfer.status)) {
    await insertPendingBatchRow(db, pending);
    return pendingToResponse(pending);
  }
  return finalizePendingBatch(pending, { sorobanAdapter });
}

export async function refreshPendingBatchFunding(
  batchId: string,
  dependencies: {
    sorobanAdapter?: ReturnType<typeof getSorobanVerifierAdapter>;
    treasuryAdapter?: ReturnType<typeof getFystackTreasuryAdapter>;
    escrowAdapter?: ReturnType<typeof getEscrowAdapter>;
  } = {},
): Promise<BatchLockResult> {
  const db = await getDb();
  const pending = await getPendingBatchById(db, batchId);
  if (!pending) {
    const committed = await getBatchById(db, batchId);
    if (!committed) {
      throw new BatchDomainError("BATCH_NOT_FOUND", `Batch ${batchId} was not found`, 404);
    }
    return batchLockResponseFromStored(committed);
  }
  const treasuryAdapter = dependencies.treasuryAdapter ?? getFystackTreasuryAdapter();
  const sorobanAdapter = dependencies.sorobanAdapter ?? getSorobanVerifierAdapter();
  const escrowAdapter = dependencies.escrowAdapter ?? getEscrowAdapter();
  let transfer: FystackTransferRecord;
  try {
    transfer = await treasuryAdapter.getFundingTransferStatus({
      batchId,
      transferId: pending.fystackFunding.transferId,
      idempotencyKey: pending.fystackFunding.idempotencyKey,
    });
  } catch (error) {
    if (error instanceof TreasuryDomainError) {
      throw new BatchDomainError(error.code, error.message, error.status, error.details);
    }
    throw error;
  }
  const updatedPending = PendingBatchSchema.parse({ ...pending, fystackFunding: transfer });
  if (isFailedTransferStatus(transfer.status)) {
    await deletePendingBatchRow(db, batchId);
    throwFundingFailed(transfer);
  }
  if (!isTerminalTransferStatus(transfer.status)) {
    return pendingToResponse(updatedPending);
  }
  const finalizedEscrow = await fundDeferredEscrowIfNeeded(
    updatedPending.escrow,
    batchId,
    updatedPending.totalUsdcStroops,
    escrowAdapter,
  );
  const fundedPending = PendingBatchSchema.parse({
    ...updatedPending,
    escrow: finalizedEscrow,
  });
  return finalizePendingBatch(fundedPending, { sorobanAdapter });
}
