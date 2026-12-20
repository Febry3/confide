import { getDb } from "../db/client";
import { getOrganizationById } from "../auth/service";
import { findPayeeByEmail, findPayeeById } from "../db/repositories/payees";
import { parseDecimal } from "../fx/math";
import { defaultTaxProfileForPayeeType, indonesianPph21Estimator } from "./pph21";
import { DraftTaxSummarySchema } from "./schema";
import type { DraftTaxPayeeEstimate, DraftTaxSummary } from "./schema";
import type { DraftPayoutItem } from "../drafts/schema";

function sumFixed2(values: readonly string[]): string {
  let maxFractionLength = 0;
  const fractions = values.map((value) => {
    const parsed = parseDecimal(value);
    const length = parsed.denominator.toString().length - 1;
    if (length > maxFractionLength) maxFractionLength = length;
    return parsed;
  });
  const scale = 10n ** BigInt(maxFractionLength);
  let total = 0n;
  for (const fraction of fractions) {
    total += fraction.numerator * (scale / fraction.denominator);
  }
  if (scale === 1n) return `${total.toString()}.00`;
  const scaledToCents = (total * 100n) / scale;
  const whole = scaledToCents / 100n;
  const cents = (scaledToCents % 100n).toString().padStart(2, "0");
  return `${total < 0n ? "-" : ""}${whole.toString()}.${cents}`;
}

export async function applyTaxEstimatorToItems(
  orgId: string,
  items: readonly DraftPayoutItem[],
): Promise<{ items: DraftPayoutItem[]; taxSummary: DraftTaxSummary | null }> {
  const organization = await getOrganizationById(orgId);
  if (!organization?.taxEstimatorEnabled) {
    return { items: items.map((item) => ({ ...item })), taxSummary: null };
  }
  const db = await getDb();
  const transformed: DraftPayoutItem[] = [];
  const payeeSummaries: DraftTaxPayeeEstimate[] = [];
  let estimatorSource = "";
  for (const item of items) {
    let payee = item.payeeId ? await findPayeeById(db, orgId, item.payeeId) : null;
    if (!payee && item.id.startsWith("PAY-")) {
      payee = await findPayeeById(db, orgId, item.id.slice("PAY-".length));
    }
    if (!payee && item.recipientEmail) {
      payee = await findPayeeByEmail(db, orgId, item.recipientEmail);
    }
    const profile = payee?.taxProfile ?? defaultTaxProfileForPayeeType(payee?.type);
    const grossAmount = Number.isFinite(item.localAmount)
      ? item.localAmount.toFixed(2)
      : "0.00";
    const estimate = indonesianPph21Estimator.estimate({
      grossAmount,
      profile,
      currency: item.localCurrency,
    });
    estimatorSource = estimate.source;
    transformed.push({
      ...item,
      ...(payee ? { payeeId: payee.id } : {}),
      localAmount: Number(estimate.netLocalAmount),
      grossLocalAmount: Number(estimate.grossLocalAmount),
      taxWithheldLocalAmount: Number(estimate.withheldLocalAmount),
      taxCategory: estimate.category,
      taxBasis: estimate.basis,
    });
    payeeSummaries.push({
      itemId: item.id,
      recipientLabel: item.recipientLabel,
      category: estimate.category,
      basis: estimate.basis,
      source: estimate.source,
      grossLocalAmount: estimate.grossLocalAmount,
      withheldLocalAmount: estimate.withheldLocalAmount,
      netLocalAmount: estimate.netLocalAmount,
      effectiveRatePercent: estimate.effectiveRatePercent,
    });
  }
  if (transformed.length === 0) {
    return { items: transformed, taxSummary: null };
  }
  const summary = DraftTaxSummarySchema.parse({
    isEstimate: true,
    estimator: "PPh 21 (Indonesia) — estimate only",
    basis:
      "Advisory gross-to-net estimate using monthly TER / freelancer DPP rules; net becomes the payout leaf, withheld is an off-chain tax liability only and is never filed, remitted, sent on-chain or sent to Fystack.",
    source: estimatorSource,
    currency: transformed[0]?.localCurrency.toUpperCase() ?? "IDR",
    totalGrossLocalAmount: sumFixed2(payeeSummaries.map((entry) => entry.grossLocalAmount)),
    totalWithheldLocalAmount: sumFixed2(payeeSummaries.map((entry) => entry.withheldLocalAmount)),
    totalNetLocalAmount: sumFixed2(payeeSummaries.map((entry) => entry.netLocalAmount)),
    payees: payeeSummaries,
  });
  return { items: transformed, taxSummary: summary };
}
