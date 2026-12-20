import { z } from "zod";
import { ExtractedPayoutItemSchema } from "../audit/schema";
import { StroopsIntegerSchema } from "../fx/schema";
import { FystackTransferRecordSchema } from "../fystack/schema";
import { PRIMARY_DEMO_ORG_ID } from "../auth/constants";

export const BatchIdSchema = z.string().regex(/^[A-Za-z0-9_-]{3,64}$/);

export const BatchLockRequestSchema = z.object({
  items: z.array(ExtractedPayoutItemSchema).min(1).max(200),
  fundingTotalStroops: StroopsIntegerSchema,
  batchId: BatchIdSchema.optional(),
  expiresAt: z.string().datetime().optional(),
});

export const RefundStatusSchema = z.enum(["none", "pending", "refunded", "failed"]);
export type RefundStatus = z.infer<typeof RefundStatusSchema>;

export const BatchLifecycleStatusSchema = z.enum(["locked", "expired", "cancelled"]);
export type BatchLifecycleStatus = z.infer<typeof BatchLifecycleStatusSchema>;

export const StoredClaimSchema = z.object({
  invoiceId: z.string(),
  recipientLabel: z.string(),
  amountUsdcStroops: StroopsIntegerSchema,
  amountUsdc: z.string(),
  claimToken: z.string(),
  claimLink: z.string().url(),
  recipientEmail: z.string().email().optional(),
  reminderCount: z.number().int().nonnegative().default(0),
  lastRemindedAt: z.string().nullable().default(null),
});

export const StoredEscrowSchema = z.object({
  adapter: z.string(),
  contractId: z.string(),
  status: z.literal("funded"),
  deployTxHash: z.string(),
  fundTxHash: z.string(),
  explorerUrl: z.string().url(),
});

export const CurrencyBreakdownEntrySchema = z.object({
  currency: z.string().regex(/^[A-Z]{3}$/),
  localAmount: z.string().regex(/^\d+(?:\.\d+)?$/),
  amountUsdcStroops: StroopsIntegerSchema,
});
export type CurrencyBreakdownEntry = z.infer<typeof CurrencyBreakdownEntrySchema>;

export const StoredBatchSchema = z.object({
  batchId: z.string(),
  orgId: z.string().optional(),
  createdAt: z.string(),
  merkleRootDecimal: z.string().regex(/^\d+$/),
  merkleRootHex: z.string().regex(/^[0-9a-f]{64}$/),
  totalUsdcStroops: StroopsIntegerSchema,
  totalUsdc: z.string(),
  escrowAdapter: z.string(),
  escrowContractId: z.string(),
  escrowStatus: z.literal("funded"),
  escrowDeployTxHash: z.string(),
  escrowFundTxHash: z.string(),
  escrowExplorerUrl: z.string().url(),
  sorobanAdapter: z.string(),
  verifierContractId: z.string(),
  commitTxHash: z.string(),
  commitExplorerUrl: z.string().url(),
  claims: z.array(StoredClaimSchema),
  fystackFunding: FystackTransferRecordSchema.optional(),
  currencyBreakdown: z.array(CurrencyBreakdownEntrySchema).default([]),
  expiresAt: z.string().nullable().default(null),
  cancelledAt: z.string().nullable().default(null),
  cancelTxHash: z.string().nullable().default(null),
  cancelExplorerUrl: z.string().url().nullable().default(null),
  refundTxHash: z.string().nullable().default(null),
  refundExplorerUrl: z.string().url().nullable().default(null),
  refundAmountStroops: StroopsIntegerSchema.nullable().default(null),
  refundStatus: RefundStatusSchema.default("none"),
  refundFailureReason: z.string().nullable().default(null),
});

export const PendingBatchLeafSchema = z.object({
  secret: z.string().regex(/^\d+$/),
  amountUsdcStroops: StroopsIntegerSchema,
});
export type PendingBatchLeaf = z.infer<typeof PendingBatchLeafSchema>;

export const PendingBatchQuoteSchema = z.object({
  id: z.string(),
  recipientLabel: z.string(),
  recipientEmail: z.string().email().optional(),
  amountUsdcStroops: StroopsIntegerSchema,
  amountUsdc: z.string(),
});
export type PendingBatchQuote = z.infer<typeof PendingBatchQuoteSchema>;

export const PendingBatchSchema = z.object({
  batchId: z.string(),
  orgId: z.string().optional(),
  createdAt: z.string(),
  merkleRootDecimal: z.string().regex(/^\d+$/),
  merkleRootHex: z.string().regex(/^[0-9a-f]{64}$/),
  totalUsdcStroops: StroopsIntegerSchema,
  totalUsdc: z.string(),
  leaves: z.array(PendingBatchLeafSchema),
  quotes: z.array(PendingBatchQuoteSchema),
  escrow: StoredEscrowSchema,
  fystackFunding: FystackTransferRecordSchema,
  currencyBreakdown: z.array(CurrencyBreakdownEntrySchema).default([]),
  expiresAt: z.string().nullable().default(null),
});
export type PendingBatch = z.infer<typeof PendingBatchSchema>;

export const ClaimLinkResponseSchema = z.object({
  invoiceId: z.string(),
  recipientLabel: z.string(),
  amountUsdcStroops: StroopsIntegerSchema,
  amountUsdc: z.string(),
  claimLink: z.string().url(),
});

export const CommittedBatchMetadataSchema = z.object({
  batchId: z.string(),
  merkleRootHex: z.string(),
  escrowContractId: z.string(),
  verifierContractId: z.string(),
  totalAmountStroops: StroopsIntegerSchema,
});

export const BatchLockResponseSchema = z.object({
  status: z.literal("completed"),
  batchId: z.string(),
  merkleRootHex: z.string(),
  totalUsdcStroops: StroopsIntegerSchema,
  totalUsdc: z.string(),
  createdAt: z.string(),
  escrow: StoredEscrowSchema,
  verifier: z.object({
    adapter: z.string(),
    contractId: z.string(),
    commitTxHash: z.string(),
    explorerUrl: z.string().url(),
    committedData: CommittedBatchMetadataSchema,
  }),
  claims: z.array(ClaimLinkResponseSchema),
  fystack: FystackTransferRecordSchema,
});

export const BatchLockPendingResponseSchema = z.object({
  status: z.literal("pending"),
  batchId: z.string(),
  createdAt: z.string(),
  totalUsdcStroops: StroopsIntegerSchema,
  totalUsdc: z.string(),
  escrow: StoredEscrowSchema,
  fystack: FystackTransferRecordSchema,
});

export const BatchLockResultSchema = z.union([
  BatchLockResponseSchema,
  BatchLockPendingResponseSchema,
]);

export const BatchDetailResponseSchema = z.object({
  batchId: z.string(),
  createdAt: z.string(),
  merkleRootHex: z.string(),
  totalUsdc: z.string(),
  totalUsdcStroops: StroopsIntegerSchema,
  escrowContractId: z.string(),
  verifierContractId: z.string(),
  commitTxHash: z.string(),
  commitExplorerUrl: z.string().url(),
  escrowExplorerUrl: z.string().url(),
  claimCount: z.number().int().nonnegative(),
  totalClaims: z.number().int().nonnegative().optional(),
  claimedCount: z.number().int().nonnegative().optional(),
  fystack: FystackTransferRecordSchema.optional(),
  status: BatchLifecycleStatusSchema.default("locked"),
  expiresAt: z.string().nullable().default(null),
  cancelledAt: z.string().nullable().default(null),
  cancelExplorerUrl: z.string().url().nullable().default(null),
  refundExplorerUrl: z.string().url().nullable().default(null),
  refundStatus: RefundStatusSchema.default("none"),
});

export function batchOrgId(batch: { orgId?: string }): string {
  return batch.orgId && batch.orgId.trim() !== "" ? batch.orgId : PRIMARY_DEMO_ORG_ID;
}

export const BatchErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.string()).optional(),
  }),
});

export type BatchLockRequest = z.infer<typeof BatchLockRequestSchema>;
export type StoredClaim = z.infer<typeof StoredClaimSchema>;
export type StoredBatch = z.infer<typeof StoredBatchSchema>;
export type BatchLockResponse = z.infer<typeof BatchLockResponseSchema>;
export type BatchLockPendingResponse = z.infer<typeof BatchLockPendingResponseSchema>;
export type BatchLockResult = z.infer<typeof BatchLockResultSchema>;
export type BatchDetailResponse = z.infer<typeof BatchDetailResponseSchema>;
