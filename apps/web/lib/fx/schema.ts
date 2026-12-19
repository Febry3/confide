import { z } from "zod";
import { ExtractedPayoutItemSchema } from "../audit/schema";

export const StroopsIntegerSchema = z
  .string()
  .regex(/^-?\d+$/, "Must be an integer string representing stroops");

export const FxQuoteRequestSchema = z.object({
  items: z.array(ExtractedPayoutItemSchema).min(1).max(500),
});

export const SolvencyRequestSchema = z.object({
  items: z.array(ExtractedPayoutItemSchema).min(1).max(500),
  fundingTotalStroops: StroopsIntegerSchema,
});

export const FxQuoteItemSchema = z.object({
  id: z.string(),
  recipientLabel: z.string(),
  recipientEmail: z.string().email().optional(),
  localCurrency: z.string(),
  localAmount: z.number(),
  rate: z.string(),
  amountUsdcStroops: StroopsIntegerSchema,
  amountUsdc: z.string(),
  timestamp: z.number().int().nonnegative(),
  ageSeconds: z.number().int(),
  stale: z.boolean(),
  oracle: z.string(),
});

export const SolvencyResultSchema = z.object({
  balanced: z.boolean(),
  leafSumStroops: StroopsIntegerSchema,
  fundingTotalStroops: StroopsIntegerSchema,
  differenceStroops: StroopsIntegerSchema,
  treasurySufficient: z.boolean().optional(),
  treasuryUsdcStroops: StroopsIntegerSchema.optional(),
  shortfallStroops: StroopsIntegerSchema.optional(),
  treasuryTrustlineActive: z.boolean().optional(),
  treasuryWalletId: z.string().optional(),
  treasuryStellarAddress: z.string().optional(),
  treasuryAdapter: z.string().optional(),
});

export const FxErrorSchema = z.object({
  id: z.string().optional(),
  localCurrency: z.string().optional(),
  code: z.enum(["QUOTE_UNAVAILABLE", "QUOTE_STALE"]),
  message: z.string(),
});

export const FxQuoteResponseSchema = z.object({
  quotes: z.array(FxQuoteItemSchema),
  totalUsdcStroops: StroopsIntegerSchema,
  totalUsdc: z.string(),
  solvency: SolvencyResultSchema,
  valid: z.boolean(),
  errors: z.array(FxErrorSchema),
  oracle: z.object({
    adapter: z.string(),
    maxAgeSeconds: z.number().int().positive(),
    fetchedAt: z.number().int().nonnegative(),
  }),
});

export const FxErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.string()).optional(),
    solvency: SolvencyResultSchema.optional(),
  }),
});

export type FxQuoteRequest = z.infer<typeof FxQuoteRequestSchema>;
export type SolvencyRequest = z.infer<typeof SolvencyRequestSchema>;
export type FxQuoteItem = z.infer<typeof FxQuoteItemSchema>;
export type FxError = z.infer<typeof FxErrorSchema>;
export type FxQuoteResponse = z.infer<typeof FxQuoteResponseSchema>;
export type SolvencyResult = z.infer<typeof SolvencyResultSchema>;
