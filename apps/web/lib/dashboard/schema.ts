import { z } from "zod";
import { AuditEventSchema, OrganizationSchema } from "../auth/schema";
import { FystackTransferRecordSchema, TreasuryWalletSummarySchema } from "../fystack/schema";
import { StroopsIntegerSchema } from "../fx/schema";

export const ClaimProgressSchema = z.object({
  claimedCount: z.number().int().nonnegative(),
  totalClaims: z.number().int().nonnegative(),
  percent: z.number().min(0).max(100),
});
export type ClaimProgress = z.infer<typeof ClaimProgressSchema>;

export const BatchSummarySchema = z.object({
  batchId: z.string(),
  orgId: z.string(),
  status: z.enum(["locked", "pending", "expired", "cancelled"]),
  createdAt: z.string(),
  merkleRootHex: z.string(),
  totalUsdc: z.string(),
  totalUsdcStroops: StroopsIntegerSchema,
  escrowContractId: z.string(),
  verifierContractId: z.string().nullable(),
  escrowExplorerUrl: z.string().url(),
  commitExplorerUrl: z.string().url().nullable(),
  progress: ClaimProgressSchema,
  fystack: FystackTransferRecordSchema.nullable(),
  expiresAt: z.string().nullable().default(null),
  cancelledAt: z.string().nullable().default(null),
  refundStatus: z.enum(["none", "pending", "refunded", "failed"]).default("none"),
});
export type BatchSummary = z.infer<typeof BatchSummarySchema>;

export const ManagedClaimSchema = z.object({
  invoiceId: z.string(),
  recipientLabel: z.string(),
  recipientEmail: z.string().nullable(),
  amountUsdc: z.string(),
  amountUsdcStroops: StroopsIntegerSchema,
  claimLink: z.string().url(),
  claimed: z.boolean(),
  reminderCount: z.number().int().nonnegative().default(0),
  lastRemindedAt: z.string().nullable().default(null),
});
export type ManagedClaim = z.infer<typeof ManagedClaimSchema>;

export const ManagedBatchDetailSchema = z.object({
  batchId: z.string(),
  orgId: z.string(),
  status: z.enum(["locked", "pending", "expired", "cancelled"]),
  createdAt: z.string(),
  merkleRootHex: z.string(),
  totalUsdc: z.string(),
  totalUsdcStroops: StroopsIntegerSchema,
  escrowContractId: z.string(),
  verifierContractId: z.string().nullable(),
  escrowExplorerUrl: z.string().url(),
  commitExplorerUrl: z.string().url().nullable(),
  escrowDeployTxHash: z.string(),
  escrowFundTxHash: z.string(),
  commitTxHash: z.string().nullable(),
  progress: ClaimProgressSchema,
  claims: z.array(ManagedClaimSchema),
  fystack: FystackTransferRecordSchema.nullable(),
  expiresAt: z.string().nullable().default(null),
  cancelledAt: z.string().nullable().default(null),
  cancelTxHash: z.string().nullable().default(null),
  cancelExplorerUrl: z.string().url().nullable().default(null),
  refundTxHash: z.string().nullable().default(null),
  refundExplorerUrl: z.string().url().nullable().default(null),
  refundAmountStroops: StroopsIntegerSchema.nullable().default(null),
  refundStatus: z.enum(["none", "pending", "refunded", "failed"]).default("none"),
  refundFailureReason: z.string().nullable().default(null),
});
export type ManagedBatchDetail = z.infer<typeof ManagedBatchDetailSchema>;

export const ComplianceAttestationSchema = z.object({
  schemaVersion: z.literal("confide-compliance-attestation-v1"),
  organizationId: z.string(),
  organizationName: z.string(),
  organizationLegalName: z.string(),
  batchId: z.string(),
  merkleRoot: z.string().regex(/^[0-9a-f]{64}$/),
  merkleRootHex: z.string().regex(/^[0-9a-f]{64}$/),
  escrowContractId: z.string(),
  verifierContractId: z.string(),
  escrowExplorerUrl: z.string().url(),
  commitExplorerUrl: z.string().url(),
  fystackTransferId: z.string(),
  fystackIdempotencyKey: z.string(),
  fystackStatus: z.string(),
  fystackExplorerUrl: z.string().url().nullable(),
  aggregateBatchTotalStroops: StroopsIntegerSchema,
  totalClaims: z.number().int().nonnegative(),
  claimedCount: z.number().int().nonnegative(),
  spentNullifierCount: z.number().int().nonnegative(),
  spentNullifierHashes: z.array(z.string().regex(/^[0-9a-f]{64}$/)),
  kycEnforced: z.literal(true),
  leakedSalaryBytes: z.literal(0),
  generatedAt: z.string(),
});
export type ComplianceAttestation = z.infer<typeof ComplianceAttestationSchema>;

export const FxStripItemSchema = z.object({
  currency: z.string(),
  available: z.boolean(),
  rate: z.string().nullable(),
  timestamp: z.number().int().nullable(),
  ageSeconds: z.number().int().nullable(),
  stale: z.boolean(),
  oracle: z.string().nullable(),
});
export type FxStripItem = z.infer<typeof FxStripItemSchema>;

export const ChecklistItemSchema = z.object({
  id: z.string(),
  label: z.string(),
  description: z.string(),
  complete: z.boolean(),
  href: z.string(),
});
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;

export const DashboardSummarySchema = z.object({
  organization: OrganizationSchema,
  kpis: z.object({
    totalCommittedStroops: StroopsIntegerSchema,
    totalCommittedUsdc: z.string(),
    totalClaims: z.number().int().nonnegative(),
    claimedCount: z.number().int().nonnegative(),
    claimCompletionPercent: z.number().min(0).max(100),
    lockedBatchCount: z.number().int().nonnegative(),
    pendingBatchCount: z.number().int().nonnegative(),
    totalBatchCount: z.number().int().nonnegative(),
    verifiedClaims: z.number().int().nonnegative(),
  }),
  treasury: TreasuryWalletSummarySchema.nullable(),
  fxStrip: z.array(FxStripItemSchema),
  checklist: z.array(ChecklistItemSchema),
  recentBatches: z.array(BatchSummarySchema),
  auditLog: z.array(AuditEventSchema),
});
export type DashboardSummary = z.infer<typeof DashboardSummarySchema>;

export const BatchListResponseSchema = z.object({
  organization: OrganizationSchema,
  batches: z.array(BatchSummarySchema),
});
export type BatchListResponse = z.infer<typeof BatchListResponseSchema>;

export const DashboardErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.string()).optional(),
  }),
});
export type DashboardErrorResponse = z.infer<typeof DashboardErrorResponseSchema>;
