"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Download,
  FileText,
  Printer,
  ShieldCheck,
} from "@/components/design-system/icon-compat";
import { PayrollAnalyticsSchema } from "@/lib/analytics/schema";
import type { PayrollAnalytics } from "@/lib/analytics/schema";
import { formatStroopsExact, formatTimestamp, formatUsdcHeadline } from "@/lib/design-system/format";
import { ui } from "@/lib/ds-ui";
import {
  PageSkeleton,
  PanelRowsSkeleton,
  StatsCardsSkeleton,
  TablePanelSkeleton,
} from "@/components/design-system/page-skeletons";

function extractError(payload: unknown, fallback: string): string {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof payload.error === "object" &&
    payload.error !== null &&
    "message" in payload.error &&
    typeof payload.error.message === "string"
  ) {
    return payload.error.message;
  }
  return fallback;
}

export default function AnalyticsDashboard() {
  const [analytics, setAnalytics] = useState<PayrollAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/analytics");
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(extractError(payload, `Analytics failed with HTTP ${response.status}`));
        return;
      }
      const parsed = PayrollAnalyticsSchema.safeParse(payload);
      if (!parsed.success) {
        setError("Analytics response failed schema validation");
        return;
      }
      setAnalytics(parsed.data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading analytics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const handler = () => {
      setLoading(true);
      void load();
    };
    window.addEventListener("confide:org-switch", handler);
    return () => window.removeEventListener("confide:org-switch", handler);
  }, [load]);

  const rangeQuery = new URLSearchParams();
  if (fromDate) rangeQuery.set("from", fromDate);
  if (toDate) rangeQuery.set("to", toDate);
  const canExportRange = fromDate !== "" || toDate !== "";

  if (!analytics && loading) {
    return (
      <PageSkeleton label="Loading payroll analytics">
        <StatsCardsSkeleton />
        <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,0.5fr)]">
          <TablePanelSkeleton rows={4} columns={3} />
          <PanelRowsSkeleton rows={3} />
        </div>
      </PageSkeleton>
    );
  }

  return (
    <main
      data-ready={!loading && analytics ? "true" : "false"}
      className="mx-auto max-w-[1320px] px-4 pb-16 pt-7 sm:px-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 text-[10.5px] text-ds-blue">
            Payroll Analytics &amp; Report Export · {analytics?.organization.name ?? "Organization"}
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[560] leading-[1.02] tracking-[-0.05em]">
            Payroll Analytics
          </h1>
          <p className="m-0 max-w-[720px] text-[13.5px] text-ds-muted">
            Spend by currency, month-over-month totals, claim rates, unclaimed balances and AI
            Auditor anomaly counts computed from persisted batches with exact integer Stroops.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/analytics/report"
            className={`${ui.btnSecondary} no-underline`}
            data-testid="print-ready-report"
          >
            <Printer size={14} /> Print-ready report
          </Link>
          <button type="button" className={ui.btnSecondary} onClick={() => void load()}>
            <Activity size={14} /> Refresh
          </button>
        </div>
      </div>

      {error ? (
        <p role="alert" className={`${ui.alertBase} ${ui.alertError} mb-4 mt-0`}>
          {error}
        </p>
      ) : null}

      {analytics?.emptyState ? (
        <section
          className="rounded-[16px] border border-dashed border-ds-line-strong/80 bg-ds-surface-soft p-8 text-center"
          data-testid="analytics-empty-state"
          aria-labelledby="analytics-empty-heading"
        >
          <Activity size={26} className="mx-auto text-ds-faint" aria-hidden="true" />
          <h2 id="analytics-empty-heading" className="mb-1 mt-3 text-[18px] font-semibold tracking-[-0.03em]">
            No payroll data to analyze yet
          </h2>
          <p className="mx-auto mb-4 mt-0 max-w-[520px] text-[13px] text-ds-muted">
            Add payees, create a payroll draft, have a checker approve and lock it, then claims,
            reminders and anomaly totals will appear here automatically.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Link href="/dashboard/payees" className={ui.btnAccent}>
              Add payees <ArrowRight size={14} />
            </Link>
            <Link href="/employer" className={ui.btnSecondary}>
              Start payroll run
            </Link>
            <Link href="/dashboard/approvals" className={ui.btnSecondary}>
              Open approval queue
            </Link>
          </div>
        </section>
      ) : null}

      {analytics && !analytics.emptyState ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Payroll KPIs">
            <div className={ui.metricCard} data-testid="analytics-total-spend">
              <span className={ui.metricLabel}>Total committed spend</span>
              <span className={ui.metricValue}>{formatUsdcHeadline(analytics.totals.totalCommittedStroops)}</span>
              <span className={ui.metricSub}>
                {formatStroopsExact(analytics.totals.totalCommittedStroops)} ·{" "}
                {analytics.totals.totalBatches} batch(es) · {analytics.totals.pendingBatches} pending
              </span>
            </div>
            <div className={ui.metricCard} data-testid="analytics-payees">
              <span className={ui.metricLabel}>Payees paid / batches</span>
              <span className={ui.metricValue}>
                {analytics.totals.payeesPaid} / {analytics.totals.totalBatches}
              </span>
              <span className={ui.metricSub}>
                {analytics.totals.totalClaims} leaves · {analytics.totals.claimedClaims} claimed
              </span>
            </div>
            <div className={ui.metricCard} data-testid="analytics-claim-rate">
              <span className={ui.metricLabel}>Claim rate</span>
              <span className={ui.metricValue}>{analytics.totals.claimRatePercent.toFixed(1)}%</span>
              <span className={ui.metricSub}>
                Avg time to claim:{" "}
                {analytics.totals.averageTimeToClaimSeconds === null
                  ? "-"
                  : `${analytics.totals.averageTimeToClaimSeconds}s`}
              </span>
            </div>
            <div className={ui.metricCard} data-testid="analytics-unclaimed">
              <span className={ui.metricLabel}>Unclaimed amount</span>
              <span className={ui.metricValue}>{formatUsdcHeadline(analytics.totals.unclaimedStroops)}</span>
              <span className={ui.metricSub}>
                {analytics.totals.anomalies.total} anomaly finding(s) ·{" "}
                {analytics.totals.anomalies.errorCount} errors
              </span>
            </div>
          </section>

          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <section className={ui.card} aria-labelledby="spend-currency-heading">
              <div className={ui.sectionHead}>
                <div className={ui.sectionHeadLeft}>
                  <span className={ui.stepIndex}>01</span>
                  <div>
                    <h2 id="spend-currency-heading" className={ui.stepTitle}>
                      Spend by Currency
                    </h2>
                    <p className={ui.stepDesc}>Aggregated from persisted batch currency breakdowns.</p>
                  </div>
                </div>
              </div>
              <div className={ui.tableWrap}>
                <table className={ui.table} aria-label="Spend by currency">
                  <thead>
                    <tr>
                      <th className={ui.th}>Currency</th>
                      <th className={ui.th}>Local spend</th>
                      <th className={ui.th}>USDC committed</th>
                      <th className={ui.th}>Batches</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.spendByCurrency.map((entry) => (
                      <tr key={entry.currency}>
                        <td className={`${ui.td}`}>{entry.currency}</td>
                        <td className={`${ui.td}`}>{entry.localAmount}</td>
                        <td className={ui.td}>{formatUsdcHeadline(entry.totalUsdcStroops)}</td>
                        <td className={ui.td}>{entry.batchCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className={ui.card} aria-labelledby="monthly-heading">
              <div className={ui.sectionHead}>
                <div className={ui.sectionHeadLeft}>
                  <span className={ui.stepIndex}>02</span>
                  <div>
                    <h2 id="monthly-heading" className={ui.stepTitle}>
                      Month-over-Month Totals
                    </h2>
                    <p className={ui.stepDesc}>Exact Stroops grouped by batch creation month.</p>
                  </div>
                </div>
              </div>
              <div className={ui.tableWrap}>
                <table className={ui.table} aria-label="Monthly payroll totals">
                  <thead>
                    <tr>
                      <th className={ui.th}>Month</th>
                      <th className={ui.th}>USDC committed</th>
                      <th className={ui.th}>Change</th>
                      <th className={ui.th}>Batches</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.monthly.map((entry) => (
                      <tr key={entry.month}>
                        <td className={`${ui.td}`}>{entry.month}</td>
                        <td className={ui.td}>{formatUsdcHeadline(entry.totalUsdcStroops)}</td>
                        <td className={`${ui.td}`}>
                          {entry.momChangePercent === null
                            ? "-"
                            : `${entry.momChangePercent >= 0 ? "+" : ""}${entry.momChangePercent.toFixed(1)}%`}
                        </td>
                        <td className={ui.td}>{entry.batchCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <section className={`${ui.card} mt-4`} aria-labelledby="claims-analytics-heading">
            <div className={ui.sectionHead}>
              <div className={ui.sectionHeadLeft}>
                <span className={ui.stepIndex}>03</span>
                <div>
                  <h2 id="claims-analytics-heading" className={ui.stepTitle}>
                    Claims &amp; Unclaimed Amount per Batch
                  </h2>
                  <p className={ui.stepDesc}>
                    Claim rate, average time to claim and unclaimed balance per committed batch.
                  </p>
                </div>
              </div>
              <ShieldCheck size={16} className="text-ds-blue" aria-hidden="true" />
            </div>
            <div className={ui.tableWrap}>
              <table className={ui.table} aria-label="Batch claim analytics">
                <thead>
                  <tr>
                    <th className={ui.th}>Batch</th>
                    <th className={ui.th}>Total</th>
                    <th className={ui.th}>Claimed</th>
                    <th className={ui.th}>Unclaimed</th>
                    <th className={ui.th}>Avg time</th>
                    <th className={ui.th}>CSV</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.batches.map((batch) => (
                    <tr key={batch.batchId}>
                      <td className={ui.td}>
                        <Link
                          href={`/dashboard/batches/${encodeURIComponent(batch.batchId)}`}
                          className={ui.explorerLink}
                        >
                          <span className="text-[11px]">{batch.batchId}</span>
                        </Link>
                        <div className="mt-0.5 text-[10px] text-ds-faint">{formatTimestamp(batch.createdAt)}</div>
                      </td>
                      <td className={ui.td}>{formatUsdcHeadline(batch.totalUsdcStroops)}</td>
                      <td className={`${ui.td}`}>
                        {batch.claimedClaims}/{batch.totalClaims} · {batch.claimRatePercent.toFixed(1)}%
                      </td>
                      <td className={ui.td}>{formatUsdcHeadline(batch.unclaimedStroops)}</td>
                      <td className={`${ui.td}`}>
                        {batch.averageTimeToClaimSeconds === null
                          ? "-"
                          : `${batch.averageTimeToClaimSeconds}s`}
                      </td>
                      <td className={ui.td}>
                        <a
                          href={`/api/analytics/export?batchId=${encodeURIComponent(batch.batchId)}`}
                          className={ui.explorerLink}
                        >
                          <span className="inline-flex items-center gap-1">
                            <Download size={12} /> Batch CSV
                          </span>
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <section className={ui.card} aria-labelledby="anomalies-heading">
              <div className={ui.sectionHead}>
                <div className={ui.sectionHeadLeft}>
                  <span className={ui.stepIndex}>04</span>
                  <div>
                    <h2 id="anomalies-heading" className={ui.stepTitle}>
                      AI Auditor Anomalies Over Time
                    </h2>
                    <p className={ui.stepDesc}>Counts persisted from payroll draft audit summaries.</p>
                  </div>
                </div>
              </div>
              {analytics.totals.anomalies.byCode.length === 0 ? (
                <p className="m-0 text-[12.5px] text-ds-muted">No audit anomalies recorded yet.</p>
              ) : (
                <div className="grid gap-2">
                  {analytics.totals.anomalies.byCode.map((item) => (
                    <div
                      key={item.code}
                      className="flex items-center justify-between rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2 text-[11.5px]"
                    >
                      <span className="text-ds-ink">{item.code}</span>
                      <span className="text-ds-muted">{item.count}</span>
                    </div>
                  ))}
                </div>
              )}
              {analytics.anomaliesOverTime.length > 0 ? (
                <div className="mt-3 grid gap-1.5">
                  {analytics.anomaliesOverTime.map((entry) => (
                    <div key={entry.month} className="text-[10.5px] text-ds-faint">
                      {entry.month}: {entry.total} finding(s)
                    </div>
                  ))}
                </div>
              ) : null}
            </section>

            <section className={ui.card} aria-labelledby="export-heading">
              <div className={ui.sectionHead}>
                <div className={ui.sectionHeadLeft}>
                  <span className={ui.stepIndex}>05</span>
                  <div>
                    <h2 id="export-heading" className={ui.stepTitle}>
                      Accountant Report Export
                    </h2>
                    <p className={ui.stepDesc}>
                      Exports stay inside this authenticated organization and never touch chain or
                      Fystack.
                    </p>
                  </div>
                </div>
                <FileText size={16} className="text-ds-blue" aria-hidden="true" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-[11.5px] text-ds-muted">
                  From date
                  <input
                    type="date"
                    aria-label="Report from date"
                    value={fromDate}
                    onChange={(event) => setFromDate(event.target.value)}
                    className={ui.input}
                  />
                </label>
                <label className="grid gap-1 text-[11.5px] text-ds-muted">
                  To date
                  <input
                    type="date"
                    aria-label="Report to date"
                    value={toDate}
                    onChange={(event) => setToDate(event.target.value)}
                    className={ui.input}
                  />
                </label>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {canExportRange ? (
                  <a
                    href={`/api/analytics/export?${rangeQuery.toString()}`}
                    className={`${ui.btnAccent} no-underline`}
                    data-testid="export-range-csv"
                  >
                    <Download size={14} /> Export date-range CSV
                  </a>
                ) : (
                  <span className="text-[11.5px] text-ds-faint">
                    Choose a date range to export, or download a single batch CSV above.
                  </span>
                )}
                <Link href="/dashboard/analytics/report" className={ui.btnSecondary}>
                  <Printer size={14} /> Open print-ready report
                </Link>
              </div>
            </section>
          </div>
        </>
      ) : null}
    </main>
  );
}
