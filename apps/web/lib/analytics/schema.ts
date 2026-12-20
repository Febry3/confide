import { z } from "zod";
import { OrganizationSchema } from "../auth/schema";
import { StroopsIntegerSchema } from "../fx/schema";

export const CurrencySpendSchema = z.object({
  currency: z.string(),
  localAmount: z.string(),
  totalUsdcStroops: StroopsIntegerSchema,
  totalUsdc: z.string(),
  batchCount: z.number().int().nonnegative(),
});
export type CurrencySpend = z.infer<typeof CurrencySpendSchema>;

export const MonthlySpendSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  totalUsdcStroops: StroopsIntegerSchema,
  totalUsdc: z.string(),
  batchCount: z.number().int().nonnegative(),
  momChangeStroops: StroopsIntegerSchema,
  momChangePercent: z.number().nullable(),
});
export type MonthlySpend = z.infer<typeof MonthlySpendSchema>;

export const AnomalyCountSchema = z.object({
  code: z.string(),
  count: z.number().int().nonnegative(),
});
export type AnomalyCount = z.infer<typeof AnomalyCountSchema>;

export const AnomaliesOverTimeSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  total: z.number().int().nonnegative(),
  byCode: z.array(AnomalyCountSchema),
});
export type AnomaliesOverTime = z.infer<typeof AnomaliesOverTimeSchema>;

export const BatchClaimAnalyticsSchema = z.object({
  batchId: z.string(),
  createdAt: z.string(),
  totalUsdcStroops: StroopsIntegerSchema,
  totalUsdc: z.string(),
  totalClaims: z.number().int().nonnegative(),
  claimedClaims: z.number().int().nonnegative(),
  claimedStroops: StroopsIntegerSchema,
  unclaimedStroops: StroopsIntegerSchema,
  unclaimedUsdc: z.string(),
  claimRatePercent: z.number().min(0).max(100),
  averageTimeToClaimSeconds: z.number().int().nonnegative().nullable(),
});
export type BatchClaimAnalytics = z.infer<typeof BatchClaimAnalyticsSchema>;

export const PayrollAnalyticsSchema = z.object({
  organization: OrganizationSchema,
  generatedAt: z.string(),
  emptyState: z.boolean(),
  totals: z.object({
    totalCommittedStroops: StroopsIntegerSchema,
    totalCommittedUsdc: z.string(),
    totalBatches: z.number().int().nonnegative(),
    pendingBatches: z.number().int().nonnegative(),
    payeesPaid: z.number().int().nonnegative(),
    totalClaims: z.number().int().nonnegative(),
    claimedClaims: z.number().int().nonnegative(),
    claimRatePercent: z.number().min(0).max(100),
    averageTimeToClaimSeconds: z.number().int().nonnegative().nullable(),
    unclaimedStroops: StroopsIntegerSchema,
    unclaimedUsdc: z.string(),
    anomalies: z.object({
      total: z.number().int().nonnegative(),
      errorCount: z.number().int().nonnegative(),
      warningCount: z.number().int().nonnegative(),
      byCode: z.array(AnomalyCountSchema),
    }),
  }),
  spendByCurrency: z.array(CurrencySpendSchema),
  monthly: z.array(MonthlySpendSchema),
  anomaliesOverTime: z.array(AnomaliesOverTimeSchema),
  batches: z.array(BatchClaimAnalyticsSchema),
});
export type PayrollAnalytics = z.infer<typeof PayrollAnalyticsSchema>;

export const AnalyticsErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.string()).optional(),
  }),
});
export type AnalyticsErrorResponse = z.infer<typeof AnalyticsErrorResponseSchema>;
