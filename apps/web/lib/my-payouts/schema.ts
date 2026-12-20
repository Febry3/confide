import { z } from "zod";

export const LocalPayoutSchema = z.object({
  id: z.string().min(1),
  batchId: z.string().min(1),
  invoiceId: z.string().min(1),
  recipientLabel: z.string(),
  amountUsdc: z.string(),
  amountUsdcStroops: z.string().regex(/^\d+$/),
  claimedAt: z.string(),
  payoutTxHash: z.string(),
  payoutExplorerUrl: z.string().url(),
});
export type LocalPayout = z.infer<typeof LocalPayoutSchema>;

export const LocalPayoutHistorySchema = z.array(LocalPayoutSchema);

export const LOCAL_PAYOUTS_STORAGE_KEY = "confide:my-payouts:v1";
