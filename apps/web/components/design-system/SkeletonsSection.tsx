"use client";

import { useState } from "react";
import { Badge, Button, Card, Skeleton, cn } from "./primitives";
import { DotMatrix } from "./charts";
import { SectionShell, SmallLabel, StoryCard } from "./StoryParts";
import { Icon } from "./icons";

const volumeDots = [
  0.12, 0.18, 0.1, 0.14, 0.2, 0.16, 0.22, 0.14, 0.2, 0.3, 0.24, 0.18, 0.2, 0.26, 0.34, 0.5, 0.8, 0.66, 0.44, 0.3,
  0.36, 0.24, 0.3, 0.22,
];

const queueRows = [
  { name: "Q4 Contractor Payroll", ref: "#8f2a…c19e", amount: "$36,435.00", tone: "green" as const, status: "Settled", initials: "QP", tint: "bg-ds-blue-soft text-ds-blue" },
  { name: "Design retainer (Nov)", ref: "#a12c…9f04", amount: "$4,800.00", tone: "blue" as const, status: "In review", initials: "DR", tint: "bg-ds-teal-soft text-ds-teal-ink" },
  { name: "Translation vendor", ref: "#77de…1b62", amount: "$2,150.00", tone: "amber" as const, status: "Needs KYC", initials: "TV", tint: "bg-ds-amber-soft text-ds-amber" },
  { name: "Audit milestone", ref: "#c4b0…8e11", amount: "$4,865.00", tone: "teal" as const, status: "Funding", initials: "AM", tint: "bg-ds-violet-soft text-ds-violet" },
] as const;

const skeletonRules = [
  {
    title: "Match the final layout",
    copy: "Trace the real card, row and text geometry so content swaps in without layout shift.",
  },
  {
    title: "Hide shapes from assistive tech",
    copy: "Every skeleton block is aria-hidden. Mark the loading region with aria-busy and announce completion politely.",
  },
  {
    title: "One shimmer per region",
    copy: "Wrap the placeholder group in a single sweep instead of animating twenty competing gradients.",
  },
] as const;

function LoadingOverview() {
  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-9 w-9 rounded-[8px]" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-2.5 w-20" />
          </div>
        </div>
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>
      <div className="space-y-2.5 pt-1">
        <Skeleton className="h-9 w-44" />
        <Skeleton className="h-3 w-32" />
      </div>
      <Skeleton className="h-[78px] w-full rounded-[10px]" />
      <div className="flex flex-wrap items-center gap-4 border-t border-ds-line/70 pt-4">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-16" />
      </div>
    </div>
  );
}

function LoadedOverview() {
  return (
    <div className="animate-ds-fade">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-[8px] bg-ds-teal-soft text-ds-teal-ink">
            <Icon name="wallet" size={17} />
          </span>
          <div>
            <p className="m-0 text-[13px] font-medium text-ds-muted">Protected volume</p>
            <p className="m-0 mt-0.5 text-[11px] text-ds-faint">Across 4 active batches</p>
          </div>
        </div>
        <Badge tone="green">↗ 8.2%</Badge>
      </div>
      <p className="mb-0 mt-5 text-[36px] font-[560] leading-none tracking-[-0.05em] tabular-nums text-ds-ink">
        $48,250<span className="text-[22px] text-ds-muted">.00</span>
      </p>
      <p className="mb-0 mt-1.5 text-[12.5px] text-ds-muted">Total funded this week</p>
      <div className="mt-5">
        <DotMatrix
          values={volumeDots}
          tone="teal"
          label="Protected volume trend over the last 24 days, peaking mid-period"
        />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-ds-line/70 pt-4 text-[11.5px] text-ds-muted">
        <span>
          Batches <strong className="font-medium tabular-nums text-ds-ink">12</strong>
        </span>
        <span>
          Average <strong className="font-medium tabular-nums text-ds-ink">$4,020</strong>
        </span>
        <span>
          Peak <strong className="font-medium tabular-nums text-ds-ink">$9,480</strong>
        </span>
      </div>
    </div>
  );
}

function LoadingQueue() {
  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-2.5 w-36" />
        </div>
        <Skeleton className="h-6 w-16 rounded-full" />
      </div>
      <div className="space-y-1">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="flex items-center gap-3 py-2.5">
            <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className={cn("h-3", row % 2 === 0 ? "w-32" : "w-24")} />
              <Skeleton className="h-2.5 w-20" />
            </div>
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

function LoadedQueue() {
  return (
    <div className="animate-ds-fade">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="m-0 text-[13.5px] font-[560] tracking-[-0.015em] text-ds-ink">Funding queue</p>
          <p className="m-0 mt-0.5 text-[11.5px] text-ds-muted">Latest batches moving through escrow</p>
        </div>
        <Badge tone="blue" dot>
          4 active
        </Badge>
      </div>
      <div className="mt-3 divide-y divide-ds-line/70">
        {queueRows.map((row) => (
          <div key={row.ref} className="flex items-center gap-3 py-3">
            <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full text-[11px] font-semibold", row.tint)}>
              {row.initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="m-0 truncate text-[12.5px] font-medium text-ds-ink">{row.name}</p>
              <p className="m-0 mt-0.5 truncate text-[11px] tabular-nums text-ds-faint">{row.ref}</p>
            </div>
            <span className="text-[11.5px] font-medium tabular-nums text-ds-ink">{row.amount}</span>
            <Badge tone={row.tone} dot className="hidden w-[96px] justify-center sm:inline-flex">
              {row.status}
            </Badge>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonsSection() {
  const [loading, setLoading] = useState(true);

  return (
    <SectionShell
      id="skeletons"
      index="10"
      eyebrow="Components"
      title="Skeleton loaders"
      description="Skeletons mirror the final layout while data loads, so cards keep their geometry and the page never jumps. One soft shimmer sweep per region is enough."
    >
      <div className="space-y-4">
        <StoryCard
          title="Bento and queue skeleton"
          description="The placeholder follows the real card anatomy: icon, title, value, chart and footer. Toggle the state to compare."
          headerRight={
            <Button
              variant={loading ? "primary" : "secondary"}
              size="sm"
              leadingIcon={<Icon name={loading ? "play" : "refresh"} size={14} />}
              onClick={() => setLoading((value) => !value)}
            >
              {loading ? "Preview loaded state" : "Replay skeleton"}
            </Button>
          }
        >
          <div
            aria-busy={loading}
            aria-live="polite"
            className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]"
          >
            <div className="rounded-[12px] border border-ds-line bg-ds-surface p-5 shadow-none">
              {loading ? <LoadingOverview /> : <LoadedOverview />}
            </div>
            <div className="rounded-[12px] border border-ds-line bg-ds-surface p-5 shadow-none">
              {loading ? <LoadingQueue /> : <LoadedQueue />}
            </div>
          </div>
        </StoryCard>

        <StoryCard
          title="Common skeleton shapes"
          description="Compose primitives instead of drawing custom placeholders for every screen."
        >
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-[12px] border border-ds-line bg-ds-surface p-4">
              <SmallLabel>Text lines</SmallLabel>
              <div className="mt-3.5 space-y-2.5">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-5/6" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-2/3" />
              </div>
              <div className="mt-5 flex items-center gap-2">
                <Skeleton className="h-8 w-8 rounded-full" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>

            <div className="rounded-[12px] border border-ds-line bg-ds-surface p-4">
              <SmallLabel>Metric trio</SmallLabel>
              <div className="mt-3.5 grid grid-cols-3 gap-2.5">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="space-y-2 rounded-[10px] border border-ds-line/80 bg-ds-surface-soft/70 p-3">
                    <Skeleton className="h-2.5 w-12" />
                    <Skeleton className="h-6 w-10" />
                    <Skeleton className="h-2.5 w-14" />
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[12px] border border-ds-line bg-ds-surface p-4">
              <SmallLabel>Form field</SmallLabel>
              <div className="mt-3.5 space-y-4">
                <div className="space-y-2">
                  <Skeleton className="h-2.5 w-20" />
                  <Skeleton className="h-10 w-full rounded-[10px]" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-2.5 w-28" />
                  <Skeleton className="h-10 w-full rounded-[10px]" />
                </div>
                <div className="flex items-center gap-2">
                  <Skeleton className="h-8 w-24 rounded-[8px]" />
                  <Skeleton className="h-8 w-20 rounded-[8px]" />
                </div>
              </div>
            </div>
          </div>
        </StoryCard>

        <div className="grid gap-4 md:grid-cols-3">
          {skeletonRules.map((rule, index) => (
            <Card key={rule.title} className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-[8px] bg-ds-blue-soft text-ds-blue">
                  <Icon name="check-circle" size={16} />
                </span>
                <span className="text-[11px] font-medium tabular-nums text-ds-faint">
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>
              <h3 className="mb-0 mt-3.5 text-[14px] font-[560] tracking-[-0.015em] text-ds-ink">{rule.title}</h3>
              <p className="mb-0 mt-1.5 text-[12.5px] leading-relaxed text-ds-muted">{rule.copy}</p>
            </Card>
          ))}
        </div>
      </div>
    </SectionShell>
  );
}
