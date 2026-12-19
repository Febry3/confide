import { getConfig } from "../config";
import { validateAuditItems, countAnomalies } from "../audit/validator";
import type { ExtractedPayoutItem } from "../audit/schema";
import {
  FxQuoteResponseSchema,
  SolvencyResultSchema,
} from "./schema";
import type { FxError, FxQuoteResponse, SolvencyResult } from "./schema";
import {
  convertToStroops,
  formatStroops,
  numberToDecimalString,
  verifySolvency,
} from "./math";
import { getReflectorAdapter } from "./reflector-adapter";
import type { ReflectorOracleAdapter } from "./reflector-adapter";

export class FxDomainError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: string[];
  readonly solvency?: SolvencyResult;

  constructor(
    code: string,
    message: string,
    status = 400,
    details: string[] = [],
    solvency?: SolvencyResult,
  ) {
    super(message);
    this.name = "FxDomainError";
    this.code = code;
    this.status = status;
    this.details = details;
    this.solvency = solvency;
  }
}

export function assertItemsReadyForPricing(items: readonly ExtractedPayoutItem[]): void {
  const config = getConfig();
  const audited = validateAuditItems(items, { policyCapUsd: config.ai.policyCapUsd });
  const counts = countAnomalies(audited);
  if (counts.hasBlockingErrors) {
    const details = audited.flatMap((item) =>
      item.anomalies
        .filter((anomaly) => anomaly.severity === "error")
        .map((anomaly) => `${item.id}: ${anomaly.code} — ${anomaly.message}`),
    );
    throw new FxDomainError(
      "BLOCKING_ANOMALIES",
      "Resolve all blocking audit errors before FX pricing",
      400,
      details,
    );
  }
}

export async function quoteBatch(
  items: readonly ExtractedPayoutItem[],
  adapter: ReflectorOracleAdapter = getReflectorAdapter(),
): Promise<FxQuoteResponse> {
  assertItemsReadyForPricing(items);
  const config = getConfig();
  const maxAgeSeconds = config.reflector.maxAgeSeconds;
  const now = Math.floor(Date.now() / 1000);
  const quotes = [];
  const errors: FxError[] = [];

  for (const item of items) {
    let oracleQuote;
    try {
      oracleQuote = await adapter.getRate(item.localCurrency);
    } catch (error) {
      errors.push({
        id: item.id,
        localCurrency: item.localCurrency,
        code: "QUOTE_UNAVAILABLE",
        message: `Oracle error for ${item.localCurrency}: ${error instanceof Error ? error.message : "unknown error"}`,
      });
      continue;
    }
    if (!oracleQuote) {
      errors.push({
        id: item.id,
        localCurrency: item.localCurrency,
        code: "QUOTE_UNAVAILABLE",
        message: `No Reflector quote available for ${item.localCurrency}`,
      });
      continue;
    }
    const ageSeconds = Math.max(0, now - oracleQuote.timestamp);
    const stale = ageSeconds > maxAgeSeconds;
    const amountUsdcStroops = convertToStroops(
      numberToDecimalString(item.localAmount),
      oracleQuote.rate,
    );
    quotes.push({
      id: item.id,
      recipientLabel: item.recipientLabel,
      ...(item.recipientEmail ? { recipientEmail: item.recipientEmail } : {}),
      localCurrency: item.localCurrency,
      localAmount: item.localAmount,
      rate: oracleQuote.rate,
      amountUsdcStroops: amountUsdcStroops.toString(),
      amountUsdc: formatStroops(amountUsdcStroops),
      timestamp: oracleQuote.timestamp,
      ageSeconds,
      stale,
      oracle: oracleQuote.oracle,
    });
    if (stale) {
      errors.push({
        id: item.id,
        localCurrency: item.localCurrency,
        code: "QUOTE_STALE",
        message: `Oracle quote for ${item.localCurrency} is stale (${ageSeconds}s old, max ${maxAgeSeconds}s)`,
      });
    }
  }

  const totalStroops = quotes.reduce(
    (total, quote) => total + BigInt(quote.amountUsdcStroops),
    0n,
  );
  const solvency = verifySolvency(
    quotes.map((quote) => quote.amountUsdcStroops),
    totalStroops.toString(),
  );
  return FxQuoteResponseSchema.parse({
    quotes,
    totalUsdcStroops: totalStroops.toString(),
    totalUsdc: formatStroops(totalStroops),
    solvency,
    valid: errors.length === 0 && quotes.length === items.length && solvency.balanced,
    errors,
    oracle: {
      adapter: adapter.name,
      maxAgeSeconds,
      fetchedAt: now,
    },
  });
}

export function checkSolvency(
  leafAmountsStroops: readonly string[],
  fundingTotalStroops: string,
): SolvencyResult {
  return SolvencyResultSchema.parse(
    verifySolvency(leafAmountsStroops, fundingTotalStroops),
  );
}

export function enforceSolvency(
  leafAmountsStroops: readonly string[],
  fundingTotalStroops: string,
): SolvencyResult {
  const result = checkSolvency(leafAmountsStroops, fundingTotalStroops);
  if (!result.balanced) {
    throw new FxDomainError(
      "SOLVENCY_MISMATCH",
      `Batch funding ${result.fundingTotalStroops} stroops does not equal leaf sum ${result.leafSumStroops} stroops`,
      422,
      [`difference: ${result.differenceStroops} stroops`],
      result,
    );
  }
  return result;
}
