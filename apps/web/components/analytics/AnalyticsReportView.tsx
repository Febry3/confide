"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "@/components/design-system/icon-compat";
import { PayrollAnalyticsSchema } from "@/lib/analytics/schema";
import type { PayrollAnalytics } from "@/lib/analytics/schema";
import { formatStroopsExact, formatTimestamp, formatUsdcHeadline } from "@/lib/design-system/format";
import { ui } from "@/lib/ds-ui";
import {
  PageSkeleton,
  PanelRowsSkeleton,
  StatsCardsSkeleton,
} from "@/components/design-system/page-skeletons";

export default function AnalyticsReportView() {
  const [analytics, setAnalytics] = useState<PayrollAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/analytics?print=1");
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError("Could not load print-ready report");
        return;
      }
      const parsed = PayrollAnalyticsSchema.safeParse(payload);
      if (!parsed.success) {
        setError("Report response failed schema validation");
        return;
      }
      setAnalytics(parsed.data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading report");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !analytics) {
    return (
      <PageSkeleton label="Loading payroll report" maxWidth="max-w-[1040px]">
        <StatsCardsSkeleton />
        <PanelRowsSkeleton rows={4} className="mt-4" />
      </PageSkeleton>
    );
  }

  return (
    <main
      data-ready={!loading && analytics ? "true" : "false"}
      data-testid="analytics-print-report"
      className="analytics-print mx-auto max-w-[1040px] px-4 pb-16 pt-7 sm:px-7"
    >
      <style>{`@media print { body { background: #fff !important; color: #000 !important; } aside, header, footer { display: none !important; } .app-shell { display: block !important; } .analytics-print { max-width: none !important; padding: 0 !important; } }`}</style>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/dashboard/analytics" className={ui.btnSecondary}>
          <ArrowLeft size={14} /> Back to Analytics
        </Link>
        <button type="button" className={ui.btnAccent} onClick={() => window.print()}>
          <Printer size={14} /> Print / Save as PDF
        </button>
      </div>

      {error ? (
        <p role="alert" className={`${ui.alertBase} ${ui.alertError}`}>
          {error}
        </p>
      ) : null}
      {analytics ? (
        <article className="rounded-[16px] border border-ds-line bg-ds-surface p-6 print:border-0 print:bg-white print:p-0 print:text-ds-ink">
          <header className="mb-5 border-b border-ds-line pb-4 print:border-black/20">
            <p className="m-0 text-[10px] text-ds-blue print:text-ds-ink">
              Confide Payroll Report
            </p>
            <h1 className="mb-1 mt-2 text-[26px] font-semibold tracking-[-0.04em]">
              {analytics.organization.name}
            </h1>
            <p className="m-0 text-[12px] text-ds-muted print:text-ds-ink/70">
              Generated {formatTimestamp(analytics.generatedAt)} · Exact Stroops accounting · Stellar
              Testnet &amp; Fystack Sandbox
            </p>
          </header>

          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Report summary">
            <div className="rounded-[10px] border border-ds-line p-3 print:border-black/20">
              <div className="text-[9px] text-ds-faint print:text-ds-ink/60">
                Total committed
              </div>
              <div className="mt-1 text-[18px] font-semibold tabular-nums">
                {formatUsdcHeadline(analytics.totals.totalCommittedStroops)}
              </div>
              <div className="text-[10px] text-ds-faint print:text-ds-ink/60">
                {formatStroopsExact(analytics.totals.totalCommittedStroops)}
              </div>
            </div>
            <div className="rounded-[10px] border border-ds-line p-3 print:border-black/20">
              <div className="text-[9px] text-ds-faint print:text-ds-ink/60">
                Batches / payees paid
              </div>
              <div className="mt-1 text-[18px] font-semibold tabular-nums">
                {analytics.totals.totalBatches} / {analytics.totals.payeesPaid}
              </div>
            </div>
            <div className="rounded-[10px] border border-ds-line p-3 print:border-black/20">
              <div className="text-[9px] text-ds-faint print:text-ds-ink/60">
                Claim rate
              </div>
              <div className="mt-1 text-[18px] font-semibold tabular-nums">
                {analytics.totals.claimRatePercent.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-[10px] border border-ds-line p-3 print:border-black/20">
              <div className="text-[9px] text-ds-faint print:text-ds-ink/60">
                Unclaimed
              </div>
              <div className="mt-1 text-[18px] font-semibold tabular-nums">
                {formatUsdcHeadline(analytics.totals.unclaimedStroops)}
              </div>
            </div>
          </section>

          <section className="mt-5">
            <h2 className="mb-2 mt-0 text-[15px] font-semibold">Spend by currency</h2>
            <table className="w-full border-collapse text-[11.5px]">
              <thead>
                <tr>
                  <th className="border-b border-ds-line py-1.5 text-left text-[9px] text-ds-faint">Currency</th>
                  <th className="border-b border-ds-line py-1.5 text-left text-[9px] text-ds-faint">Local spend</th>
                  <th className="border-b border-ds-line py-1.5 text-left text-[9px] text-ds-faint">USDC committed</th>
                  <th className="border-b border-ds-line py-1.5 text-left text-[9px] text-ds-faint">Batches</th>
                </tr>
              </thead>
              <tbody>
                {analytics.spendByCurrency.map((entry) => (
                  <tr key={entry.currency}>
                    <td className="border-b border-ds-line py-1.5">{entry.currency}</td>
                    <td className="border-b border-ds-line py-1.5">{entry.localAmount}</td>
                    <td className="border-b border-ds-line py-1.5">{formatUsdcHeadline(entry.totalUsdcStroops)}</td>
                    <td className="border-b border-ds-line py-1.5">{entry.batchCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="mt-5">
            <h2 className="mb-2 mt-0 text-[15px] font-semibold">Batch detail</h2>
            <table className="w-full border-collapse text-[11.5px]">
              <thead>
                <tr>
                  <th className="border-b border-ds-line py-1.5 text-left text-[9px] text-ds-faint">Batch</th>
                  <th className="border-b border-ds-line py-1.5 text-left text-[9px] text-ds-faint">Total</th>
                  <th className="border-b border-ds-line py-1.5 text-left text-[9px] text-ds-faint">Claims</th>
                  <th className="border-b border-ds-line py-1.5 text-left text-[9px] text-ds-faint">Unclaimed</th>
                </tr>
              </thead>
              <tbody>
                {analytics.batches.map((batch) => (
                  <tr key={batch.batchId}>
                    <td className="border-b border-ds-line py-1.5 text-[10.5px]">{batch.batchId}</td>
                    <td className="border-b border-ds-line py-1.5">{formatUsdcHeadline(batch.totalUsdcStroops)}</td>
                    <td className="border-b border-ds-line py-1.5">{batch.claimedClaims}/{batch.totalClaims}</td>
                    <td className="border-b border-ds-line py-1.5">{formatUsdcHeadline(batch.unclaimedStroops)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </article>
      ) : null}
    </main>
  );
}
