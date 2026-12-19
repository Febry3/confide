import { z } from "zod";
import { SolvencyResultSchema, StroopsIntegerSchema } from "../fx/schema";

export const NonNegativeStroopsSchema = StroopsIntegerSchema.refine(
  (value) => BigInt(value) >= 0n,
  "Must be a non-negative integer stroops string",
);

export const FystackTransferStatusSchema = z.enum([
  "PENDING_APPROVAL",
  "QUEUED",
  "FUNDING_GAS",
  "PROCESSING",
  "EXECUTED",
  "FAILED",
  "CANCELLED",
]);

export type FystackTransferStatus = z.infer<typeof FystackTransferStatusSchema>;

export function isTerminalTransferStatus(status: FystackTransferStatus): boolean {
  switch (status) {
    case "PENDING_APPROVAL":
    case "QUEUED":
    case "FUNDING_GAS":
    case "PROCESSING":
      return false;
    case "EXECUTED":
    case "FAILED":
    case "CANCELLED":
      return true;
  }
}

export function isFailedTransferStatus(status: FystackTransferStatus): boolean {
  switch (status) {
    case "PENDING_APPROVAL":
    case "QUEUED":
    case "FUNDING_GAS":
    case "PROCESSING":
    case "EXECUTED":
      return false;
    case "FAILED":
    case "CANCELLED":
      return true;
  }
}

export function assertNever(value: never): never {
  throw new Error(`Unhandled discriminated union value: ${String(value)}`);
}

export const StellarAddressSchema = z.string().regex(/^G[A-Z2-7]{55}$/, "Expected a Stellar G... address");

export const TreasuryWalletSummarySchema = z.object({
  adapter: z.string(),
  walletId: z.string(),
  stellarAddress: StellarAddressSchema,
  xlmBalanceStroops: NonNegativeStroopsSchema,
  usdcBalanceStroops: NonNegativeStroopsSchema,
  usdcBalance: z.string(),
  usdcTrustlineActive: z.boolean(),
  network: z.literal("testnet"),
});
export type TreasuryWalletSummary = z.infer<typeof TreasuryWalletSummarySchema>;

export const StoredTreasuryWalletSchema = z.object({
  walletId: z.string(),
  stellarAddress: StellarAddressSchema,
  provisionedAt: z.string(),
});
export type StoredTreasuryWallet = z.infer<typeof StoredTreasuryWalletSchema>;

export const StubTransferBehaviorSchema = z.enum(["auto", "pending", "fail", "cancel"]);
export type StubTransferBehavior = z.infer<typeof StubTransferBehaviorSchema>;

export const StubTreasuryStateSchema = z.object({
  xlmBalanceStroops: NonNegativeStroopsSchema.default("100000000000"),
  usdcBalanceStroops: NonNegativeStroopsSchema.default("500000000000"),
  usdcTrustlineActive: z.boolean().default(true),
  transferBehavior: StubTransferBehaviorSchema.default("auto"),
  pendingPollsBeforeExecuted: z.number().int().min(1).max(10).default(1),
});
export type StubTreasuryState = z.infer<typeof StubTreasuryStateSchema>;

export const DEFAULT_STUB_TREASURY_STATE: StubTreasuryState = {
  xlmBalanceStroops: "100000000000",
  usdcBalanceStroops: "500000000000",
  usdcTrustlineActive: true,
  transferBehavior: "auto",
  pendingPollsBeforeExecuted: 1,
};

export const FystackTransferRecordSchema = z.object({
  adapter: z.string(),
  walletId: z.string(),
  transferId: z.string(),
  idempotencyKey: z.string().uuid(),
  status: FystackTransferStatusSchema,
  amountStroops: NonNegativeStroopsSchema,
  assetId: z.string(),
  destinationAddress: z.string(),
  batchRef: z.string(),
  txHash: z.string().nullable(),
  explorerUrl: z.string().url().nullable(),
  failureReason: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type FystackTransferRecord = z.infer<typeof FystackTransferRecordSchema>;

export const FystackStoreStateSchema = z.object({
  wallet: StoredTreasuryWalletSchema.nullable().default(null),
  stub: StubTreasuryStateSchema.default(DEFAULT_STUB_TREASURY_STATE),
  transfers: z.record(z.string(), FystackTransferRecordSchema).default({}),
  stubTransferPolls: z.record(z.string(), z.number().int().nonnegative()).default({}),
});
export type FystackStoreState = z.infer<typeof FystackStoreStateSchema>;

export function createEmptyFystackStoreState(): FystackStoreState {
  return FystackStoreStateSchema.parse({});
}

export const StubStateUpdateSchema = z.object({
  reset: z.boolean().optional(),
  xlmBalanceStroops: NonNegativeStroopsSchema.optional(),
  usdcBalanceStroops: NonNegativeStroopsSchema.optional(),
  usdcTrustlineActive: z.boolean().optional(),
  transferBehavior: StubTransferBehaviorSchema.optional(),
  pendingPollsBeforeExecuted: z.number().int().min(1).max(10).optional(),
});
export type StubStateUpdate = z.infer<typeof StubStateUpdateSchema>;

export const TreasuryErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.string()).optional(),
  }),
});

export const StubStateResponseSchema = z.object({
  adapter: z.literal("stub-fystack-mpc-treasury"),
  environment: z.literal("sandbox"),
  network: z.literal("testnet"),
  walletProvisioned: z.boolean(),
  stub: StubTreasuryStateSchema,
});
export type StubStateResponse = z.infer<typeof StubStateResponseSchema>;

export const TreasurySolvencyCoverageSchema = z.object({
  treasurySufficient: z.boolean(),
  treasuryUsdcStroops: NonNegativeStroopsSchema,
  shortfallStroops: NonNegativeStroopsSchema,
  treasuryTrustlineActive: z.boolean(),
  treasuryWalletId: z.string(),
  treasuryStellarAddress: StellarAddressSchema,
  treasuryAdapter: z.string(),
});
export type TreasurySolvencyCoverage = z.infer<typeof TreasurySolvencyCoverageSchema>;

export const SolvencyCheckResponseSchema = z.object({
  solvency: SolvencyResultSchema,
  treasury: TreasuryWalletSummarySchema,
});
export type SolvencyCheckResponse = z.infer<typeof SolvencyCheckResponseSchema>;
