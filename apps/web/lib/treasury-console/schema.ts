import { z } from "zod";
import { OrganizationSchema } from "../auth/schema";
import { TreasuryWalletSummarySchema } from "../fystack/schema";
import { StroopsIntegerSchema } from "../fx/schema";

export const FundingTransferLedgerItemSchema = z.object({
  batchId: z.string(),
  batchStatus: z.enum(["locked", "pending"]),
  transferId: z.string(),
  idempotencyKey: z.string(),
  amountStroops: StroopsIntegerSchema,
  amountUsdc: z.string(),
  status: z.string(),
  txHash: z.string().nullable(),
  explorerUrl: z.string().url().nullable(),
  destinationAddress: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type FundingTransferLedgerItem = z.infer<typeof FundingTransferLedgerItemSchema>;

export const TreasuryConsoleResponseSchema = z.object({
  organization: OrganizationSchema,
  wallet: TreasuryWalletSummarySchema.nullable(),
  transfers: z.array(FundingTransferLedgerItemSchema),
});
export type TreasuryConsoleResponse = z.infer<typeof TreasuryConsoleResponseSchema>;

export const TreasuryConsoleErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.string()).optional(),
  }),
});
