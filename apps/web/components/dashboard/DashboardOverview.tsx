"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Circle,
  FileText,
  Landmark,
  LineChart,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { DashboardSummarySchema } from "@/lib/dashboard/schema";
import type { DashboardSummary } from "@/lib/dashboard/schema";
import {
  formatStroopsExact,
  formatTimestamp,
  formatUsdcHeadline,
  formatUsdFromStroops,
  shortenMiddle,
} from "@/lib/design-system/format";

function statusLabel(status: string): string {
  switch (status) {
    case "EXECUTED":
      return "Executed";
    case "PENDING_APPROVAL":
      return "Pending approval";
    case "FAILED":
    case "CANCELLED":
      return "Failed";
    case "locked":
      return "Locked";
    case "pending":
      return "Pending";
    default:
      return status;
  }
}

export default function DashboardOverview() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/dashboard/summary");
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(
          typeof payload === "object" &&
            payload !== null &&
            "error" in payload &&
            typeof payload.error === "object" &&
            payload.error !== null &&
            "message" in payload.error &&
            typeof payload.error.message === "string"
            ? payload.error.message
            : `Dashboard summary failed with HTTP ${response.status}`,
        );
        return;
      }
      const parsed = DashboardSummarySchema.safeParse(payload);
      if (!parsed.success) {
        setError("Dashboard summary failed schema validation");
        return;
      }
      setError(null);
      setSummary(parsed.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading dashboard");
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

  if (loading && !summary) {
    return (
      <main data-ready="false" className="mx-auto max-w-[1280px] px-4 pb-14 pt-7 sm:px-7">
        <p className="text-[13px] text-muted">Loading executive dashboard…</p>
      </main>
    );
  }

  if (!summary) {
    return (
      <main data-ready="true" className="mx-auto max-w-[1280px] px-4 pb-14 pt-7 sm:px-7">
        <h1 className="text-[28px] font-semibold tracking-[-0.04em]">Executive Dashboard</h1>
        <p role="alert" className="mt-3 rounded-xl border border-red-glow/25 bg-red-glow/[0.08] p-4 text-[13px] text-red-200">
          {error ?? "Dashboard summary unavailable"}
        </p>
      </main>
    );
  }

  const { kpis, treasury, fxStrip, checklist, recentBatches, auditLog, organization } = summary;
  const completedSteps = checklist.filter((step) => step.complete).length;
  const maxBatch = Math.max(
    ...recentBatches.map((batch) => Number(batch.totalUsdc) || 0),
    1,
  );
  const totalBarWidth = 360;

  return (
    <main
      data-ready="true"
      className="mx-auto max-w-[1280px] px-4 pb-16 pt-7 sm:px-7"
      aria-label="Executive dashboard"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 font-mono text-[10.5px] uppercase tracking-[0.12em] text-acid">
            Executive dashboard · {organization.name}
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[620] leading-[1.02] tracking-[-0.05em]">
            Executive Dashboard
          </h1>
          <p className="m-0 max-w-[640px] text-[13.5px] text-muted">
            Live confidential payroll health computed strictly from persisted organization batches,
            Compliance Audit Log events, Reflector Oracle quotes, and Fystack MPC Treasury state.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/invoices"
            className="inline-flex items-center gap-2 rounded-[9px] border border-white/15 bg-white/[0.055] px-3.5 py-2.5 text-[13px] font-semibold text-ink hover:bg-white/[0.09]"
          >
            <FileText size={14} /> Invoice Studio
          </Link>
          <Link
            href="/employer"
            className="inline-flex items-center gap-2 rounded-[9px] bg-acid px-3.5 py-2.5 text-[13px] font-semibold text-black hover:brightness-105"
          >
            Start Payroll Run <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {error ? (
        <p role="alert" className="mb-4 rounded-[11px] border border-red-glow/25 bg-red-glow/[0.08] px-4 py-3 text-[12.5px] text-red-200">
          {error}
        </p>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Financial KPIs">
        <div className="rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.025),transparent),#0e1014] p-4" data-testid="kpi-total-committed">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">
              Confidential USDC Committed
            </span>
            <Wallet size={15} className="text-acid" aria-hidden="true" />
          </div>
          <div className="mt-2 text-[24px] font-semibold tracking-[-0.04em] tabular-nums">
            {formatUsdcHeadline(kpis.totalCommittedStroops)}
          </div>
          <div className="mt-1 font-mono text-[10.5px] text-dim">
            {formatStroopsExact(kpis.totalCommittedStroops)} · {kpis.totalCommittedStroops} stroops
          </div>
        </div>

        <div className="rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.025),transparent),#0e1014] p-4" data-testid="kpi-claim-completion">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">
              Claim Completion Rate
            </span>
            <LineChart size={15} className="text-emerald-glow" aria-hidden="true" />
          </div>
          <div className="mt-2 text-[24px] font-semibold tracking-[-0.04em] tabular-nums">
            {kpis.claimCompletionPercent.toFixed(1)}%
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,#39e6a2,#9df3d4)]"
              style={{ width: `${Math.max(2, kpis.claimCompletionPercent)}%` }}
            />
          </div>
          <div className="mt-1 font-mono text-[10.5px] text-dim">
            {kpis.claimedCount} / {kpis.totalClaims} contractor claims completed
          </div>
        </div>

        <div className="rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.025),transparent),#0e1014] p-4" data-testid="kpi-treasury-balance">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">
              Fystack MPC Treasury Balance
            </span>
            <Landmark size={15} className="text-indigo-glow" aria-hidden="true" />
          </div>
          {treasury ? (
            <>
              <div className="mt-2 text-[24px] font-semibold tracking-[-0.04em] tabular-nums">
                {formatUsdFromStroops(treasury.usdcBalanceStroops)} USDC
              </div>
              <div className="mt-1 font-mono text-[10.5px] text-dim">
                {treasury.usdcBalance} USDC · {treasury.usdcBalanceStroops} stroops ·{" "}
                {treasury.usdcTrustlineActive ? "trustline active" : "trustline inactive"}
              </div>
            </>
          ) : (
            <>
              <div className="mt-2 text-[20px] font-semibold tracking-[-0.03em] text-muted">
                Not provisioned
              </div>
              <div className="mt-1 text-[11px] text-dim">
                Provision in MPC Treasury to verify reserves.
              </div>
            </>
          )}
        </div>

        <div className="rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.025),transparent),#0e1014] p-4" data-testid="kpi-batches-claims">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">
              Batches / Verified Claims
            </span>
            <ShieldCheck size={15} className="text-amber-glow" aria-hidden="true" />
          </div>
          <div className="mt-2 text-[24px] font-semibold tracking-[-0.04em] tabular-nums">
            {kpis.totalBatchCount} / {kpis.verifiedClaims}
          </div>
          <div className="mt-1 font-mono text-[10.5px] text-dim">
            {kpis.lockedBatchCount} locked · {kpis.pendingBatchCount} pending approval
          </div>
        </div>
      </section>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <section className="rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.02),transparent_42%),#0e1014] p-4 sm:p-5" aria-labelledby="checklist-heading">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="m-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">
                Guided demo flow
              </p>
              <h2 id="checklist-heading" className="mb-1 mt-1 text-[17px] font-semibold tracking-[-0.03em]">
                Guided Demo Readiness Checklist
              </h2>
              <p className="m-0 text-[12px] text-muted">
                Auto-updates from persisted organization records — complete the full story in under 2 minutes.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-acid/25 bg-acid/[0.07] px-2.5 py-1 font-mono text-[10px] text-acid">
              <Sparkles size={11} /> {completedSteps}/{checklist.length} complete
            </span>
          </div>
          <ul className="m-0 mt-4 grid list-none gap-2 p-0">
            {checklist.map((step, index) => (
              <li
                key={step.id}
                className="flex items-start justify-between gap-3 rounded-[11px] border border-white/[0.07] bg-white/[0.02] px-3 py-2.5"
                data-testid={`checklist-${step.id}`}
                data-complete={step.complete ? "true" : "false"}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-0.5 shrink-0" aria-hidden="true">
                    {step.complete ? (
                      <CheckCircle2 size={16} className="text-emerald-glow" />
                    ) : (
                      <Circle size={16} className="text-dim" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-medium text-ink">
                      {index + 1}. {step.label}
                    </div>
                    <div className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{step.description}</div>
                  </div>
                </div>
                <Link
                  href={step.href}
                  className="shrink-0 border-b border-acid/25 pb-px text-[11.5px] text-acid hover:border-acid"
                >
                  Open
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.02),transparent_42%),#0e1014] p-4 sm:p-5" aria-labelledby="fx-strip-heading">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="m-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">
                Live oracle prices
              </p>
              <h2 id="fx-strip-heading" className="mb-1 mt-1 text-[17px] font-semibold tracking-[-0.03em]">
                Reflector Oracle FX Strip
              </h2>
            </div>
            <Activity size={16} className="text-acid" aria-hidden="true" />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {fxStrip.map((item) => (
              <div
                key={item.currency}
                className="rounded-[11px] border border-white/[0.08] bg-white/[0.02] px-3 py-2.5"
                data-testid={`fx-strip-${item.currency}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] font-semibold text-ink">{item.currency}</span>
                  {item.available ? (
                    <span
                      className={`rounded-full border px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                        item.stale
                          ? "border-red-glow/25 bg-red-glow/[0.08] text-red-200"
                          : "border-emerald-glow/25 bg-emerald-glow/[0.08] text-emerald-200"
                      }`}
                    >
                      {item.stale ? "stale" : "fresh"}
                    </span>
                  ) : (
                    <span className="rounded-full border border-white/10 px-1.5 py-0.5 font-mono text-[9px] text-dim">
                      unavailable
                    </span>
                  )}
                </div>
                <div className="mt-1.5 font-mono text-[13px] text-ink">
                  {item.available && item.rate ? `${item.rate} USDC` : "—"}
                </div>
                <div className="mt-0.5 text-[10px] text-dim">
                  {item.available ? `per unit · ${item.oracle ?? "oracle"}` : "Awaiting oracle quote"}
                </div>
              </div>
            ))}
          </div>
          <p className="m-0 mt-3 text-[11px] leading-relaxed text-dim">
            Reflector prices every payout leaf into exact integer Stroops before the 100% solvency gate.
          </p>
        </section>
      </div>

      <section className="mt-4 rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.02),transparent_42%),#0e1014] p-4 sm:p-5" aria-labelledby="disbursement-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="m-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">
              Treasury composition
            </p>
            <h2 id="disbursement-heading" className="mb-1 mt-1 text-[17px] font-semibold tracking-[-0.03em]">
              Disbursement Breakdown
            </h2>
          </div>
          <span className="font-mono text-[10px] text-dim">
            {recentBatches.length} recent batch(es) · aggregate USDC
          </span>
        </div>
        {recentBatches.length === 0 ? (
          <p className="m-0 mt-4 rounded-[11px] border border-dashed border-white/15 px-4 py-6 text-center text-[12.5px] text-muted">
            No disbursements yet. Start a payroll run to lock your first confidential batch.
          </p>
        ) : (
          <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <svg
              role="img"
              aria-label="Disbursement breakdown across recent confidential batches"
              viewBox={`0 0 ${totalBarWidth + 40} ${Math.max(64, recentBatches.length * 34 + 16)}`}
              className="h-auto w-full max-w-[620px]"
            >
              {recentBatches.map((batch, index) => {
                const value = Number(batch.totalUsdc) || 0;
                const width = Math.max(12, Math.round((value / maxBatch) * totalBarWidth));
                const y = index * 34 + 10;
                const colors = ["#c8f169", "#7c7cf8", "#39e6a2", "#ffd166", "#a6a6ff", "#ff6b7a"];
                return (
                  <g key={batch.batchId}>
                    <text x="0" y={y + 13} fill="#969ba8" fontSize="10" fontFamily="monospace">
                      {shortenMiddle(batch.batchId, 12, 4)}
                    </text>
                    <rect x="130" y={y} width={totalBarWidth} height="14" rx="7" fill="rgba(255,255,255,0.06)" />
                    <rect
                      x="130"
                      y={y}
                      width={width}
                      height="14"
                      rx="7"
                      fill={colors[index % colors.length] ?? "#c8f169"}
                    />
                    <text
                      x={totalBarWidth + 150}
                      y={y + 13}
                      fill="#f4f5f7"
                      fontSize="10"
                      textAnchor="end"
                      fontFamily="monospace"
                    >
                      ${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="grid content-start gap-2">
              {recentBatches.map((batch) => (
                <div
                  key={batch.batchId}
                  className="flex items-center justify-between gap-3 rounded-[10px] border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-[12px]"
                >
                  <div className="min-w-0">
                    <div className="truncate font-mono text-[11px] text-ink">{batch.batchId}</div>
                    <div className="text-[10.5px] text-dim">
                      {batch.progress.claimedCount}/{batch.progress.totalClaims} claimed
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-[11.5px] text-ink">
                      {formatUsdFromStroops(batch.totalUsdcStroops)}
                    </div>
                    <div className="font-mono text-[9.5px] text-dim">{batch.totalUsdcStroops} stroops</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <section className="rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.02),transparent_42%),#0e1014] p-4 sm:p-5" aria-labelledby="recent-batches-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="recent-batches-heading" className="m-0 text-[17px] font-semibold tracking-[-0.03em]">
              Recent Confidential Batches
            </h2>
            <Link href="/dashboard/batches" className="text-[12px] text-acid hover:underline">
              View all batches →
            </Link>
          </div>
          {recentBatches.length === 0 ? (
            <div className="mt-4 rounded-[12px] border border-dashed border-white/15 p-5 text-center">
              <p className="m-0 text-[13px] font-medium text-ink">No confidential batches yet</p>
              <p className="mx-auto mb-3 mt-1 max-w-[420px] text-[12px] text-muted">
                Upload a payroll CSV or import Studio invoices in the Payroll Run to lock your first
                Trustless Work escrow.
              </p>
              <Link
                href="/employer"
                className="inline-flex items-center gap-2 rounded-lg bg-acid px-3 py-2 text-[12.5px] font-semibold text-black"
              >
                Start first batch <ArrowRight size={13} />
              </Link>
            </div>
          ) : (
            <div className="mt-3 overflow-x-auto rounded-[11px] border border-white/[0.08] bg-[#07080a]/45">
              <table className="w-full min-w-[660px] border-collapse" aria-label="Recent confidential batches">
                <thead>
                  <tr>
                    <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Batch</th>
                    <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Status</th>
                    <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Total USDC</th>
                    <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Claims</th>
                    <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Fystack</th>
                    <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim" />
                  </tr>
                </thead>
                <tbody>
                  {recentBatches.map((batch) => (
                    <tr key={batch.batchId}>
                      <td className="border-b border-white/[0.08] px-3 py-2.5 align-top font-mono text-[11px] text-ink">
                        <div>{batch.batchId}</div>
                        <div className="mt-0.5 text-[10px] text-dim">{formatTimestamp(batch.createdAt)}</div>
                      </td>
                      <td className="border-b border-white/[0.08] px-3 py-2.5 align-top">
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase ${
                            batch.status === "locked"
                              ? "border-emerald-glow/25 bg-emerald-glow/[0.08] text-emerald-200"
                              : "border-amber-glow/25 bg-amber-glow/[0.08] text-amber-100"
                          }`}
                        >
                          {statusLabel(batch.status)}
                        </span>
                      </td>
                      <td className="border-b border-white/[0.08] px-3 py-2.5 align-top">
                        <div className="font-medium text-ink">{formatUsdcHeadline(batch.totalUsdcStroops)}</div>
                        <div className="font-mono text-[10px] text-dim">{batch.totalUsdcStroops} stroops</div>
                      </td>
                      <td className="border-b border-white/[0.08] px-3 py-2.5 align-top font-mono text-[11px] text-ink">
                        {batch.progress.claimedCount} / {batch.progress.totalClaims}
                      </td>
                      <td className="border-b border-white/[0.08] px-3 py-2.5 align-top text-[11.5px] text-muted">
                        {batch.fystack ? statusLabel(batch.fystack.status) : "—"}
                      </td>
                      <td className="border-b border-white/[0.08] px-3 py-2.5 align-top">
                        <Link
                          href={`/dashboard/batches/${batch.batchId}`}
                          className="whitespace-nowrap text-[12px] text-acid hover:underline"
                        >
                          View batch detail →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.02),transparent_42%),#0e1014] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="m-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">
                Accountability trail
              </p>
              <h2 className="mb-0 mt-1 text-[17px] font-semibold tracking-[-0.03em]">
                Compliance Audit Log
              </h2>
            </div>
            <Link href="/dashboard/settings" className="text-[12px] text-acid hover:underline">
              Full log →
            </Link>
          </div>
          {auditLog.length === 0 ? (
            <p className="m-0 mt-4 text-[12px] text-muted">
              No audit events yet. Sign-ins, organization updates, invoices, emails, locks and compliance
              exports appear here automatically.
            </p>
          ) : (
            <ul className="m-0 mt-3 grid max-h-[360px] list-none gap-2 overflow-y-auto p-0" aria-label="Compliance audit log">
              {auditLog.slice(0, 12).map((event) => (
                <li
                  key={event.id}
                  className="rounded-[10px] border border-white/[0.07] bg-white/[0.02] px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.05em] text-acid">
                      {event.type}
                    </span>
                    <span className="font-mono text-[9.5px] text-dim">{formatTimestamp(event.createdAt)}</span>
                  </div>
                  <div className="mt-1 text-[12px] text-ink">{event.summary}</div>
                  <div className="mt-0.5 text-[10.5px] text-dim">{event.actorEmail}</div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
