import type {
  Anomaly,
  AuditedPayoutItem,
  ExtractedPayoutItem,
} from "./schema";
import { AuditedPayoutItemSchema } from "./schema";

export type DeterministicAuditOptions = {
  policyCapUsd: number;
};

const INDICATIVE_USD_RATES: Readonly<Record<string, number>> = {
  USD: 1,
  USDC: 1,
  CLP: 0.00105,
  TRY: 0.029,
  IDR: 0.000063,
  EUR: 1.08,
  BRL: 0.19,
  ARS: 0.0009,
  MXN: 0.055,
};

export function indicativeUsdValue(localCurrency: string, localAmount: number): number {
  const rate = INDICATIVE_USD_RATES[localCurrency.toUpperCase()] ?? 1;
  return localAmount * rate;
}

function amountsEqual(left: number, right: number): boolean {
  return Math.round(left * 100) === Math.round(right * 100);
}

export function validateAuditItems(
  items: readonly ExtractedPayoutItem[],
  options: DeterministicAuditOptions,
): AuditedPayoutItem[] {
  const idCounts = new Map<string, number>();
  for (const item of items) {
    const normalized = item.id.trim().toUpperCase();
    idCounts.set(normalized, (idCounts.get(normalized) ?? 0) + 1);
  }

  return items.map((item) => {
    const anomalies: Anomaly[] = [];
    const normalizedId = item.id.trim().toUpperCase();

    if ((idCounts.get(normalizedId) ?? 0) > 1) {
      anomalies.push({
        severity: "error",
        code: "DUPLICATE_INVOICE",
        message: `Invoice ID ${item.id} appears more than once in this batch`,
      });
    }

    if (item.lineItems && item.lineItems.length > 0) {
      const lineTotal = item.lineItems.reduce((sum, line) => sum + line.amount, 0);
      if (!amountsEqual(lineTotal, item.localAmount)) {
        anomalies.push({
          severity: "error",
          code: "MATH_MISMATCH",
          message: `Line items total ${lineTotal} ${item.localCurrency} does not match invoice amount ${item.localAmount} ${item.localCurrency}`,
        });
      }
    }

    if (!item.kycVerified || !item.taxId || item.taxId.trim() === "") {
      anomalies.push({
        severity: "error",
        code: "MISSING_KYC",
        message: !item.kycVerified
          ? `Recipient ${item.recipientLabel} is missing KYC verification`
          : `Recipient ${item.recipientLabel} is missing tax/KYC metadata`,
      });
    }

    const estimatedUsd = indicativeUsdValue(item.localCurrency, item.localAmount);
    if (estimatedUsd > options.policyCapUsd) {
      anomalies.push({
        severity: "warning",
        code: "CAP_EXCEEDED",
        message: `Estimated payout of $${estimatedUsd.toFixed(2)} exceeds policy cap of $${options.policyCapUsd.toFixed(2)}`,
      });
    }

    return AuditedPayoutItemSchema.parse({
      ...item,
      anomalies,
    });
  });
}

export function countAnomalies(items: readonly AuditedPayoutItem[]): {
  errors: number;
  warnings: number;
  hasBlockingErrors: boolean;
} {
  let errors = 0;
  let warnings = 0;
  for (const item of items) {
    for (const anomaly of item.anomalies) {
      if (anomaly.severity === "error") errors += 1;
      else warnings += 1;
    }
  }
  return { errors, warnings, hasBlockingErrors: errors > 0 };
}

export function hasVerifiedLeafEligibility(items: readonly AuditedPayoutItem[]): boolean {
  return (
    items.length > 0 &&
    items.every(
      (item) =>
        item.kycVerified &&
        Boolean(item.taxId && item.taxId.trim() !== "") &&
        !item.anomalies.some(
          (anomaly) =>
            anomaly.severity === "error" ||
            anomaly.code === "MISSING_KYC" ||
            anomaly.code === "DUPLICATE_INVOICE" ||
            anomaly.code === "MATH_MISMATCH",
        ),
    )
  );
}
