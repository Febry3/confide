"use client";

import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { DashboardSummarySchema } from "@/lib/dashboard/schema";
import type { DashboardSummary } from "@/lib/dashboard/schema";
import { NotificationSchema } from "@/lib/schedules/schema";
import type { Notification } from "@/lib/schedules/schema";
import { Badge, Button, Skeleton, buttonClassName, cn } from "@/components/design-system/primitives";
import { Icon, type IconName } from "@/components/design-system/icons";
import {
  formatStroopsExact,
  formatTimestamp,
  formatUsdcHeadline,
  formatUsdFromStroops,
  shortenMiddle,
} from "@/lib/design-system/format";

const barTones = ["bg-ds-blue", "bg-ds-teal", "bg-ds-green", "bg-ds-violet", "bg-ds-amber", "bg-ds-ink"];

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
    case "expired":
      return "Expired";
    case "cancelled":
      return "Cancelled";
    default:
      return status;
  }
}

function KpiCard({
  testId,
  label,
  value,
  icon,
  tone,
  sub,
  children,
}: {
  testId: string;
  label: string;
  value: string;
  icon: IconName;
  tone: string;
  sub: string;
  children?: ReactNode;
}) {
  return (
    <div
      className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card"
      data-testid={testId}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[12.5px] font-medium text-ds-muted">{label}</span>
        <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-[8px]", tone)}>
          <Icon name={icon} size={16} />
        </span>
      </div>
      <div className="mt-3 break-words text-[clamp(22px,2.2vw,27px)] font-[560] leading-[1.05] tracking-[-0.045em] tabular-nums text-ds-ink">
        {value}
      </div>
      {children}
      <div className="mt-2 text-[11.5px] leading-relaxed text-ds-faint">{sub}</div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <main
      data-ready="false"
      aria-busy="true"
      className="ds mx-auto max-w-[1240px] px-4 pb-16 pt-6 sm:px-6 lg:px-8"
    >
      <span role="status" className="sr-only">
        Loading executive dashboard
      </span>
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div className="space-y-3">
          <Skeleton className="h-3 w-44" />
          <Skeleton className="h-10 w-72 max-w-full" />
          <Skeleton className="h-3 w-[440px] max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-36 rounded-[10px]" />
          <Skeleton className="h-10 w-40 rounded-[10px]" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="rounded-[16px] border border-ds-line bg-ds-surface p-4">
            <div className="flex items-start justify-between gap-2">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-8 w-8 rounded-[8px]" />
            </div>
            <Skeleton className="mt-5 h-8 w-32" />
            <Skeleton className="mt-3 h-3 w-40" />
          </div>
        ))}
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-5">
          <Skeleton className="h-4 w-48" />
          <div className="mt-5 space-y-2.5">
            {[0, 1, 2, 3].map((row) => (
              <Skeleton key={row} className="h-12 w-full rounded-[12px]" />
            ))}
          </div>
        </div>
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-5">
          <Skeleton className="h-4 w-40" />
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            {[0, 1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-20 w-full rounded-[12px]" />
            ))}
          </div>
        </div>
      </div>
      <div className="mt-4 rounded-[16px] border border-ds-line bg-ds-surface p-5">
        <Skeleton className="h-4 w-44" />
        <Skeleton className="mt-5 h-24 w-full rounded-[12px]" />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-5">
          <Skeleton className="h-4 w-52" />
          <Skeleton className="mt-5 h-40 w-full rounded-[12px]" />
        </div>
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-5">
          <Skeleton className="h-4 w-40" />
          <div className="mt-5 space-y-2">
            {[0, 1, 2].map((row) => (
              <Skeleton key={row} className="h-14 w-full rounded-[12px]" />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

export default function DashboardOverview() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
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
      try {
        const noticesResponse = await fetch("/api/notifications");
        if (noticesResponse.ok) {
          const noticesPayload: unknown = await noticesResponse.json();
          if (
            typeof noticesPayload === "object" &&
            noticesPayload !== null &&
            "notifications" in noticesPayload &&
            Array.isArray(noticesPayload.notifications)
          ) {
            const parsedNotices = NotificationSchema.array().safeParse(noticesPayload.notifications);
            if (parsedNotices.success) setNotifications(parsedNotices.data.slice(0, 6));
          }
        }
      } catch {
        // Notifications are supplementary to the dashboard summary.
      }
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
    return <DashboardSkeleton />;
  }

  if (!summary) {
    return (
      <main
        data-ready="true"
        className="ds mx-auto max-w-[1240px] px-4 pb-16 pt-6 sm:px-6 lg:px-8"
      >
        <div className="rounded-[16px] border border-ds-red/15 bg-ds-red-soft p-5">
          <h1 className="m-0 text-[28px] font-[560] tracking-[-0.04em] text-ds-ink">
            Executive Dashboard
          </h1>
          <p role="alert" className="mb-0 mt-3 flex items-start gap-2.5 text-[13px] leading-relaxed text-ds-red">
            <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
            <span>{error ?? "Dashboard summary unavailable"}</span>
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-4"
            leadingIcon={<Icon name="refresh" size={14} />}
            onClick={() => {
              setLoading(true);
              void load();
            }}
          >
            Try again
          </Button>
        </div>
      </main>
    );
  }

  const { kpis, treasury, fxStrip, checklist, recentBatches, auditLog, organization } = summary;
  const completedSteps = checklist.filter((step) => step.complete).length;
  const maxBatch = Math.max(...recentBatches.map((batch) => Number(batch.totalUsdc) || 0), 1);

  return (
    <main
      data-ready="true"
      aria-label="Executive dashboard"
      className="ds mx-auto max-w-[1240px] px-4 pb-16 pt-6 sm:px-6 lg:px-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 text-xs font-medium text-ds-muted">
            Payroll overview · {organization.name}
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(30px,3.6vw,42px)] font-[560] leading-[1.04] tracking-[-0.045em] text-ds-ink">
            Executive Dashboard
          </h1>
          <p className="m-0 max-w-[680px] text-[13.5px] leading-relaxed text-ds-muted">
            Live confidential payroll health computed from persisted organization batches, Compliance Audit Log
            events, Reflector Oracle quotes, and Fystack MPC Treasury state.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/invoices"
            className={buttonClassName({ variant: "secondary", size: "md" })}
          >
            <Icon name="receipt" size={16} />
            Invoice Studio
          </Link>
          <Link href="/employer" className={buttonClassName({ variant: "primary", size: "md" })}>
            Start Payroll Run
            <Icon name="arrow-right" size={16} />
          </Link>
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-[12px] border border-ds-red/15 bg-ds-red-soft px-4 py-3 text-[12.5px] text-ds-red"
        >
          <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}

      {notifications.length > 0 ? (
        <section
          data-testid="dashboard-notifications"
          aria-label="Approval notifications"
          className="mb-4 grid gap-2 rounded-[13px] border border-ds-amber/30 bg-ds-amber-soft p-3"
        >
          {notifications.map((notice) => (
            <div key={notice.id} className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[12.5px] font-medium text-ds-ink">{notice.title}</div>
                <div className="text-[11.5px] text-ds-muted">{notice.message}</div>
              </div>
              {notice.link ? (
                <Link href={notice.link} className="text-[11.5px] font-medium text-ds-blue hover:underline">
                  Open
                </Link>
              ) : null}
            </div>
          ))}
        </section>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Financial KPIs">
        <KpiCard
          testId="kpi-total-committed"
          label="Confidential USDC committed"
          value={formatUsdcHeadline(kpis.totalCommittedStroops)}
          icon="wallet"
          tone="bg-ds-teal-soft text-ds-teal-ink"
          sub={`${formatStroopsExact(kpis.totalCommittedStroops)} · ${kpis.totalCommittedStroops} stroops`}
        />
        <KpiCard
          testId="kpi-claim-completion"
          label="Claim completion rate"
          value={`${kpis.claimCompletionPercent.toFixed(1)}%`}
          icon="activity"
          tone="bg-ds-blue-soft text-ds-blue"
          sub={`${kpis.claimedCount} / ${kpis.totalClaims} contractor claims completed`}
        >
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ds-surface-muted">
            <div
              className="h-full rounded-full bg-ds-blue"
              style={{ width: `${Math.max(2, kpis.claimCompletionPercent)}%` }}
            />
          </div>
        </KpiCard>
        <KpiCard
          testId="kpi-treasury-balance"
          label="Fystack MPC treasury balance"
          value={treasury ? `${formatUsdFromStroops(treasury.usdcBalanceStroops)} USDC` : "Not provisioned"}
          icon="bank"
          tone="bg-ds-violet-soft text-ds-violet"
          sub={
            treasury
              ? `${treasury.usdcBalance} USDC · ${treasury.usdcBalanceStroops} stroops · ${
                  treasury.usdcTrustlineActive ? "trustline active" : "trustline inactive"
                }`
              : "Provision in MPC Treasury to verify reserves."
          }
        />
        <KpiCard
          testId="kpi-batches-claims"
          label="Batches / verified claims"
          value={`${kpis.totalBatchCount} / ${kpis.verifiedClaims}`}
          icon="shield"
          tone="bg-ds-green-soft text-ds-green"
          sub={`${kpis.lockedBatchCount} locked · ${kpis.pendingBatchCount} pending approval`}
        />
      </section>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <section
          className="rounded-[16px] border border-ds-line bg-ds-surface p-5 shadow-ds-card"
          aria-labelledby="checklist-heading"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="m-0 text-[11.5px] font-medium text-ds-faint">Guided demo flow</p>
              <h2
                id="checklist-heading"
                className="mb-1 mt-1 text-[16px] font-[560] tracking-[-0.02em] text-ds-ink"
              >
                Guided Demo Readiness Checklist
              </h2>
              <p className="m-0 text-[12.5px] leading-relaxed text-ds-muted">
                Auto-updates from persisted organization records. Complete the full story in under 2 minutes.
              </p>
            </div>
            <Badge tone="blue" className="gap-1.5">
              <Icon name="sparkles" size={12} /> {completedSteps}/{checklist.length} complete
            </Badge>
          </div>
          <ul className="m-0 mt-4 grid list-none gap-2 p-0">
            {checklist.map((step, index) => (
              <li
                key={step.id}
                className={cn(
                  "flex items-start justify-between gap-3 rounded-[12px] border px-3.5 py-3",
                  step.complete
                    ? "border-ds-green/15 bg-ds-green-soft/50"
                    : "border-ds-line bg-ds-surface-soft/60",
                )}
                data-testid={`checklist-${step.id}`}
                data-complete={step.complete ? "true" : "false"}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-0.5 shrink-0" aria-hidden="true">
                    {step.complete ? (
                      <Icon name="check-circle" size={16} className="text-ds-green" />
                    ) : (
                      <span className="grid h-4 w-4 place-items-center rounded-full border border-ds-line-strong text-[9px] font-medium text-ds-faint">
                        {index + 1}
                      </span>
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-medium text-ds-ink">
                      {index + 1}. {step.label}
                    </div>
                    <div className="mt-0.5 text-[11.5px] leading-relaxed text-ds-muted">{step.description}</div>
                  </div>
                </div>
                <Link
                  href={step.href}
                  className="shrink-0 text-[12px] font-medium text-ds-blue underline-offset-4 hover:underline"
                >
                  Open
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section
          className="rounded-[16px] border border-ds-line bg-ds-surface p-5 shadow-ds-card"
          aria-labelledby="fx-strip-heading"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="m-0 text-[11.5px] font-medium text-ds-faint">Live oracle prices</p>
              <h2
                id="fx-strip-heading"
                className="mb-0 mt-1 text-[16px] font-[560] tracking-[-0.02em] text-ds-ink"
              >
                Reflector Oracle FX Strip
              </h2>
            </div>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-blue-soft text-ds-blue">
              <Icon name="activity" size={16} />
            </span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {fxStrip.map((item) => (
              <div
                key={item.currency}
                className="rounded-[12px] border border-ds-line bg-ds-surface-soft/60 px-3.5 py-3"
                data-testid={`fx-strip-${item.currency}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-ds-ink">{item.currency}</span>
                  {item.available ? (
                    <Badge
                      tone={item.stale ? "red" : "green"}
                      dot
                      className="px-2 py-0.5 text-[10.5px]"
                    >
                      {item.stale ? "Stale" : "Fresh"}
                    </Badge>
                  ) : (
                    <Badge className="px-2 py-0.5 text-[10.5px]">Unavailable</Badge>
                  )}
                </div>
                <div className="mt-2 text-[14px] font-medium tabular-nums text-ds-ink">
                  {item.available && item.rate ? `${item.rate} USDC` : "Unavailable"}
                </div>
                <div className="mt-0.5 text-[11px] text-ds-faint">
                  {item.available ? `per unit · ${item.oracle ?? "oracle"}` : "Awaiting oracle quote"}
                </div>
              </div>
            ))}
          </div>
          <p className="m-0 mt-4 border-t border-ds-line/70 pt-3.5 text-[11.5px] leading-relaxed text-ds-muted">
            Reflector prices every payout leaf into exact integer stroops before the 100% solvency gate.
          </p>
        </section>
      </div>

      <section
        className="mt-4 rounded-[16px] border border-ds-line bg-ds-surface p-5 shadow-ds-card"
        aria-labelledby="disbursement-heading"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="m-0 text-[11.5px] font-medium text-ds-faint">Treasury composition</p>
            <h2
              id="disbursement-heading"
              className="mb-0 mt-1 text-[16px] font-[560] tracking-[-0.02em] text-ds-ink"
            >
              Disbursement Breakdown
            </h2>
          </div>
          <span className="text-[11.5px] tabular-nums text-ds-muted">
            {recentBatches.length} recent batch(es) · aggregate USDC
          </span>
        </div>
        {recentBatches.length === 0 ? (
          <p className="mb-0 mt-4 rounded-[12px] border border-dashed border-ds-line-strong bg-ds-surface-soft/50 px-4 py-6 text-center text-[12.5px] text-ds-muted">
            No disbursements yet. Start a payroll run to lock your first confidential batch.
          </p>
        ) : (
          <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
            <div
              role="img"
              aria-label="Disbursement breakdown across recent confidential batches"
              className="space-y-3.5"
            >
              {recentBatches.map((batch, index) => {
                const value = Number(batch.totalUsdc) || 0;
                const widthPercent = Math.max(6, Math.round((value / maxBatch) * 100));
                return (
                  <div key={batch.batchId} className="flex items-center gap-3">
                    <span
                      className="w-[104px] shrink-0 truncate text-[11px] tabular-nums text-ds-muted"
                      title={batch.batchId}
                    >
                      {shortenMiddle(batch.batchId, 12, 4)}
                    </span>
                    <span className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-ds-surface-muted">
                      <span
                        className={cn(
                          "block h-full rounded-full",
                          barTones[index % barTones.length] ?? "bg-ds-blue",
                        )}
                        style={{ width: `${widthPercent}%` }}
                      />
                    </span>
                    <span className="w-[92px] shrink-0 text-right text-[12px] font-medium tabular-nums text-ds-ink">
                      ${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="grid content-start gap-2">
              {recentBatches.map((batch) => (
                <div
                  key={batch.batchId}
                  className="flex items-center justify-between gap-3 rounded-[12px] border border-ds-line bg-ds-surface-soft/60 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-[11.5px] font-medium tabular-nums text-ds-ink">
                      {batch.batchId}
                    </div>
                    <div className="mt-0.5 text-[11px] text-ds-faint">
                      {batch.progress.claimedCount}/{batch.progress.totalClaims} claimed
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-[12px] font-medium tabular-nums text-ds-ink">
                      {formatUsdFromStroops(batch.totalUsdcStroops)}
                    </div>
                    <div className="mt-0.5 text-[10.5px] tabular-nums text-ds-faint">
                      {batch.totalUsdcStroops} stroops
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <section
          className="min-w-0 rounded-[16px] border border-ds-line bg-ds-surface p-5 shadow-ds-card"
          aria-labelledby="recent-batches-heading"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id="recent-batches-heading"
              className="m-0 text-[16px] font-[560] tracking-[-0.02em] text-ds-ink"
            >
              Recent Confidential Batches
            </h2>
            <Link
              href="/dashboard/batches"
              className="text-[12px] font-medium text-ds-blue underline-offset-4 hover:underline"
            >
              View all batches
            </Link>
          </div>
          {recentBatches.length === 0 ? (
            <div className="mt-4 rounded-[12px] border border-dashed border-ds-line-strong bg-ds-surface-soft/50 p-6 text-center">
              <span className="mx-auto grid h-10 w-10 place-items-center rounded-[10px] border border-ds-line bg-ds-surface text-ds-muted shadow-ds-card">
                <Icon name="layers" size={18} />
              </span>
              <p className="mb-0 mt-3 text-[13.5px] font-[560] text-ds-ink">No confidential batches yet</p>
              <p className="mx-auto mb-4 mt-1 max-w-[420px] text-[12.5px] leading-relaxed text-ds-muted">
                Upload a payroll CSV or import Studio invoices in the Payroll Run to lock your first Trustless
                Work escrow.
              </p>
              <Link href="/employer" className={buttonClassName({ variant: "primary", size: "sm" })}>
                Start first batch
                <Icon name="arrow-right" size={14} />
              </Link>
            </div>
          ) : (
            <div className="ds-scrollbar-none mt-3 overflow-x-auto rounded-[12px] border border-ds-line">
              <table className="w-full min-w-[680px] border-collapse" aria-label="Recent confidential batches">
                <thead>
                  <tr className="border-b border-ds-line bg-ds-surface-soft/70">
                    {["Batch", "Status", "Total USDC", "Claims", "Fystack", "Action"].map((heading) => (
                      <th
                        key={heading}
                        scope="col"
                        className="px-4 py-3 text-left text-[11.5px] font-medium text-ds-muted"
                      >
                        {heading === "Action" ? <span className="sr-only">Action</span> : heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {recentBatches.map((batch) => (
                    <tr
                      key={batch.batchId}
                      className="border-b border-ds-line/70 transition-colors last:border-b-0 hover:bg-ds-surface-soft/60"
                    >
                      <td className="px-4 py-3 align-top">
                        <div className="text-[11.5px] font-medium tabular-nums text-ds-ink">
                          {batch.batchId}
                        </div>
                        <div className="mt-0.5 text-[11px] tabular-nums text-ds-faint">
                          {formatTimestamp(batch.createdAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <Badge tone={batch.status === "locked" ? "green" : "amber"} dot>
                          {statusLabel(batch.status)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="text-[12.5px] font-medium text-ds-ink">
                          {formatUsdcHeadline(batch.totalUsdcStroops)}
                        </div>
                        <div className="mt-0.5 text-[11px] tabular-nums text-ds-faint">
                          {batch.totalUsdcStroops} stroops
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top text-[12px] tabular-nums text-ds-ink">
                        {batch.progress.claimedCount} / {batch.progress.totalClaims}
                      </td>
                      <td className="px-4 py-3 align-top text-[12px] text-ds-muted">
                        {batch.fystack ? statusLabel(batch.fystack.status) : "Not started"}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <Link
                          href={`/dashboard/batches/${batch.batchId}`}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] font-medium text-ds-blue underline-offset-4 hover:underline"
                        >
                          View batch
                          <Icon name="arrow-up-right" size={13} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="min-w-0 rounded-[16px] border border-ds-line bg-ds-surface p-5 shadow-ds-card">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="m-0 text-[11.5px] font-medium text-ds-faint">Accountability trail</p>
              <h2 className="mb-0 mt-1 text-[16px] font-[560] tracking-[-0.02em] text-ds-ink">
                Compliance Audit Log
              </h2>
            </div>
            <Link
              href="/dashboard/settings"
              className="text-[12px] font-medium text-ds-blue underline-offset-4 hover:underline"
            >
              Full log
            </Link>
          </div>
          {auditLog.length === 0 ? (
            <p className="mb-0 mt-4 text-[12.5px] leading-relaxed text-ds-muted">
              No audit events yet. Sign-ins, organization updates, invoices, emails, locks and compliance exports
              appear here automatically.
            </p>
          ) : (
            <ul
              className="ds-scrollbar-none m-0 mt-3 grid max-h-[360px] list-none gap-2 overflow-y-auto p-0"
              aria-label="Compliance audit log"
            >
              {auditLog.slice(0, 12).map((event) => (
                <li
                  key={event.id}
                  className="rounded-[12px] border border-ds-line bg-ds-surface-soft/60 px-3.5 py-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-ds-blue">{event.type}</span>
                    <span className="shrink-0 text-[10.5px] tabular-nums text-ds-faint">
                      {formatTimestamp(event.createdAt)}
                    </span>
                  </div>
                  <div className="mt-1.5 text-[12.5px] leading-snug text-ds-ink">{event.summary}</div>
                  <div className="mt-0.5 text-[11px] text-ds-muted">{event.actorEmail}</div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
