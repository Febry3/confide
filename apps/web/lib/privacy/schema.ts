import { z } from "zod";
import { OrganizationSchema } from "../auth/schema";
import { StroopsIntegerSchema } from "../fx/schema";

export const PrivacyBatchOptionSchema = z.object({
  batchId: z.string(),
  createdAt: z.string(),
  totalUsdc: z.string(),
  totalUsdcStroops: StroopsIntegerSchema,
});
export type PrivacyBatchOption = z.infer<typeof PrivacyBatchOptionSchema>;

export const PublicPaneSchema = z.object({
  network: z.literal("testnet"),
  batchId: z.string(),
  totalUsdc: z.string(),
  totalUsdcStroops: StroopsIntegerSchema,
  merkleRootHex: z.string().regex(/^[0-9a-f]{64}$/),
  merkleRootBytes: z.literal(32),
  escrowContractId: z.string(),
  verifierContractId: z.string(),
  escrowExplorerUrl: z.string().url(),
  commitExplorerUrl: z.string().url(),
  groth16ProofBytes: z.literal(256),
  spentNullifierHashes: z.array(z.string().regex(/^[0-9a-f]{64}$/)),
  spentNullifierCount: z.number().int().nonnegative(),
  leakedSalaryBytes: z.literal(0),
  kycEnforced: z.literal(true),
  cancelledAt: z.string().nullable().default(null),
  cancelExplorerUrl: z.string().url().nullable().default(null),
  refundExplorerUrl: z.string().url().nullable().default(null),
  refundAmountStroops: StroopsIntegerSchema.nullable().default(null),
  refundStatus: z.enum(["none", "pending", "refunded", "failed"]).default("none"),
});
export type PublicPane = z.infer<typeof PublicPaneSchema>;

export const PrivateVaultClaimSchema = z.object({
  invoiceId: z.string(),
  recipientLabel: z.string(),
  amountUsdc: z.string(),
  amountUsdcStroops: StroopsIntegerSchema,
  kycVerifiedFlag: z.literal(1),
  claimed: z.boolean(),
});
export type PrivateVaultClaim = z.infer<typeof PrivateVaultClaimSchema>;

export const PrivateVaultPaneSchema = z.object({
  syncStatus: z.string(),
  claims: z.array(PrivateVaultClaimSchema),
  invoiceIds: z.array(z.string()),
});
export type PrivateVaultPane = z.infer<typeof PrivateVaultPaneSchema>;

export const CustodyLayerSchema = z.object({
  order: z.string(),
  name: z.string(),
  role: z.string(),
  neverSees: z.string(),
});
export type CustodyLayer = z.infer<typeof CustodyLayerSchema>;

export const ContractLinksSchema = z.object({
  network: z.literal("testnet"),
  verifierContractId: z.string().nullable(),
  verifierExplorerUrl: z.string().url().nullable(),
  escrowContractId: z.string().nullable(),
  escrowExplorerUrl: z.string().url().nullable(),
});
export type ContractLinks = z.infer<typeof ContractLinksSchema>;

export const PrivacyExplorerResponseSchema = z.object({
  organization: OrganizationSchema,
  batches: z.array(PrivacyBatchOptionSchema),
  selectedBatchId: z.string().nullable(),
  publicPane: PublicPaneSchema.nullable(),
  privateVault: PrivateVaultPaneSchema.nullable(),
  contractLinks: ContractLinksSchema,
  custodyLayers: z.array(CustodyLayerSchema),
  attestationUrl: z.string().nullable(),
});
export type PrivacyExplorerResponse = z.infer<typeof PrivacyExplorerResponseSchema>;

export const PrivacyErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.string()).optional(),
  }),
});
