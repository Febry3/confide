import { getConfig } from "../config";
import { getDb } from "../db/client";
import {
  findSpentNullifiers,
  getBatchById,
  getBatchesByOrg,
  getPendingBatchById,
  getPendingBatchesByOrg,
} from "../db/repositories/batches";
import { countAuditEventsByTypes } from "../db/repositories/auth";
import { batchOrgId } from "../batches/schema";
import type { PendingBatch, StoredBatch, StoredClaim } from "../batches/schema";
import {
  claimNullifierHex,
  getBatchClaimNullifiers,
} from "../batches/nullifier";
import { formatStroops } from "../fx/math";
import { getReflectorAdapter } from "../fx/reflector-adapter";
import type { ReflectorOracleAdapter } from "../fx/reflector-adapter";
import { getTreasuryWallet } from "../fystack/service";
import type { TreasuryWalletSummary } from "../fystack/schema";
import { getOrganizationById, getDemoOrganization, listAuditEvents } from "../auth/service";
import type { Organization } from "../auth/schema";
import {
  BatchListResponseSchema,
  BatchSummarySchema,
  ChecklistItemSchema,
  ClaimProgressSchema,
  ComplianceAttestationSchema,
  DashboardSummarySchema,
  FxStripItemSchema,
  ManagedBatchDetailSchema,
} from "./schema";
import type {
  BatchListResponse,
  BatchSummary,
  ClaimProgress,
  ComplianceAttestation,
  DashboardSummary,
  FxStripItem,
  ManagedBatchDetail,
} from "./schema";

export class DashboardDomainError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: string[];

  constructor(code: string, message: string, status = 400, details: string[] = []) {
    super(message);
    this.name = "DashboardDomainError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

const FX_STRIP_CURRENCIES = ["CLP", "TRY", "IDR", "USD"] as const;

export async function resolveOrganization(
  orgId: string | undefined,
): Promise<Organization> {
  if (orgId) {
    const match = await getOrganizationById(orgId);
    if (match) return match;
  }
  return getDemoOrganization();
}

export { claimNullifierHex, getBatchClaimNullifiers };

export function computeClaimProgress(
  batch: StoredBatch,
  spentNullifiers: ReadonlySet<string>,
): ClaimProgress {
  const nullifiers = getBatchClaimNullifiers(batch);
  const spent = nullifiers.filter((hash) => spentNullifiers.has(hash));
  const total = batch.claims.length;
  const percent = total > 0 ? Math.round((spent.length / total) * 1000) / 10 : 0;
  return ClaimProgressSchema.parse({
    claimedCount: spent.length,
    totalClaims: total,
    percent,
  });
}

export function computeBatchLifecycleStatus(
  batch: Pick<StoredBatch, "cancelledAt" | "expiresAt">,
  claimedCount: number,
  totalClaims: number,
  now = new Date(),
): "locked" | "expired" | "cancelled" {
  if (batch.cancelledAt) return "cancelled";
  if (
    batch.expiresAt &&
    Date.parse(batch.expiresAt) <= now.getTime() &&
    claimedCount < totalClaims
  ) {
    return "expired";
  }
  return "locked";
}

function toBatchSummary(
  batch: StoredBatch,
  spentNullifiers: ReadonlySet<string>,
): BatchSummary {
  const progress = computeClaimProgress(batch, spentNullifiers);
  const status = computeBatchLifecycleStatus(
    batch,
    progress.claimedCount,
    progress.totalClaims,
  );
  return BatchSummarySchema.parse({
    batchId: batch.batchId,
    orgId: batchOrgId(batch),
    status,
    createdAt: batch.createdAt,
    merkleRootHex: batch.merkleRootHex,
    totalUsdc: batch.totalUsdc,
    totalUsdcStroops: batch.totalUsdcStroops,
    escrowContractId: batch.escrowContractId,
    verifierContractId: batch.verifierContractId,
    escrowExplorerUrl: batch.escrowExplorerUrl,
    commitExplorerUrl: batch.commitExplorerUrl,
    progress,
    fystack: batch.fystackFunding ?? null,
    expiresAt: batch.expiresAt ?? null,
    cancelledAt: batch.cancelledAt ?? null,
    refundStatus: batch.refundStatus ?? "none",
  });
}

function toPendingSummary(batch: PendingBatch): BatchSummary {
  return BatchSummarySchema.parse({
    batchId: batch.batchId,
    orgId: batchOrgId(batch),
    status: "pending",
    createdAt: batch.createdAt,
    merkleRootHex: batch.merkleRootHex,
    totalUsdc: batch.totalUsdc,
    totalUsdcStroops: batch.totalUsdcStroops,
    escrowContractId: batch.escrow.contractId,
    verifierContractId: null,
    escrowExplorerUrl: batch.escrow.explorerUrl,
    commitExplorerUrl: null,
    progress: {
      claimedCount: 0,
      totalClaims: batch.quotes.length,
      percent: 0,
    },
    fystack: batch.fystackFunding,
  });
}

export async function listOrgBatches(orgId: string): Promise<BatchSummary[]> {
  const db = await getDb();
  const [lockedRows, pendingRows] = await Promise.all([
    getBatchesByOrg(db, orgId),
    getPendingBatchesByOrg(db, orgId),
  ]);
  const allNullifiers = lockedRows.flatMap((batch) => getBatchClaimNullifiers(batch));
  const spent = await findSpentNullifiers(db, allNullifiers);
  const locked = lockedRows.map((batch) => toBatchSummary(batch, spent));
  const pending = pendingRows.map((batch) => toPendingSummary(batch));
  return [...locked, ...pending].sort((left, right) =>
    right.createdAt.localeCompare(left.createdAt),
  );
}

export async function getBatchListForOrg(orgId: string): Promise<BatchListResponse> {
  const organization = await resolveOrganization(orgId);
  return BatchListResponseSchema.parse({
    organization,
    batches: await listOrgBatches(organization.id),
  });
}

export async function getManagedBatchDetail(
  orgId: string,
  batchId: string,
): Promise<ManagedBatchDetail> {
  const db = await getDb();
  const committed = await getBatchById(db, batchId);
  if (committed && batchOrgId(committed) === orgId) {
    const nullifiers = getBatchClaimNullifiers(committed);
    const spent = await findSpentNullifiers(db, nullifiers);
    const claims = committed.claims.map((claim, index) => {
      const nullifier = nullifiers[index];
      return {
        invoiceId: claim.invoiceId,
        recipientLabel: claim.recipientLabel,
        recipientEmail: claim.recipientEmail ?? null,
        amountUsdc: claim.amountUsdc,
        amountUsdcStroops: claim.amountUsdcStroops,
        claimLink: claim.claimLink,
        claimed: Boolean(nullifier && spent.has(nullifier)),
        reminderCount: claim.reminderCount ?? 0,
        lastRemindedAt: claim.lastRemindedAt ?? null,
      };
    });
    const progress = computeClaimProgress(committed, spent);
    const status = computeBatchLifecycleStatus(
      committed,
      progress.claimedCount,
      progress.totalClaims,
    );
    return ManagedBatchDetailSchema.parse({
      batchId: committed.batchId,
      orgId: batchOrgId(committed),
      status,
      createdAt: committed.createdAt,
      merkleRootHex: committed.merkleRootHex,
      totalUsdc: committed.totalUsdc,
      totalUsdcStroops: committed.totalUsdcStroops,
      escrowContractId: committed.escrowContractId,
      verifierContractId: committed.verifierContractId,
      escrowExplorerUrl: committed.escrowExplorerUrl,
      commitExplorerUrl: committed.commitExplorerUrl,
      escrowDeployTxHash: committed.escrowDeployTxHash,
      escrowFundTxHash: committed.escrowFundTxHash,
      commitTxHash: committed.commitTxHash,
      progress,
      claims,
      fystack: committed.fystackFunding ?? null,
      expiresAt: committed.expiresAt ?? null,
      cancelledAt: committed.cancelledAt ?? null,
      cancelTxHash: committed.cancelTxHash ?? null,
      cancelExplorerUrl: committed.cancelExplorerUrl ?? null,
      refundTxHash: committed.refundTxHash ?? null,
      refundExplorerUrl: committed.refundExplorerUrl ?? null,
      refundAmountStroops: committed.refundAmountStroops ?? null,
      refundStatus: committed.refundStatus ?? "none",
      refundFailureReason: committed.refundFailureReason ?? null,
    });
  }
  const pending = await getPendingBatchById(db, batchId);
  if (pending && batchOrgId(pending) === orgId) {
    return ManagedBatchDetailSchema.parse({
      batchId: pending.batchId,
      orgId: batchOrgId(pending),
      status: "pending",
      createdAt: pending.createdAt,
      merkleRootHex: pending.merkleRootHex,
      totalUsdc: pending.totalUsdc,
      totalUsdcStroops: pending.totalUsdcStroops,
      escrowContractId: pending.escrow.contractId,
      verifierContractId: null,
      escrowExplorerUrl: pending.escrow.explorerUrl,
      commitExplorerUrl: null,
      escrowDeployTxHash: pending.escrow.deployTxHash,
      escrowFundTxHash: pending.escrow.fundTxHash,
      commitTxHash: null,
      progress: ClaimProgressSchema.parse({
        claimedCount: 0,
        totalClaims: pending.quotes.length,
        percent: 0,
      }),
      claims: [],
      fystack: pending.fystackFunding,
      expiresAt: pending.expiresAt ?? null,
      cancelledAt: null,
      cancelTxHash: null,
      cancelExplorerUrl: null,
      refundTxHash: null,
      refundExplorerUrl: null,
      refundAmountStroops: null,
      refundStatus: "none",
      refundFailureReason: null,
    });
  }
  throw new DashboardDomainError("BATCH_NOT_FOUND", `Batch ${batchId} was not found`, 404);
}

export async function getComplianceAttestation(
  orgId: string,
  batchId: string,
): Promise<ComplianceAttestation> {
  const db = await getDb();
  const batch = await getBatchById(db, batchId);
  if (!batch || batchOrgId(batch) !== orgId) {
    throw new DashboardDomainError(
      "BATCH_NOT_FOUND",
      `Committed batch ${batchId} was not found for this organization`,
      404,
    );
  }
  const organization = await resolveOrganization(orgId);
  const nullifiers = getBatchClaimNullifiers(batch);
  const spentSet = await findSpentNullifiers(db, nullifiers);
  const progress = computeClaimProgress(batch, spentSet);
  const spentNullifiers = [...new Set(nullifiers.filter((hash) => spentSet.has(hash)))];
  const funding = batch.fystackFunding;
  if (!funding) {
    throw new DashboardDomainError(
      "FSTACK_FUNDING_NOT_FOUND",
      `Batch ${batchId} has no Fystack MPC funding record`,
      404,
    );
  }
  const generatedAt = new Date().toISOString();
  return ComplianceAttestationSchema.parse({
    schemaVersion: "confide-compliance-attestation-v1",
    organizationId: organization.id,
    organizationName: organization.name,
    organizationLegalName: organization.legalName,
    batchId: batch.batchId,
    merkleRoot: batch.merkleRootHex,
    merkleRootHex: batch.merkleRootHex,
    escrowContractId: batch.escrowContractId,
    verifierContractId: batch.verifierContractId,
    escrowExplorerUrl: batch.escrowExplorerUrl,
    commitExplorerUrl: batch.commitExplorerUrl,
    fystackTransferId: funding.transferId,
    fystackIdempotencyKey: funding.idempotencyKey,
    fystackStatus: funding.status,
    fystackExplorerUrl: funding.explorerUrl,
    aggregateBatchTotalStroops: batch.totalUsdcStroops,
    totalClaims: progress.totalClaims,
    claimedCount: progress.claimedCount,
    spentNullifierCount: spentNullifiers.length,
    spentNullifierHashes: spentNullifiers,
    kycEnforced: true,
    leakedSalaryBytes: 0,
    generatedAt,
  });
}

async function loadTreasurySummary(): Promise<TreasuryWalletSummary | null> {
  try {
    return await getTreasuryWallet();
  } catch {
    return null;
  }
}

async function loadFxStrip(
  adapter: ReflectorOracleAdapter = getReflectorAdapter(),
): Promise<FxStripItem[]> {
  const config = getConfig();
  const now = Math.floor(Date.now() / 1000);
  const items: FxStripItem[] = [];
  for (const currency of FX_STRIP_CURRENCIES) {
    try {
      const quote = await adapter.getRate(currency);
      if (!quote) {
        items.push(
          FxStripItemSchema.parse({
            currency,
            available: false,
            rate: null,
            timestamp: null,
            ageSeconds: null,
            stale: false,
            oracle: adapter.name,
          }),
        );
        continue;
      }
      const ageSeconds = Math.max(0, now - quote.timestamp);
      items.push(
        FxStripItemSchema.parse({
          currency,
          available: true,
          rate: quote.rate,
          timestamp: quote.timestamp,
          ageSeconds,
          stale: ageSeconds > config.reflector.maxAgeSeconds,
          oracle: quote.oracle,
        }),
      );
    } catch {
      items.push(
        FxStripItemSchema.parse({
          currency,
          available: false,
          rate: null,
          timestamp: null,
          ageSeconds: null,
          stale: false,
          oracle: adapter.name,
        }),
      );
    }
  }
  return items;
}

export async function getDashboardSummary(
  orgId: string,
  dependencies: {
    treasuryLoader?: () => Promise<TreasuryWalletSummary | null>;
    reflectorAdapter?: ReflectorOracleAdapter;
  } = {},
): Promise<DashboardSummary> {
  const db = await getDb();
  const organization = await resolveOrganization(orgId);
  const batches = await listOrgBatches(organization.id);
  const locked = batches.filter((batch) => batch.status === "locked");
  const pending = batches.filter((batch) => batch.status === "pending");

  let totalCommitted = 0n;
  let totalClaims = 0;
  let claimedCount = 0;
  for (const batch of locked) {
    totalCommitted += BigInt(batch.totalUsdcStroops);
    totalClaims += batch.progress.totalClaims;
    claimedCount += batch.progress.claimedCount;
  }
  const claimCompletionPercent =
    totalClaims > 0 ? Math.round((claimedCount / totalClaims) * 1000) / 10 : 0;

  const [auditLog, auditTypes] = await Promise.all([
    listAuditEvents(organization.id, 60),
    countAuditEventsByTypes(db, organization.id, [
      "INVOICE_CREATED",
      "INVOICE_TEMPLATE_CREATED",
      "EMAIL_DISPATCHED",
      "PRIVACY_EXPLORER_VIEWED",
      "PAYEE_CREATED",
      "PAYEE_IMPORTED",
      "SCHEDULE_CREATED",
      "SCHEDULE_RUN_SUCCEEDED",
      "DRAFT_APPROVED",
      "CLAIM_REMINDER_SENT",
      "REPORT_EXPORTED",
    ]),
  ]);
  const hasAuditType = (type: string) => auditTypes.has(type);
  const checklist = [
    ChecklistItemSchema.parse({
      id: "payee_added",
      label: "Add payees to the directory",
      description:
        "Save recipients once in the organization Payee Directory (or import a CSV roster) for reuse across runs.",
      complete: hasAuditType("PAYEE_CREATED") || hasAuditType("PAYEE_IMPORTED"),
      href: "/dashboard/payees",
    }),
    ChecklistItemSchema.parse({
      id: "recurring_schedule",
      label: "Create or run a recurring schedule",
      description:
        "Define a weekly, biweekly or monthly schedule, then Simulate next period to generate a submitted draft.",
      complete: hasAuditType("SCHEDULE_CREATED") || hasAuditType("SCHEDULE_RUN_SUCCEEDED"),
      href: "/dashboard/schedules",
    }),
    ChecklistItemSchema.parse({
      id: "draft_approved",
      label: "Approve a payroll draft",
      description:
        "Maker submits a draft; a different MPC Approver (checker) reviews and approves it before locking.",
      complete: hasAuditType("DRAFT_APPROVED"),
      href: "/dashboard/approvals",
    }),
    ChecklistItemSchema.parse({
      id: "invoice_created",
      label: "Create an invoice or payslip",
      description: "Draft a branded contractor invoice in the AI & Manual Invoice Studio.",
      complete: hasAuditType("INVOICE_CREATED") || hasAuditType("INVOICE_TEMPLATE_CREATED"),
      href: "/dashboard/invoices",
    }),
    ChecklistItemSchema.parse({
      id: "escrow_locked",
      label: "Lock an escrow batch",
      description: "Run the AI audit, Reflector FX pricing, Fystack MPC solvency check and escrow lock.",
      complete: locked.length > 0,
      href: "/employer",
    }),
    ChecklistItemSchema.parse({
      id: "email_dispatched",
      label: "Dispatch a private email",
      description: "Send an invoice email or Confidential Payout Claim Email from the workspace.",
      complete: hasAuditType("EMAIL_DISPATCHED"),
      href: "/dashboard/emails",
    }),
    ChecklistItemSchema.parse({
      id: "private_claim",
      label: "Claim USDC privately",
      description: "Open a Private Claim Link and complete a Passkey + Groth16 ZK claim.",
      complete: claimedCount > 0,
      href: "/dashboard/batches",
    }),
    ChecklistItemSchema.parse({
      id: "reminder_sent",
      label: "Send a claim reminder",
      description:
        "Remind unclaimed contractors automatically or manually; reminders stop after a claim or the cap.",
      complete: hasAuditType("CLAIM_REMINDER_SENT"),
      href: "/dashboard/batches",
    }),
    ChecklistItemSchema.parse({
      id: "analytics_exported",
      label: "Export a payroll report",
      description:
        "Review spend analytics, claim rate and anomalies, then export a CSV or print-ready report.",
      complete: hasAuditType("REPORT_EXPORTED"),
      href: "/dashboard/analytics",
    }),
    ChecklistItemSchema.parse({
      id: "privacy_inspected",
      label: "Inspect the Privacy Explorer",
      description: "Compare the Public Stellar Blockchain against the Private Organization Vault.",
      complete: hasAuditType("PRIVACY_EXPLORER_VIEWED"),
      href: "/dashboard/privacy",
    }),
  ];

  const treasury = await (dependencies.treasuryLoader ?? loadTreasurySummary)();
  const fxStrip = await loadFxStrip(dependencies.reflectorAdapter);

  return DashboardSummarySchema.parse({
    organization,
    kpis: {
      totalCommittedStroops: totalCommitted.toString(),
      totalCommittedUsdc: formatStroops(totalCommitted),
      totalClaims,
      claimedCount,
      claimCompletionPercent,
      lockedBatchCount: locked.length,
      pendingBatchCount: pending.length,
      totalBatchCount: batches.length,
      verifiedClaims: claimedCount,
    },
    treasury,
    fxStrip,
    checklist,
    recentBatches: batches.slice(0, 6),
    auditLog,
  });
}
