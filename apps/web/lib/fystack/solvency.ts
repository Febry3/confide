import { TreasurySolvencyCoverageSchema } from "./schema";
import type { TreasurySolvencyCoverage, TreasuryWalletSummary } from "./schema";

/**
 * Evaluates the exact-integer treasury coverage invariant:
 * `usdcBalanceStroops >= fundingTotalStroops` AND an active USDC trustline.
 */
export function evaluateTreasuryCoverage(
  wallet: TreasuryWalletSummary,
  fundingTotalStroops: string,
): TreasurySolvencyCoverage {
  const funding = BigInt(fundingTotalStroops);
  const balance = BigInt(wallet.usdcBalanceStroops);
  const shortfall = funding > balance ? funding - balance : 0n;
  const balanceCovers = balance >= funding;
  return TreasurySolvencyCoverageSchema.parse({
    treasurySufficient: wallet.usdcTrustlineActive && balanceCovers,
    treasuryUsdcStroops: wallet.usdcBalanceStroops,
    shortfallStroops: shortfall.toString(),
    treasuryTrustlineActive: wallet.usdcTrustlineActive,
    treasuryWalletId: wallet.walletId,
    treasuryStellarAddress: wallet.stellarAddress,
    treasuryAdapter: wallet.adapter,
  });
}
