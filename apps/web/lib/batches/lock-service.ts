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
import { getReflectorAdapter } from "../fx/reflector-adapter";
import { quoteBatch, enforceSolvency, FxDomainError } from "../fx/service";
import { getEscrowAdapter } from "../adapters/escrow-adapter";
import { getSorobanVerifierAdapter } from "../adapters/soroban-verifier-adapter";
import { getFystackTreasuryAdapter } from "../adapters/fystack-treasury-adapter";
import { TreasuryDomainError } from "../fystack/errors";
import { evaluateTreasuryCoverage } from "../fystack/solvency";
import { ensureTreasuryWallet } from "../fystack/service";
import { readStore, updateStore } from "../store";
import { BatchLockResponseSchema } from "./schema";
import type { BatchLockRequest, BatchLockResponse, StoredClaim } from "./schema";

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

export async function lockBatch(
  request: BatchLockRequest,
  dependencies: {
    escrowAdapter?: ReturnType<typeof getEscrowAdapter>;
    sorobanAdapter?: ReturnType<typeof getSorobanVerifierAdapter>;
    reflectorAdapter?: ReturnType<typeof getReflectorAdapter>;
    treasuryAdapter?: ReturnType<typeof getFystackTreasuryAdapter>;
  } = {},
): Promise<BatchLockResponse> {
  const config = getConfig();
  const escrowAdapter = dependencies.escrowAdapter ?? getEscrowAdapter();
  const sorobanAdapter = dependencies.sorobanAdapter ?? getSorobanVerifierAdapter();
  const reflectorAdapter = dependencies.reflectorAdapter ?? getReflectorAdapter();
  const treasuryAdapter = dependencies.treasuryAdapter ?? getFystackTreasuryAdapter();

  const audited = validateAuditItems(request.items, {
    policyCapUsd: config.ai.policyCapUsd,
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
  const storeBefore = readStore();
  if (storeBefore.batches[batchId]) {
    throw new BatchDomainError("BATCH_EXISTS", `Batch ${batchId} already exists`, 409);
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
  const leaves = fx.quotes.map((quote, index) => ({
    secret: secrets[index] ?? randomFieldElement(),
    amountUsdcStroops: BigInt(quote.amountUsdcStroops),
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

  const commit = await sorobanAdapter.commitRoot({
    batchId,
    merkleRootHex,
    employerAddress: config.stellar.deployerPublicKey || "GEMPLOYERSTUB",
    escrowContractId: escrow.escrowContractId,
    totalAmountStroops: fx.totalUsdcStroops,
  });

  const claimLinks: StoredClaim[] = fx.quotes.map((quote, index) => {
    const leaf = leaves[index];
    if (!leaf) throw new Error("Missing leaf while creating claim link");
    const path = tree.getProof(index);
    const credential = createClaimCredential({
      batchId,
      invoiceId: quote.id,
      recipientLabel: quote.recipientLabel,
      amountUsdcStroops: quote.amountUsdcStroops,
      secret: leaf.secret.toString(),
      merkleRoot: tree.root,
      pathElements: path.pathElements,
      pathIndices: path.pathIndices,
    });
    const token = encodeClaimCredential(credential);
    const claimLink = `${config.app.baseUrl.replace(/\/$/, "")}/claim/${encodeURIComponent(token)}`;
    return {
      invoiceId: quote.id,
      recipientLabel: quote.recipientLabel,
      amountUsdcStroops: quote.amountUsdcStroops,
      amountUsdc: quote.amountUsdc,
      claimToken: token,
      claimLink,
    };
  });

  const createdAt = new Date().toISOString();
  const storedBatch = {
    batchId,
    createdAt,
    merkleRootDecimal: tree.root.toString(),
    merkleRootHex,
    totalUsdcStroops: fx.totalUsdcStroops,
    totalUsdc: fx.totalUsdc,
    escrowAdapter: escrow.adapter,
    escrowContractId: escrow.escrowContractId,
    escrowStatus: "funded" as const,
    escrowDeployTxHash: escrow.deployTxHash,
    escrowFundTxHash: escrow.fundTxHash,
    escrowExplorerUrl: escrow.explorerUrl,
    sorobanAdapter: sorobanAdapter.name,
    verifierContractId: commit.contractId,
    commitTxHash: commit.txHash,
    commitExplorerUrl: commit.explorerUrl,
    claims: claimLinks,
  };
  updateStore((store) => {
    store.batches[batchId] = storedBatch;
  });

  return BatchLockResponseSchema.parse({
    batchId,
    merkleRootHex,
    totalUsdcStroops: fx.totalUsdcStroops,
    totalUsdc: fx.totalUsdc,
    createdAt,
    escrow: {
      adapter: escrow.adapter,
      contractId: escrow.escrowContractId,
      status: "funded",
      deployTxHash: escrow.deployTxHash,
      fundTxHash: escrow.fundTxHash,
      explorerUrl: escrow.explorerUrl,
    },
    verifier: {
      adapter: sorobanAdapter.name,
      contractId: commit.contractId,
      commitTxHash: commit.txHash,
      explorerUrl: commit.explorerUrl,
      committedData: {
        batchId,
        merkleRootHex,
        escrowContractId: escrow.escrowContractId,
        verifierContractId: commit.contractId,
        totalAmountStroops: fx.totalUsdcStroops,
      },
    },
    claims: claimLinks.map((claim) => ({
      invoiceId: claim.invoiceId,
      recipientLabel: claim.recipientLabel,
      amountUsdcStroops: claim.amountUsdcStroops,
      amountUsdc: claim.amountUsdc,
      claimLink: claim.claimLink,
    })),
  });
}
