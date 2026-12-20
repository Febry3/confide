import { getDb } from "../db/client";
import { getBatchesByOrg, getPendingBatchesByOrg } from "../db/repositories/batches";
import { findSpentNullifierTimestamps } from "../db/repositories/batches";
import { listDraftsForOrg } from "../db/repositories/drafts";
import { getOrganizationById, getDemoOrganization } from "../auth/service";
import type { Organization } from "../auth/schema";
import type { StoredBatch } from "../batches/schema";
import { getBatchClaimNullifiers } from "../batches/nullifier";
import { formatStroops, parseDecimal } from "../fx/math";
import { PayrollAnalyticsSchema } from "./schema";
import type {
  AnomalyCount,
  BatchClaimAnalytics,
  CurrencySpend,
  MonthlySpend,
  PayrollAnalytics,
} from "./schema";

export class AnalyticsDomainError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: string[];

  constructor(code: string, message: string, status = 400, details: string[] = []) {
    super(message);
    this.name = "AnalyticsDomainError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

function formatFraction(numerator: bigint, denominator: bigint): string {
  if (denominator === 1n) return numerator.toString();
  const negative = numerator < 0n;
  const absolute = negative ? -numerator : numerator;
  const whole = absolute / denominator;
  let remainder = absolute % denominator;
  const digits: string[] = [];
  while (remainder > 0n && digits.length < 12) {
    remainder *= 10n;
    digits.push((remainder / denominator).toString());
    remainder %= denominator;
  }
  const fraction = digits.join("").replace(/0+$/, "");
  return `${negative ? "-" : ""}${whole.toString()}${fraction ? `.${fraction}` : ""}`;
}

export function sumDecimalStrings(values: readonly string[]): string {
  if (values.length === 0) return "0";
  const fractions = values.map((value) => parseDecimal(value));
  let maxLength = 0;
  for (const fraction of fractions) {
    const length = fraction.denominator.toString().length - 1;
    if (length > maxLength) maxLength = length;
  }
  const scale = 10n ** BigInt(maxLength);
  let total = 0n;
  for (const fraction of fractions) {
    const multiplier = scale / fraction.denominator;
    total += fraction.numerator * multiplier;
  }
  return formatFraction(total, scale);
}

function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function parseDateRange(input: { from?: string; to?: string }): {
  from?: Date;
  to?: Date;
} {
  const parseDate = (value: string, endOfDay: boolean): Date => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new AnalyticsDomainError(
        "VALIDATION_FAILED",
        "Dates must use YYYY-MM-DD format",
        400,
      );
    }
    const date = new Date(
      endOfDay ? `${value}T23:59:59.999Z` : `${value}T00:00:00.000Z`,
    );
    if (Number.isNaN(date.getTime())) {
      throw new AnalyticsDomainError("VALIDATION_FAILED", `Invalid date ${value}`, 400);
    }
    return date;
  };
  const from = input.from ? parseDate(input.from, false) : undefined;
  const to = input.to ? parseDate(input.to, true) : undefined;
  if (from && to && from.getTime() > to.getTime()) {
    throw new AnalyticsDomainError("VALIDATION_FAILED", "from date must be before to date", 400);
  }
  return {
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  };
}

export async function computeBatchClaimAnalytics(
  orgId: string,
): Promise<{
  organization: Organization;
  batches: BatchClaimAnalytics[];
  lockedBatches: StoredBatch[];
  claimedNullifiers: Map<string, string>;
  pendingCount: number;
}> {
  const organization = (await getOrganizationById(orgId)) ?? (await getDemoOrganization());
  const db = await getDb();
  const [lockedBatches, pendingBatches] = await Promise.all([
    getBatchesByOrg(db, organization.id),
    getPendingBatchesByOrg(db, organization.id),
  ]);
  const allNullifiers = lockedBatches.flatMap((batch) => getBatchClaimNullifiers(batch));
  const timestamps = await findSpentNullifierTimestamps(db, allNullifiers);
  const batches: BatchClaimAnalytics[] = lockedBatches.map((batch) => {
    const nullifiers = getBatchClaimNullifiers(batch);
    let claimedClaims = 0;
    let claimedStroops = 0n;
    let totalClaimMs = 0n;
    batch.claims.forEach((claim, index) => {
      const nullifier = nullifiers[index];
      if (!nullifier) return;
      const spentAt = timestamps.get(nullifier);
      if (!spentAt) return;
      claimedClaims += 1;
      claimedStroops += BigInt(claim.amountUsdcStroops);
      const batchTime = Date.parse(batch.createdAt);
      const spentTime = Date.parse(spentAt);
      if (Number.isFinite(batchTime) && Number.isFinite(spentTime) && spentTime >= batchTime) {
        totalClaimMs += BigInt(spentTime - batchTime);
      }
    });
    const totalStroops = BigInt(batch.totalUsdcStroops);
    const unclaimedStroops = totalStroops - claimedStroops;
    const totalClaims = batch.claims.length;
    const claimRatePercent =
      totalClaims > 0 ? Math.round((claimedClaims / totalClaims) * 1000) / 10 : 0;
    const averageTimeToClaimSeconds =
      claimedClaims > 0
        ? Math.max(0, Number((totalClaimMs / BigInt(claimedClaims)) / 1000n))
        : null;
    return {
      batchId: batch.batchId,
      createdAt: batch.createdAt,
      totalUsdcStroops: totalStroops.toString(),
      totalUsdc: formatStroops(totalStroops),
      totalClaims,
      claimedClaims,
      claimedStroops: claimedStroops.toString(),
      unclaimedStroops: unclaimedStroops.toString(),
      unclaimedUsdc: formatStroops(unclaimedStroops),
      claimRatePercent,
      averageTimeToClaimSeconds,
    };
  });
  batches.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  return {
    organization,
    batches,
    lockedBatches,
    claimedNullifiers: timestamps,
    pendingCount: pendingBatches.length,
  };
}

export async function getPayrollAnalytics(orgId: string): Promise<PayrollAnalytics> {
  const { organization, batches, lockedBatches, pendingCount } =
    await computeBatchClaimAnalytics(orgId);
  const db = await getDb();
  const drafts = await listDraftsForOrg(db, organization.id);

  let totalCommittedStroops = 0n;
  let totalClaims = 0;
  let claimedClaims = 0;
  let totalUnclaimedStroops = 0n;
  let totalClaimMs = 0n;
  const recipients = new Set<string>();
  const spendMap = new Map<
    string,
    { localAmounts: string[]; stroops: bigint; batchIds: Set<string> }
  >();
  const monthlyMap = new Map<string, { stroops: bigint; batchCount: number }>();

  for (const batch of lockedBatches) {
    const analytics = batches.find((entry) => entry.batchId === batch.batchId);
    if (!analytics) continue;
    const totalStroops = BigInt(batch.totalUsdcStroops);
    totalCommittedStroops += totalStroops;
    totalClaims += analytics.totalClaims;
    claimedClaims += analytics.claimedClaims;
    totalUnclaimedStroops += BigInt(analytics.unclaimedStroops);
    if (analytics.averageTimeToClaimSeconds !== null && analytics.claimedClaims > 0) {
      totalClaimMs += BigInt(analytics.averageTimeToClaimSeconds) * BigInt(analytics.claimedClaims);
    }
    for (const claim of batch.claims) {
      recipients.add(claim.recipientLabel.trim().toLowerCase());
    }
    const month = monthKey(batch.createdAt);
    const monthly = monthlyMap.get(month) ?? { stroops: 0n, batchCount: 0 };
    monthly.stroops += totalStroops;
    monthly.batchCount += 1;
    monthlyMap.set(month, monthly);

    const entries =
      batch.currencyBreakdown && batch.currencyBreakdown.length > 0
        ? batch.currencyBreakdown
        : [
            {
              currency: "USDC",
              localAmount: batch.totalUsdc,
              amountUsdcStroops: batch.totalUsdcStroops,
            },
          ];
    for (const entry of entries) {
      const currency = entry.currency.toUpperCase();
      const current =
        spendMap.get(currency) ?? { localAmounts: [], stroops: 0n, batchIds: new Set<string>() };
      current.localAmounts.push(entry.localAmount);
      current.stroops += BigInt(entry.amountUsdcStroops);
      current.batchIds.add(batch.batchId);
      spendMap.set(currency, current);
    }
  }

  const spendByCurrency: CurrencySpend[] = [...spendMap.entries()]
    .map(([currency, value]) => ({
      currency,
      localAmount: sumDecimalStrings(value.localAmounts),
      totalUsdcStroops: value.stroops.toString(),
      totalUsdc: formatStroops(value.stroops),
      batchCount: value.batchIds.size,
    }))
    .sort((left, right) => left.currency.localeCompare(right.currency));

  const months = [...monthlyMap.keys()].sort();
  let previousStroops = 0n;
  const monthly: MonthlySpend[] = months.map((month) => {
    const entry = monthlyMap.get(month) ?? { stroops: 0n, batchCount: 0 };
    const change = entry.stroops - previousStroops;
    const changePercent =
      previousStroops > 0n
        ? Math.round((Number(change) / Number(previousStroops)) * 1000) / 10
        : null;
    const item: MonthlySpend = {
      month,
      totalUsdcStroops: entry.stroops.toString(),
      totalUsdc: formatStroops(entry.stroops),
      batchCount: entry.batchCount,
      momChangeStroops: change.toString(),
      momChangePercent: changePercent,
    };
    previousStroops = entry.stroops;
    return item;
  });

  let anomalyErrorCount = 0;
  let anomalyWarningCount = 0;
  const anomalyCodeTotals = new Map<string, number>();
  const anomalyMonthly = new Map<string, Map<string, number>>();
  for (const draft of drafts) {
    anomalyErrorCount += draft.auditSummary.errorCount;
    anomalyWarningCount += draft.auditSummary.warningCount;
    const month = monthKey(draft.createdAt);
    const monthMap = anomalyMonthly.get(month) ?? new Map<string, number>();
    for (const [code, count] of Object.entries(draft.auditSummary.anomalyCounts)) {
      anomalyCodeTotals.set(code, (anomalyCodeTotals.get(code) ?? 0) + count);
      monthMap.set(code, (monthMap.get(code) ?? 0) + count);
    }
    anomalyMonthly.set(month, monthMap);
  }
  const anomalyByCode: AnomalyCount[] = [...anomalyCodeTotals.entries()]
    .map(([code, count]) => ({ code, count }))
    .sort((left, right) => right.count - left.count || left.code.localeCompare(right.code));
  const anomaliesOverTime = [...anomalyMonthly.keys()]
    .sort()
    .map((month) => {
      const codeMap = anomalyMonthly.get(month) ?? new Map<string, number>();
      const byCode = [...codeMap.entries()].map(([code, count]) => ({ code, count }));
      const total = byCode.reduce((sum, entry) => sum + entry.count, 0);
      return { month, total, byCode };
    });

  const claimRatePercent =
    totalClaims > 0 ? Math.round((claimedClaims / totalClaims) * 1000) / 10 : 0;
  const averageTimeToClaimSeconds =
    claimedClaims > 0 ? Math.max(0, Number(totalClaimMs / BigInt(claimedClaims) / 1000n)) : null;

  return PayrollAnalyticsSchema.parse({
    organization,
    generatedAt: new Date().toISOString(),
    emptyState: lockedBatches.length === 0 && pendingCount === 0 && drafts.length === 0,
    totals: {
      totalCommittedStroops: totalCommittedStroops.toString(),
      totalCommittedUsdc: formatStroops(totalCommittedStroops),
      totalBatches: lockedBatches.length,
      pendingBatches: pendingCount,
      payeesPaid: recipients.size,
      totalClaims,
      claimedClaims,
      claimRatePercent,
      averageTimeToClaimSeconds,
      unclaimedStroops: totalUnclaimedStroops.toString(),
      unclaimedUsdc: formatStroops(totalUnclaimedStroops),
      anomalies: {
        total: anomalyErrorCount + anomalyWarningCount,
        errorCount: anomalyErrorCount,
        warningCount: anomalyWarningCount,
        byCode: anomalyByCode,
      },
    },
    spendByCurrency,
    monthly,
    anomaliesOverTime,
    batches,
  });
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}

export async function buildAnalyticsCsv(
  orgId: string,
  filter: { batchId?: string; from?: string; to?: string },
): Promise<{ filename: string; csv: string; rowCount: number; scope: string }> {
  const { organization, lockedBatches, batches } = await computeBatchClaimAnalytics(orgId);
  const db = await getDb();
  const drafts = await listDraftsForOrg(db, organization.id);
  let selected = [...lockedBatches];
  let scope = "all";
  if (filter.batchId) {
    selected = selected.filter((batch) => batch.batchId === filter.batchId);
    if (selected.length === 0) {
      throw new AnalyticsDomainError(
        "BATCH_NOT_FOUND",
        `Committed batch ${filter.batchId} was not found for this organization`,
        404,
      );
    }
    scope = "batch";
  } else if (filter.from || filter.to) {
    const { from, to } = parseDateRange({ from: filter.from, to: filter.to });
    selected = selected.filter((batch) => {
      const time = Date.parse(batch.createdAt);
      if (from && time < from.getTime()) return false;
      if (to && time > to.getTime()) return false;
      return true;
    });
    scope = "date-range";
  }
  const selectedIds = new Set(selected.map((batch) => batch.batchId));
  const header = [
    "organization_id",
    "organization_name",
    "batch_id",
    "created_at",
    "total_usdc_stroops",
    "total_usdc",
    "currencies",
    "claim_count",
    "claimed_count",
    "claimed_stroops",
    "unclaimed_stroops",
    "unclaimed_usdc",
    "claim_rate_percent",
    "average_time_to_claim_seconds",
    "spend_by_currency",
    "error_anomalies",
    "warning_anomalies",
    "tax_withheld_total",
  ];
  const rows = selected
    .slice()
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
    .map((batch) => {
      const analytics = batches.find((entry) => entry.batchId === batch.batchId);
      const breakdown =
        batch.currencyBreakdown.length > 0
          ? batch.currencyBreakdown
          : [
              {
                currency: "USDC",
                localAmount: batch.totalUsdc,
                amountUsdcStroops: batch.totalUsdcStroops,
              },
            ];
      const localByCurrency = new Map<string, string[]>();
      for (const entry of breakdown) {
        const currency = entry.currency.toUpperCase();
        const list = localByCurrency.get(currency) ?? [];
        list.push(entry.localAmount);
        localByCurrency.set(currency, list);
      }
      const spendSummary = [...localByCurrency.entries()]
        .map(([currency, amounts]) => `${currency}:${sumDecimalStrings(amounts)}`)
        .join(";");
      const linkedDraft = drafts.find((draft) => draft.batchId === batch.batchId);
      const taxWithheld = linkedDraft
        ? linkedDraft.items.reduce(
            (sum, item) => sum + (item.taxWithheldLocalAmount ?? 0),
            0,
          )
        : 0;
      return [
        organization.id,
        organization.name,
        batch.batchId,
        batch.createdAt,
        batch.totalUsdcStroops,
        batch.totalUsdc,
        [...localByCurrency.keys()].join(";"),
        String(analytics?.totalClaims ?? batch.claims.length),
        String(analytics?.claimedClaims ?? 0),
        analytics?.claimedStroops ?? "0",
        analytics?.unclaimedStroops ?? batch.totalUsdcStroops,
        analytics?.unclaimedUsdc ?? batch.totalUsdc,
        String(analytics?.claimRatePercent ?? 0),
        analytics?.averageTimeToClaimSeconds === null ||
        analytics?.averageTimeToClaimSeconds === undefined
          ? ""
          : String(analytics.averageTimeToClaimSeconds),
        spendSummary,
        String(linkedDraft?.auditSummary.errorCount ?? 0),
        String(linkedDraft?.auditSummary.warningCount ?? 0),
        taxWithheld.toFixed(2),
      ].map((cell) => csvEscape(String(cell)));
    });
  void selectedIds;
  const csv = `${[header.join(","), ...rows.map((row) => row.join(","))].join("\n")}\n`;
  const filename = filter.batchId
    ? `confide-payroll-report-${filter.batchId}.csv`
    : `confide-payroll-report-${filter.from ?? "all"}-${filter.to ?? "all"}.csv`;
  return { filename, csv, rowCount: rows.length, scope };
}
