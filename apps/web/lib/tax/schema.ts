import { z } from "zod";

export const TaxCategorySchema = z.enum([
  "TER_CATEGORY_A",
  "TER_CATEGORY_B",
  "TER_CATEGORY_C",
  "FREELANCER_50DPP",
  "NON_RESIDENT_20_PERCENT",
]);
export type TaxCategory = z.infer<typeof TaxCategorySchema>;

export const TaxEstimateSchema = z.object({
  isEstimate: z.literal(true),
  estimator: z.literal("PPh 21 (Indonesia) — estimate only"),
  category: TaxCategorySchema,
  basis: z.string(),
  source: z.string(),
  currency: z.string(),
  grossLocalAmount: z.string().regex(/^\d+\.\d{2}$/),
  withheldLocalAmount: z.string().regex(/^\d+\.\d{2}$/),
  netLocalAmount: z.string().regex(/^\d+\.\d{2}$/),
  effectiveRatePercent: z.number().nonnegative(),
});
export type TaxEstimate = z.infer<typeof TaxEstimateSchema>;

export const DraftTaxPayeeEstimateSchema = z.object({
  itemId: z.string(),
  recipientLabel: z.string(),
  category: TaxCategorySchema,
  basis: z.string(),
  source: z.string(),
  grossLocalAmount: z.string(),
  withheldLocalAmount: z.string(),
  netLocalAmount: z.string(),
  effectiveRatePercent: z.number().nonnegative(),
});
export type DraftTaxPayeeEstimate = z.infer<typeof DraftTaxPayeeEstimateSchema>;

export const DraftTaxSummarySchema = z.object({
  isEstimate: z.literal(true),
  estimator: z.literal("PPh 21 (Indonesia) — estimate only"),
  basis: z.string(),
  source: z.string(),
  currency: z.string(),
  totalGrossLocalAmount: z.string(),
  totalWithheldLocalAmount: z.string(),
  totalNetLocalAmount: z.string(),
  payees: z.array(DraftTaxPayeeEstimateSchema),
});
export type DraftTaxSummary = z.infer<typeof DraftTaxSummarySchema>;

export const TaxEstimatorSettingsSchema = z.object({
  enabled: z.boolean(),
});
