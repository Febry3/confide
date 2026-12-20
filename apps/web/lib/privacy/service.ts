import { getConfig } from "../config";
import { getDb } from "../db/client";
import { findSpentNullifiers, getBatchesByOrg } from "../db/repositories/batches";
import type { StoredBatch } from "../batches/schema";
import {
  getOrganizationById,
  getDemoOrganization,
  listAuditEvents,
  recordAuditEvent,
} from "../auth/service";
import type { Organization } from "../auth/schema";
import {
  PrivacyExplorerResponseSchema,
  PublicPaneSchema,
  PrivateVaultPaneSchema,
} from "./schema";
import type { CustodyLayer, PrivacyExplorerResponse, PublicPane } from "./schema";
import { claimNullifierHex } from "../batches/nullifier";

export class PrivacyDomainError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = "PrivacyDomainError";
    this.code = code;
    this.status = status;
  }
}

function contractExplorerUrl(contractId: string | undefined): string | null {
  if (!contractId || contractId.trim() === "") return null;
  return `https://stellar.expert/explorer/testnet/contract/${contractId.trim()}`;
}

export const PRIVACY_CUSTODY_LAYERS: CustodyLayer[] = [
  {
    order: "01",
    name: "Fystack MPC Treasury",
    role: "Upstream corporate XLM/USDC custody in Sandbox mode; sends one aggregate, idempotent lump-sum batch funding transfer to the batch escrow.",
    neverSees: "Never receives individual salaries, contractor identities, Merkle leaves, or Claim Credentials.",
  },
  {
    order: "02",
    name: "Reflector Oracle",
    role: "Stellar Testnet price feed converting local payroll currencies into exact USDC quotes with on-chain timestamps.",
    neverSees: "Never custodies funds, holds payroll keys, or signs payroll transactions.",
  },
  {
    order: "03",
    name: "Trustless Work Escrow",
    role: "Non-custodial per-batch escrow ring-fencing approved batch USDC and releasing funds only on a verified ZK claim.",
    neverSees: "Never holds the company's operating treasury or exposes individual salaries on-chain.",
  },
  {
    order: "04",
    name: "ZK Payroll Verifier Contract",
    role: "Soroban verifier storing committed Merkle roots, verifying Groth16 BN254 proofs, and recording spent nullifier hashes.",
    neverSees: "Never stores recipient labels, salaries, Merkle leaves, or claim secrets.",
  },
  {
    order: "05",
    name: "Passkey Smart Wallet",
    role: "Seedless contractor smart account provisioned via WebAuthn biometrics for private payout claims.",
    neverSees: "Never requires seed phrases or links the contractor wallet identity to the employer.",
  },
  {
    order: "06",
    name: "OpenZeppelin Relayer",
    role: "Channels gasless fee sponsorship for contractor Passkey onboarding and claim transactions on Stellar Testnet.",
    neverSees: "Never holds employer payroll funds, Fystack credentials, or Fystack withdrawal permissions.",
  },
];

async function resolveOrganization(orgId: string): Promise<Organization> {
  return (await getOrganizationById(orgId)) ?? (await getDemoOrganization());
}

function buildPublicPane(batch: StoredBatch, spentNullifiers: ReadonlySet<string>): PublicPane {
  const nullifiers = batch.claims
    .map((claim) => claimNullifierHex(claim))
    .filter(
      (value): value is string =>
        typeof value === "string" && spentNullifiers.has(value),
    );
  return PublicPaneSchema.parse({
    network: "testnet",
    batchId: batch.batchId,
    totalUsdc: batch.totalUsdc,
    totalUsdcStroops: batch.totalUsdcStroops,
    merkleRootHex: batch.merkleRootHex,
    merkleRootBytes: 32,
    escrowContractId: batch.escrowContractId,
    verifierContractId: batch.verifierContractId,
    escrowExplorerUrl: batch.escrowExplorerUrl,
    commitExplorerUrl: batch.commitExplorerUrl,
    groth16ProofBytes: 256,
    spentNullifierHashes: [...new Set(nullifiers)],
    spentNullifierCount: new Set(nullifiers).size,
    leakedSalaryBytes: 0,
    kycEnforced: true,
    cancelledAt: batch.cancelledAt ?? null,
    cancelExplorerUrl: batch.cancelExplorerUrl ?? null,
    refundExplorerUrl: batch.refundExplorerUrl ?? null,
    refundAmountStroops: batch.refundAmountStroops ?? null,
    refundStatus: batch.refundStatus ?? "none",
  });
}

export async function buildPrivacyExplorer(
  orgId: string,
  requestedBatchId?: string,
): Promise<PrivacyExplorerResponse> {
  const organization = await resolveOrganization(orgId);
  const db = await getDb();
  const commitments = (await getBatchesByOrg(db, organization.id))
    .slice()
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  const batches = commitments.map((batch) => ({
    batchId: batch.batchId,
    createdAt: batch.createdAt,
    totalUsdc: batch.totalUsdc,
    totalUsdcStroops: batch.totalUsdcStroops,
  }));
  const config = getConfig();
  const contractLinks = {
    network: "testnet" as const,
    verifierContractId: config.stellar.verifierContractId || null,
    verifierExplorerUrl: contractExplorerUrl(config.stellar.verifierContractId),
    escrowContractId: config.stellar.escrowContractId || null,
    escrowExplorerUrl: contractExplorerUrl(config.stellar.escrowContractId),
  };

  if (requestedBatchId) {
    const exists = commitments.some((batch) => batch.batchId === requestedBatchId);
    if (!exists) {
      throw new PrivacyDomainError(
        "BATCH_NOT_FOUND",
        `Committed batch ${requestedBatchId} was not found for this organization`,
        404,
      );
    }
  }
  const selected =
    commitments.find((batch) => batch.batchId === requestedBatchId) ?? commitments[0] ?? null;

  const auditEvents = await listAuditEvents(organization.id, 200);
  if (!auditEvents.some((event) => event.type === "PRIVACY_EXPLORER_VIEWED")) {
    await recordAuditEvent({
      orgId: organization.id,
      actorEmail: "demo@confide.test",
      type: "PRIVACY_EXPLORER_VIEWED",
      summary: "Inspected the Public vs. Private ZK Privacy Explorer",
      metadata: { batchId: selected?.batchId ?? "" },
    });
  }

  if (!selected) {
    return PrivacyExplorerResponseSchema.parse({
      organization,
      batches,
      selectedBatchId: null,
      publicPane: null,
      privateVault: null,
      contractLinks,
      custodyLayers: PRIVACY_CUSTODY_LAYERS,
      attestationUrl: null,
    });
  }

  const nullifiers = selected.claims.map((claim) => claimNullifierHex(claim));
  const spent = await findSpentNullifiers(
    db,
    nullifiers.filter((value): value is string => typeof value === "string"),
  );
  const claims = selected.claims.map((claim, index) => {
    const nullifier = nullifiers[index];
    return {
      invoiceId: claim.invoiceId,
      recipientLabel: claim.recipientLabel,
      amountUsdc: claim.amountUsdc,
      amountUsdcStroops: claim.amountUsdcStroops,
      kycVerifiedFlag: 1 as const,
      claimed: Boolean(nullifier && spent.has(nullifier)),
    };
  });

  return PrivacyExplorerResponseSchema.parse({
    organization,
    batches,
    selectedBatchId: selected.batchId,
    publicPane: buildPublicPane(selected, spent),
    privateVault: PrivateVaultPaneSchema.parse({
      syncStatus: "Off-chain Private Organization Vault · never published to Stellar or Fystack MPC",
      claims,
      invoiceIds: claims.map((claim) => claim.invoiceId),
    }),
    contractLinks,
    custodyLayers: PRIVACY_CUSTODY_LAYERS,
    attestationUrl: `/api/batches/${encodeURIComponent(selected.batchId)}/attestation`,
  });
}
