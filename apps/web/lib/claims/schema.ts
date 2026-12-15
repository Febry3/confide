import { z } from "zod";
import { Groth16ProofSchema, PublicSignalsSchema } from "@payroll/zk-compliance";
import { StroopsIntegerSchema } from "../fx/schema";

export const ClaimSubmitRequestSchema = z
  .object({
    batchId: z.string().min(1),
    recipientAddress: z.string().min(1),
    proof: Groth16ProofSchema,
    publicSignals: PublicSignalsSchema,
  })
  .strict();

export const ClaimSubmitResponseSchema = z.object({
  status: z.literal("claimed"),
  batchId: z.string(),
  merkleRoot: z.string(),
  nullifierHash: z.string(),
  recipientAddress: z.string(),
  recipientField: z.string(),
  amountUsdcStroops: StroopsIntegerSchema,
  amountUsdc: z.string(),
  releasedAmountStroops: StroopsIntegerSchema,
  payoutTxHash: z.string(),
  payoutExplorerUrl: z.string().url(),
  escrowContractId: z.string(),
});

export const ClaimStatusResponseSchema = z.object({
  used: z.boolean(),
});

export const ClaimErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
});

export type ClaimSubmitRequest = z.infer<typeof ClaimSubmitRequestSchema>;
export type ClaimSubmitResponse = z.infer<typeof ClaimSubmitResponseSchema>;
export type ClaimErrorResponse = z.infer<typeof ClaimErrorResponseSchema>;
