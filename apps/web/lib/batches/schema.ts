import { z } from "zod";
import { ExtractedPayoutItemSchema } from "../audit/schema";
import { StroopsIntegerSchema } from "../fx/schema";
import {
  FystackStoreStateSchema,
  FystackTransferRecordSchema,
  createEmptyFystackStoreState,
} from "../fystack/schema";

export const BatchIdSchema = z.string().regex(/^[A-Za-z0-9_-]{3,64}$/);

export const BatchLockRequestSchema = z.object({
  items: z.array(ExtractedPayoutItemSchema).min(1).max(200),
  fundingTotalStroops: StroopsIntegerSchema,
  batchId: BatchIdSchema.optional(),
});

export const StoredClaimSchema = z.object({
  invoiceId: z.string(),
  recipientLabel: z.string(),
  amountUsdcStroops: StroopsIntegerSchema,
  amountUsdc: z.string(),
  claimToken: z.string(),
  claimLink: z.string().url(),
});

export const StoredBatchSchema = z.object({
  batchId: z.string(),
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
});

export const StoreSchema = z.object({
  batches: z.record(z.string(), StoredBatchSchema),
  nullifiers: z.record(z.string(), z.boolean()),
  verifyCount: z.number().int().nonnegative().default(0),
  escrowReleases: z
    .array(
      z.object({
        escrowContractId: z.string(),
        recipientAddress: z.string(),
        amountStroops: StroopsIntegerSchema,
        claimRefHex: z.string(),
        txHash: z.string(),
        explorerUrl: z.string().url(),
      }),
    )
    .default([]),
  fystack: FystackStoreStateSchema.default(() => createEmptyFystackStoreState()),
});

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
  batchId: z.string(),
  merkleRootHex: z.string(),
  totalUsdcStroops: StroopsIntegerSchema,
  totalUsdc: z.string(),
  createdAt: z.string(),
  escrow: z.object({
    adapter: z.string(),
    contractId: z.string(),
    status: z.literal("funded"),
    deployTxHash: z.string(),
    fundTxHash: z.string(),
    explorerUrl: z.string().url(),
  }),
  verifier: z.object({
    adapter: z.string(),
    contractId: z.string(),
    commitTxHash: z.string(),
    explorerUrl: z.string().url(),
    committedData: CommittedBatchMetadataSchema,
  }),
  claims: z.array(ClaimLinkResponseSchema),
});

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
});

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
export type StoreData = z.infer<typeof StoreSchema>;
export type BatchLockResponse = z.infer<typeof BatchLockResponseSchema>;
export type BatchDetailResponse = z.infer<typeof BatchDetailResponseSchema>;
