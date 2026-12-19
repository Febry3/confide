"use client";

import { useState } from "react";
import { Badge, Button, Card, cn } from "./primitives";
import { CapacityBar, DotMatrix, RadialRing, type CapacitySegment } from "./charts";
import { SectionShell, SmallLabel, type PushToast } from "./StoryParts";
import { BrandMark, Icon } from "./icons";

type PreviewView = "summary" | "batches" | "claims";

const previewViews: ReadonlyArray<{ id: PreviewView; label: string }> = [
  { id: "summary", label: "Summary" },
  { id: "batches", label: "Batches" },
  { id: "claims", label: "Claims" },
];

const previewBatches = [
  { name: "Q4 Contractor Payroll", ref: "#8f2a…c19e", amount: "$36,435.00", tone: "green" as const, status: "Settled" },
  { name: "Design retainer — Nov", ref: "#a12c…9f04", amount: "$4,800.00", tone: "blue" as const, status: "In review" },
  { name: "Translation vendor", ref: "#77de…1b62", amount: "$2,150.00", tone: "amber" as const, status: "Needs KYC" },
  { name: "Audit milestone", ref: "#c4b0…8e11", amount: "$4,865.00", tone: "orange" as const, status: "Funding" },
] as const;

const previewClaims = [
  { name: "Maya Chen", invoice: "INV-CLP-001 · Q4 Payroll", amount: "$1,260.00", tone: "green" as const, status: "Settled", initials: "MC", tint: "bg-ds-blue-soft text-ds-blue" },
  { name: "Emre Yilmaz", invoice: "INV-TRY-002 · Q4 Payroll", amount: "$2,400.00", tone: "orange" as const, status: "Claim ready", initials: "EY", tint: "bg-ds-orange-soft text-ds-orange-ink" },
  { name: "Putri Santoso", invoice: "INV-IDR-003 · Q4 Payroll", amount: "$1,150.00", tone: "amber" as const, status: "Needs KYC", initials: "PS", tint: "bg-ds-violet-soft text-ds-violet" },
  { name: "Lucas Rojas", invoice: "INV-CLP-004 · Q4 Payroll", amount: "$1,380.00", tone: "blue" as const, status: "Proof pending", initials: "LR", tint: "bg-ds-green-soft text-ds-green" },
] as const;

const coverageDots = [
  0.15, 0.2, 0.18, 0.25, 0.2, 0.3, 0.26, 0.22, 0.34, 0.3, 0.42, 0.4, 0.36, 0.5, 0.56, 0.48, 0.62, 0.58, 0.66, 0.72,
];

const previewCapacity: ReadonlyArray<CapacitySegment & { pct: number; hours: number }> = [
  { label: "Intake", value: 50, tone: "blue", pct: 50, hours: 120 },
  { label: "Validation", value: 30, tone: "orange", pct: 30, hours: 72 },
  { label: "Settlement", value: 20, tone: "muted", pct: 20, hours: 48 },
];

const workspaceNav: ReadonlyArray<{
  label: string;
  icon: "grid" | "plus" | "file" | "users" | "shield";
  view?: PreviewView;
  count?: string;
}> = [
  { label: "Overview", icon: "grid", view: "summary" },
  { label: "Intake", icon: "plus", count: "3" },
  { label: "Batches", icon: "file", view: "batches", count: "12" },
  { label: "Claims", icon: "shield", view: "claims", count: "4" },
  { label: "Contractors", icon: "users", count: "48" },
];

export function DashboardPattern({ pushToast }: { pushToast: PushToast }) {
  const [view, setView] = useState<PreviewView>("summary");
  const activeIndex = Math.max(
    0,
    previewViews.findIndex((item) => item.id === view),
  );

  function handleNav(item: (typeof workspaceNav)[number]) {
    if (item.view) {
      setView(item.view);
      return;
    }
    pushToast({
      tone: "info",
      title: `${item.label} is a preview stub`,
      message: "The live flow lives in the Employer Dashboard.",
    });
  }

  return (
    <SectionShell
      id="dashboard"
      index="12"
      eyebrow="Patterns"
      title="Dashboard shell"
      description="The reference Bento layout applied to Confide: an icon rail for global areas, a quiet sidebar for objects, and a canvas of single-purpose cards. Switch views from the sidebar or the tabs."
    >
      <Card padded={false} className="overflow-hidden rounded-[28px] shadow-ds-raised" aria-label="Dashboard shell preview">
        <div className="flex h-11 items-center gap-3 border-b border-ds-line bg-ds-surface-soft/70 px-4">
          <div className="flex gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-ds-line-strong" />
            <span className="h-2.5 w-2.5 rounded-full bg-ds-line-strong" />
            <span className="h-2.5 w-2.5 rounded-full bg-ds-line-strong" />
          </div>
          <div className="mx-auto hidden items-center gap-1.5 rounded-full border border-ds-line bg-ds-surface px-3 py-1 font-ds-mono text-[10px] text-ds-muted sm:flex">
            <Icon name="lock" size={11} />
            app.confide.xyz/employer
          </div>
          <Badge className="ml-auto sm:ml-0">Pattern preview</Badge>
        </div>

        <div className="flex bg-ds-canvas/50">
          <div
            aria-hidden="true"
            className="hidden w-[58px] shrink-0 flex-col items-center gap-2.5 border-r border-ds-line bg-ds-surface-soft/60 py-4 md:flex"
          >
            <BrandMark size={30} />
            <span className="mt-3 grid h-9 w-9 place-items-center rounded-[11px] bg-ds-blue-soft text-ds-blue">
              <Icon name="grid" size={17} />
            </span>
            {[
              { icon: "wallet" as const, label: "Treasury" },
              { icon: "users" as const, label: "Contractors" },
              { icon: "file" as const, label: "Batches" },
              { icon: "shield" as const, label: "Compliance" },
            ].map((item) => (
              <span
                key={item.label}
                title={item.label}
                className="grid h-9 w-9 place-items-center rounded-[11px] text-ds-faint"
              >
                <Icon name={item.icon} size={17} />
              </span>
            ))}
            <span className="mt-auto grid h-9 w-9 place-items-center rounded-[11px] text-ds-faint">
              <Icon name="settings" size={17} />
            </span>
            <span className="grid h-7 w-7 place-items-center rounded-full bg-ds-ink text-[10px] font-semibold text-white">
              FC
            </span>
          </div>

          <div className="hidden w-[218px] shrink-0 flex-col border-r border-ds-line bg-ds-surface p-3.5 lg:flex">
            <div className="flex items-center justify-between gap-2 px-1.5">
              <span className="text-[15px] font-[560] tracking-[-0.02em] text-ds-ink">Payroll</span>
              <span className="flex items-center gap-1.5 text-ds-faint">
                <Icon name="filter" size={14} />
                <Icon name="layout" size={14} />
              </span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3.5 w-full justify-start"
              leadingIcon={<Icon name="plus" size={14} />}
              onClick={() =>
                pushToast({ tone: "info", title: "New batch", message: "Opens payroll intake in the live workspace." })
              }
            >
              New batch
            </Button>

            <div className="mt-5 flex flex-col gap-0.5">
              {workspaceNav.map((item) => {
                const active = item.view !== undefined && item.view === view;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleNav(item)}
                    aria-pressed={item.view ? active : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[12.5px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20",
                      active
                        ? "bg-ds-surface-muted/80 font-medium text-ds-ink"
                        : "text-ds-muted hover:bg-ds-surface-soft hover:text-ds-ink",
                    )}
                  >
                    <Icon name={item.icon} size={15} className={active ? "text-ds-blue" : "text-ds-faint"} />
                    <span className="flex-1">{item.label}</span>
                    {item.count ? (
                      <span className="font-ds-mono text-[10px] tabular-nums text-ds-faint">{item.count}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 px-2.5">
              <SmallLabel>Projects</SmallLabel>
            </div>
            <div className="mt-1.5 flex flex-col gap-0.5">
              {[
                { label: "Q4 Payroll", dot: "bg-ds-blue" },
                { label: "Vendor escrow", dot: "bg-ds-orange" },
                { label: "Compliance", dot: "bg-ds-violet" },
              ].map((project) => (
                <div key={project.label} className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[12.5px] text-ds-muted">
                  <span className={cn("h-1.5 w-1.5 rounded-full", project.dot)} aria-hidden="true" />
                  {project.label}
                </div>
              ))}
            </div>

            <div className="mt-auto rounded-[14px] border border-ds-line bg-ds-surface-soft p-3">
              <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-ds-ink">
                <span className="h-1.5 w-1.5 rounded-full bg-ds-green shadow-[0_0_0_3px_rgba(21,128,61,0.12)]" aria-hidden="true" />
                Stellar Testnet
              </div>
              <p className="mb-0 mt-1 text-[11px] leading-snug text-ds-muted">Fystack MPC · Trustless Work · ZK</p>
            </div>
          </div>

          <div className="min-w-0 flex-1 p-4 sm:p-5 xl:p-6">
            <div className="flex items-center justify-between gap-3">
              <nav aria-label="Preview breadcrumb" className="flex items-center gap-1.5 text-[11.5px] text-ds-muted">
                <Icon name="wallet" size={14} className="text-ds-faint" />
                <span>Payroll</span>
                <Icon name="chevron-right" size={12} className="text-ds-faint" />
                <span className="font-medium text-ds-ink">
                  {view === "summary" ? "Overview" : view === "batches" ? "Batches" : "Claims"}
                </span>
              </nav>
              <div className="hidden items-center gap-2 rounded-full border border-ds-line bg-ds-surface px-3 py-1.5 text-[11.5px] text-ds-faint md:flex">
                <Icon name="search" size={13} />
                Search batches, claims…
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="m-0 text-[clamp(20px,2.2vw,25px)] font-[560] leading-tight tracking-[-0.035em] text-ds-ink">
                  {view === "summary"
                    ? "Your payroll overview"
                    : view === "batches"
                      ? "Active batches"
                      : "Private claims"}
                </h3>
                <p className="mb-0 mt-1 text-[12.5px] text-ds-muted">
                  {view === "summary"
                    ? "Confidential escrow, proofs and claims in one calm place."
                    : view === "batches"
                      ? "Every batch moves from intake to settlement with a verifiable trail."
                      : "Track claim links and zero-knowledge settlement without exposing amounts on-chain."}
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                leadingIcon={<Icon name="plus" size={14} />}
                onClick={() =>
                  pushToast({ tone: "info", title: "New batch", message: "Opens payroll intake in the live workspace." })
                }
              >
                New batch
              </Button>
            </div>

            <div className="relative mt-5 grid max-w-[300px] grid-cols-3 border-b border-ds-line" role="group" aria-label="Dashboard preview view">
              <span
                aria-hidden="true"
                className="absolute bottom-[-1px] left-0 h-[2px] rounded-full bg-ds-ink transition-transform duration-300 ease-ds-out"
                style={{ width: `${100 / previewViews.length}%`, transform: `translateX(${activeIndex * 100}%)` }}
              />
              {previewViews.map((item) => {
                const active = item.id === view;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setView(item.id)}
                    className={cn(
                      "h-9 rounded-t-[8px] text-[12.5px] font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20",
                      active ? "text-ds-ink" : "text-ds-muted hover:text-ds-ink",
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div key={view} className="mt-5 animate-ds-fade">
              {view === "summary" ? (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {[
                      {
                        label: "Active batches",
                        value: "4",
                        sub: "+2 this week",
                        icon: "file" as const,
                        iconClass: "bg-ds-blue-soft text-ds-blue",
                      },
                      {
                        label: "Contractors",
                        value: "128",
                        sub: "12 awaiting claim",
                        icon: "users" as const,
                        iconClass: "bg-ds-green-soft text-ds-green",
                      },
                      {
                        label: "Protected volume",
                        value: "$48,250.00",
                        sub: "↗ 8.2% this week",
                        icon: "wallet" as const,
                        iconClass: "bg-ds-orange-soft text-ds-orange-ink",
                      },
                    ].map((stat) => (
                      <div key={stat.label} className="rounded-[18px] border border-ds-line bg-ds-surface p-4 shadow-[0_1px_2px_rgba(27,27,25,0.03)]">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="m-0 text-[12px] font-medium text-ds-muted">{stat.label}</p>
                            <p className="mb-0 mt-2.5 truncate text-[clamp(24px,2.4vw,30px)] font-[560] leading-none tracking-[-0.05em] tabular-nums text-ds-ink">
                              {stat.value}
                            </p>
                          </div>
                          <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-[10px]", stat.iconClass)}>
                            <Icon name={stat.icon} size={16} />
                          </span>
                        </div>
                        <p className="mb-0 mt-3.5 flex items-center gap-1 text-[11.5px] font-medium text-ds-green">
                          <Icon name="arrow-up-right" size={12} />
                          {stat.sub}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-3 xl:grid-cols-[1.15fr_0.85fr]">
                    <div className="rounded-[18px] border border-ds-line bg-ds-surface p-4 shadow-[0_1px_2px_rgba(27,27,25,0.03)]">
                      <div className="flex items-center justify-between gap-2">
                        <p className="m-0 text-[13px] font-[560] tracking-[-0.015em] text-ds-ink">Workload</p>
                        <Badge tone="green" dot>
                          On track
                        </Badge>
                      </div>
                      <div className="mt-3.5 space-y-2">
                        {[
                          { label: "In review", count: "2", due: "Due 12 Nov", value: 0.3, tone: "orange" as const },
                          { label: "Ready to claim", count: "1", due: "Due 14 Nov", value: 0.16, tone: "blue" as const },
                          { label: "Settled", count: "14", due: "This cycle", value: 0.82, tone: "green" as const },
                        ].map((item) => (
                          <div
                            key={item.label}
                            className="flex items-center gap-2.5 rounded-[12px] border border-ds-line/80 bg-ds-surface-soft/60 px-2.5 py-2"
                          >
                            <RadialRing
                              value={item.value}
                              label={item.count}
                              tone={item.tone}
                              size={34}
                              srLabel={`${item.label}: ${item.count}`}
                            />
                            <p className="m-0 min-w-0 flex-1 truncate text-[12px] font-medium text-ds-ink">{item.label}</p>
                            <p className="m-0 shrink-0 text-[10.5px] text-ds-muted">{item.due}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-[18px] border border-ds-line bg-ds-surface p-4 shadow-[0_1px_2px_rgba(27,27,25,0.03)]">
                      <div className="flex items-center justify-between gap-2">
                        <p className="m-0 text-[13px] font-[560] tracking-[-0.015em] text-ds-ink">Validation coverage</p>
                        <Badge tone="green">↗ 1.3 pts</Badge>
                      </div>
                      <p className="mb-0 mt-3 text-[26px] font-[560] leading-none tracking-[-0.05em] tabular-nums text-ds-ink">
                        61.9%
                      </p>
                      <p className="mb-0 mt-1 text-[11.5px] text-ds-muted">Rows resolved without manual review</p>
                      <div className="mt-4">
                        <DotMatrix
                          values={coverageDots}
                          rows={4}
                          tone="blue"
                          label="Validation coverage trend over the last 20 days, rising steadily"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[18px] border border-ds-line bg-ds-surface p-4 shadow-[0_1px_2px_rgba(27,27,25,0.03)]">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="m-0 text-[13px] font-[560] tracking-[-0.015em] text-ds-ink">Batch capacity</p>
                        <p className="m-0 mt-0.5 text-[11.5px] text-ds-muted">Sprint 14 · 6 days left</p>
                      </div>
                      <Badge>
                        <Icon name="clock" size={12} />
                        This cycle
                      </Badge>
                    </div>
                    <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
                      <div className="flex items-baseline gap-2">
                        <span className="text-[30px] font-[560] leading-none tracking-[-0.05em] tabular-nums text-ds-ink">240h</span>
                        <span className="text-[12px] text-ds-muted">Team capacity</span>
                      </div>
                      <div className="flex flex-wrap gap-x-5 gap-y-1.5">
                        {previewCapacity.map((segment) => (
                          <span key={segment.label} className="flex items-baseline gap-1.5 text-[11.5px] text-ds-muted">
                            <span className="font-ds-mono tabular-nums text-ds-ink">{segment.pct}%</span>
                            {segment.label}
                            <span className="font-ds-mono text-[10.5px] text-ds-faint">{segment.hours}h</span>
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="mt-4">
                      <CapacityBar
                        label="Capacity allocation: Intake 50 percent, Validation 30 percent, Settlement 20 percent"
                        segments={previewCapacity}
                      />
                    </div>
                  </div>
                </div>
              ) : null}

              {view === "batches" ? (
                <div className="overflow-hidden rounded-[18px] border border-ds-line bg-ds-surface shadow-[0_1px_2px_rgba(27,27,25,0.03)]">
                  <div className="ds-scrollbar-none overflow-x-auto">
                    <table className="w-full min-w-[560px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-ds-line">
                          {["Batch", "Reference", "Amount", "Status"].map((heading) => (
                            <th
                              key={heading}
                              scope="col"
                              className={cn(
                                "px-4 py-3 font-ds-mono text-[10px] font-medium uppercase tracking-[0.08em] text-ds-faint",
                                heading === "Amount" && "text-right",
                              )}
                            >
                              {heading}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {previewBatches.map((batch) => (
                          <tr key={batch.ref} className="border-b border-ds-line/70 last:border-b-0 hover:bg-ds-surface-soft">
                            <td className="px-4 py-3.5 text-[12.5px] font-medium text-ds-ink">{batch.name}</td>
                            <td className="px-4 py-3.5 font-ds-mono text-[11px] text-ds-muted">{batch.ref}</td>
                            <td className="px-4 py-3.5 text-right font-ds-mono text-[11.5px] tabular-nums text-ds-ink">{batch.amount}</td>
                            <td className="px-4 py-3.5">
                              <Badge tone={batch.tone} dot>
                                {batch.status}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}

              {view === "claims" ? (
                <div className="divide-y divide-ds-line/70 overflow-hidden rounded-[18px] border border-ds-line bg-ds-surface shadow-[0_1px_2px_rgba(27,27,25,0.03)]">
                  {previewClaims.map((claim) => (
                    <div key={claim.invoice} className="flex flex-wrap items-center gap-3 px-4 py-3.5 transition-colors hover:bg-ds-surface-soft">
                      <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full text-[11px] font-semibold", claim.tint)}>
                        {claim.initials}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="m-0 truncate text-[12.5px] font-medium text-ds-ink">{claim.name}</p>
                        <p className="m-0 mt-0.5 truncate font-ds-mono text-[10.5px] text-ds-faint">{claim.invoice}</p>
                      </div>
                      <span className="font-ds-mono text-[11.5px] tabular-nums text-ds-ink">{claim.amount}</span>
                      <Badge tone={claim.tone} dot className="w-[112px] justify-center">
                        {claim.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </Card>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {[
          {
            index: "01",
            title: "Shell",
            copy: "Icon rail for global areas, sidebar for payroll objects, canvas for the work itself. Never more than two navigation columns.",
          },
          {
            index: "02",
            title: "Bento cadence",
            copy: "Three metric cards maximum per row. Below them, pair one operational queue with one trend card and close with capacity.",
          },
          {
            index: "03",
            title: "Responsive collapse",
            copy: "Below 1024px the rail and sidebar collapse; tabs and cards carry navigation. Tables scroll horizontally with hidden scrollbars.",
          },
        ].map((note) => (
          <div key={note.index} className="rounded-[18px] border border-ds-line bg-ds-surface p-4">
            <span className="font-ds-mono text-[10.5px] tracking-[0.06em] text-ds-blue">{note.index}</span>
            <h3 className="mb-0 mt-2 text-[13.5px] font-[560] tracking-[-0.015em] text-ds-ink">{note.title}</h3>
            <p className="mb-0 mt-1.5 text-[12.5px] leading-relaxed text-ds-muted">{note.copy}</p>
          </div>
        ))}
      </div>
    </SectionShell>
  );
}
