"use client";

import { useState } from "react";
import { Badge, Card, SegmentedControl, cn } from "./primitives";
import { CapacityBar, DotMatrix, RadialRing, type CapacitySegment } from "./charts";
import { SectionShell, SmallLabel, StoryCard } from "./StoryParts";
import { Icon, type IconName } from "./icons";

type RangeKey = "24h" | "7d" | "30d";
type SourceKey = "all" | "csv" | "invoice" | "api";

const rangeOptions: ReadonlyArray<{ value: RangeKey; label: string }> = [
  { value: "24h", label: "24h" },
  { value: "7d", label: "7d" },
  { value: "30d", label: "30d" },
];

const sourceOptions: ReadonlyArray<{ value: SourceKey; label: string; icon: IconName; colorClass: string }> = [
  { value: "all", label: "All sources", icon: "layers", colorClass: "text-ds-muted" },
  { value: "csv", label: "CSV", icon: "file", colorClass: "text-ds-green" },
  { value: "invoice", label: "Invoice", icon: "file", colorClass: "text-ds-orange-ink" },
  { value: "api", label: "API", icon: "code", colorClass: "text-ds-violet" },
];

const rangeData: Record<RangeKey, { pct: number; delta: number; requests: number; routed: number; flagged: number }> = {
  "24h": { pct: 58.4, delta: 2.1, requests: 41, routed: 18, flagged: 0.62 },
  "7d": { pct: 61.9, delta: 1.3, requests: 58, routed: 23, flagged: 0.4 },
  "30d": { pct: 64.2, delta: 0.8, requests: 63, routed: 22, flagged: 0.31 },
};

const sourceProfiles: Record<SourceKey, { share: number; pctShift: number; flaggedShift: number }> = {
  all: { share: 1, pctShift: 0, flaggedShift: 0 },
  csv: { share: 0.46, pctShift: 3.1, flaggedShift: -0.08 },
  invoice: { share: 0.31, pctShift: -2.4, flaggedShift: 0.24 },
  api: { share: 0.23, pctShift: 1.2, flaggedShift: -0.05 },
};

const volumeDots = [
  0.12, 0.18, 0.1, 0.14, 0.2, 0.16, 0.22, 0.14, 0.2, 0.3, 0.24, 0.18, 0.2, 0.26, 0.34, 0.5, 0.8, 0.66, 0.44, 0.3,
  0.36, 0.24, 0.3, 0.22, 0.26, 0.18, 0.2, 0.14, 0.18, 0.12, 0.16, 0.1,
];

const capacitySegments: ReadonlyArray<CapacitySegment & { pct: number; hours: number }> = [
  { label: "Intake", value: 50, tone: "blue", pct: 50, hours: 120 },
  { label: "Validation", value: 30, tone: "orange", pct: 30, hours: 72 },
  { label: "Settlement", value: 20, tone: "muted", pct: 20, hours: 48 },
];

const flowPaths = [
  { d: "M 70 80 C 150 80 180 90 255 92", tone: "muted", delay: "0s" },
  { d: "M 70 165 C 150 165 180 106 255 102", tone: "blue", delay: "0.2s" },
  { d: "M 70 250 C 150 250 180 120 255 112", tone: "muted", delay: "0.4s" },
  { d: "M 255 140 C 315 160 350 205 455 210", tone: "blue", delay: "0.15s" },
  { d: "M 255 86 C 380 86 500 96 620 100", tone: "blue", delay: "0.3s" },
  { d: "M 455 216 C 510 216 560 214 620 212", tone: "blue", delay: "0.45s" },
  { d: "M 620 100 C 700 100 730 112 790 118", tone: "blue", delay: "0.6s" },
  { d: "M 620 204 C 680 200 720 180 790 172", tone: "blue", delay: "0.75s" },
  { d: "M 620 224 C 690 250 720 282 790 284", tone: "red", delay: "0.5s" },
] as const;

function formatRate(value: number, whole: boolean): string {
  return whole ? String(Math.round(value)) : value.toFixed(1);
}

function RoutingFlow() {
  const [range, setRange] = useState<RangeKey>("7d");
  const [source, setSource] = useState<SourceKey>("all");

  const base = rangeData[range];
  const profile = sourceProfiles[source];
  const pct = Math.max(0, Math.min(100, base.pct + profile.pctShift));
  const delta = base.delta + profile.pctShift * 0.1;
  const whole = source === "all";
  const requests = base.requests * profile.share;
  const routed = base.routed * profile.share;
  const flagged = Math.max(0.05, base.flagged + profile.flaggedShift);
  const sourceLabel = sourceOptions.find((option) => option.value === source)?.label ?? "All sources";
  const rangeLabel = range === "7d" ? "last 7 days" : range === "24h" ? "last 24 hours" : "last 30 days";

  return (
    <Card padded={false} className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 sm:px-7 sm:pt-6">
        <div className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 place-items-center rounded-[9px] bg-ds-blue-soft text-ds-blue">
            <Icon name="sparkles" size={15} />
          </span>
          <h3 className="m-0 text-[14px] font-[560] tracking-[-0.015em] text-ds-ink">Intake routing</h3>
          <span aria-hidden="true" className="hidden h-4 w-px bg-ds-line sm:block" />
          <span className="hidden text-[12.5px] text-ds-muted sm:inline">Document pipeline</span>
        </div>
        <SegmentedControl label="Time range" size="sm" value={range} onChange={setRange} options={rangeOptions} />
      </div>

      <div className="px-5 pb-5 pt-5 sm:px-7 sm:pb-7">
        <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
          <span className="text-[42px] font-[560] leading-none tracking-[-0.055em] tabular-nums text-ds-ink">
            {pct.toFixed(1)}
            <span className="ml-0.5 text-[24px] tracking-[-0.03em] text-ds-muted">%</span>
          </span>
          <Badge tone="green" className="mb-1.5">
            ↗ {delta.toFixed(1)} pts
          </Badge>
        </div>
        <p className="mb-0 mt-2 text-[13px] text-ds-muted" aria-live="polite">
          Resolved without manual review · {sourceLabel}, {rangeLabel}
        </p>

        <div className="ds-scrollbar-none -mx-1 mt-5 overflow-x-auto px-1">
          <div className="relative min-w-[760px]" style={{ aspectRatio: "900 / 330" }}>
            <svg
              viewBox="0 0 900 330"
              className="absolute inset-0 h-full w-full"
              role="img"
              aria-label={`Routing flow for ${sourceLabel}: CSV, Invoice and API intake converge at schema validation. Valid rows go straight to deterministic checks and approval. Rows that need extraction pass through the AI audit, then deterministic checks, with flagged exceptions leaving the flow to manual review. Currently ${pct.toFixed(1)} percent resolve without manual review.`}
            >
              <defs>
                <pattern id="ds-routing-dots" width="14" height="14" patternUnits="userSpaceOnUse">
                  <circle cx="2" cy="2" r="1" fill="rgba(27,27,25,0.10)" />
                </pattern>
              </defs>
              <rect width="900" height="330" fill="url(#ds-routing-dots)" />

              {[255, 455, 620, 790].map((x) => (
                <line
                  key={x}
                  x1={x}
                  x2={x}
                  y1="42"
                  y2="298"
                  stroke="var(--color-ds-line)"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
              ))}

              {flowPaths.map((path, index) => (
                <path
                  key={index}
                  d={path.d}
                  fill="none"
                  stroke={
                    path.tone === "red"
                      ? "var(--color-ds-red)"
                      : path.tone === "blue"
                        ? "var(--color-ds-blue)"
                        : "var(--color-ds-line-strong)"
                  }
                  strokeWidth={path.tone === "muted" ? 2 : 2.4}
                  strokeLinecap="round"
                  strokeDasharray="2 10"
                  opacity={source === "all" ? 1 : path.tone === "muted" ? 0.7 : 0.85}
                  className="animate-ds-flow"
                  style={{ animationDelay: path.delay }}
                />
              ))}

              <line x1="255" x2="255" y1="48" y2="136" stroke="var(--color-ds-blue)" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="455" x2="455" y1="168" y2="252" stroke="var(--color-ds-blue)" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="620" x2="620" y1="72" y2="130" stroke="var(--color-ds-blue)" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="620" x2="620" y1="186" y2="238" stroke="var(--color-ds-blue)" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="790" x2="790" y1="50" y2="206" stroke="var(--color-ds-blue)" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="790" x2="790" y1="270" y2="298" stroke="var(--color-ds-red)" strokeWidth="3.5" strokeLinecap="round" />

              {[
                [70, 80],
                [70, 165],
                [70, 250],
                [255, 92],
                [455, 210],
                [620, 100],
                [620, 212],
                [790, 118],
                [790, 284],
              ].map(([cx, cy]) => (
                <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3.2" fill="var(--color-ds-surface)" stroke="var(--color-ds-line-strong)" strokeWidth="1.4" />
              ))}
            </svg>

            <div aria-hidden="true">
              {[
                { label: "CSV", icon: "file" as const, top: "24%", color: "bg-ds-green-soft text-ds-green" },
                { label: "Invoice", icon: "file" as const, top: "50%", color: "bg-ds-orange-soft text-ds-orange-ink" },
                { label: "API", icon: "code" as const, top: "76%", color: "bg-ds-violet-soft text-ds-violet" },
              ].map((item) => (
                <span
                  key={item.label}
                  className="absolute left-[2%] flex -translate-y-1/2 items-center gap-1.5 rounded-[10px] border border-ds-line bg-ds-surface px-2.5 py-1.5 text-[11px] font-medium text-ds-ink shadow-ds-card"
                  style={{ top: item.top }}
                >
                  <span className={cn("grid h-[18px] w-[18px] place-items-center rounded-[5px]", item.color)}>
                    <Icon name={item.icon} size={11} />
                  </span>
                  {item.label}
                </span>
              ))}

              <span className="absolute left-[28.3%] top-[6%] flex -translate-x-1/2 items-center gap-1.5 rounded-[10px] border border-ds-line bg-ds-surface px-2.5 py-1.5 text-[11px] font-medium text-ds-ink shadow-ds-card">
                <Icon name="check-circle" size={13} className="text-ds-blue" />
                Schema valid
              </span>
              <span className="absolute left-[50.6%] top-[42%] flex -translate-x-1/2 items-center gap-1.5 rounded-[10px] border border-ds-line bg-ds-surface px-2.5 py-1.5 text-[11px] font-medium text-ds-ink shadow-ds-card">
                <Icon name="search" size={13} className="text-ds-muted" />
                AI extract
              </span>
              <span className="absolute left-[68.9%] top-[9%] flex -translate-x-1/2 items-center gap-1.5 rounded-[10px] border border-ds-line bg-ds-surface px-2.5 py-1.5 text-[11px] font-medium text-ds-ink shadow-ds-card">
                <Icon name="shield" size={13} className="text-ds-blue" />
                Deterministic
              </span>
              <span className="absolute left-[68.9%] top-[78%] flex -translate-x-1/2 items-center gap-1.5 rounded-[10px] border border-ds-line bg-ds-surface px-2.5 py-1.5 text-[11px] font-medium text-ds-ink shadow-ds-card">
                <Icon name="sparkles" size={13} className="text-ds-muted" />
                AI audit
              </span>
              <span className="absolute right-[0.5%] top-[36%] flex -translate-y-1/2 items-center gap-1.5 rounded-[10px] border border-ds-green/20 bg-ds-green-soft px-2.5 py-1.5 text-[11px] font-medium text-ds-green shadow-ds-card">
                <Icon name="check-circle" size={13} />
                Approved
              </span>
              <span className="absolute right-[0.5%] top-[86%] flex -translate-y-1/2 items-center gap-1.5 rounded-[10px] border border-ds-red/20 bg-ds-red-soft px-2.5 py-1.5 text-[11px] font-medium text-ds-red shadow-ds-card">
                <Icon name="alert" size={13} />
                Flagged
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {sourceOptions.map((option) => {
            const active = option.value === source;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => setSource(option.value)}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-[10px] border px-3 text-[12px] font-medium transition-all duration-200 ease-ds-out focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20",
                  active
                    ? "border-ds-blue/20 bg-ds-blue-soft text-ds-blue shadow-[inset_0_0_0_1px_rgba(37,99,235,0.06)]"
                    : "border-transparent bg-ds-surface-muted/70 text-ds-muted hover:bg-ds-surface-muted hover:text-ds-ink",
                )}
              >
                <Icon name={option.icon} size={13} className={active ? "text-ds-blue" : option.colorClass} />
                {option.label}
              </button>
            );
          })}
          <span className="ml-auto hidden font-ds-mono text-[10px] uppercase tracking-[0.06em] text-ds-faint md:inline">
            Filter updates metrics
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            { label: "Requests", value: formatRate(requests, whole), unit: "/s" },
            { label: "To AI audit", value: formatRate(routed, whole), unit: "/s" },
            { label: "Flagged", value: `${flagged.toFixed(2)}%`, unit: "" },
          ].map((stat) => (
            <div key={stat.label} className="rounded-[16px] border border-ds-line bg-ds-surface-soft/60 px-4 py-3.5">
              <SmallLabel>{stat.label}</SmallLabel>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="text-[23px] font-[560] leading-none tracking-[-0.04em] tabular-nums text-ds-ink">
                  {stat.value}
                </span>
                {stat.unit ? <span className="text-[12px] text-ds-muted">{stat.unit}</span> : null}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

export function DataVizGallery() {
  return (
    <SectionShell
      id="dataviz"
      index="10"
      eyebrow="Data & motion"
      title="Data visualization"
      description="Charts use the same restrained palette as the rest of the system: dotted matrices for texture and trend, rings for workload, segmented bars for composition, and one highlighted path for flow."
    >
      <div className="space-y-4">
        <RoutingFlow />

        <div className="grid gap-4 lg:grid-cols-2">
          <StoryCard
            title="Dot matrix — volume trend"
            description="A 5-row matrix reads like a quiet sparkline. Highlight the active window in orange; keep the rest neutral."
            meta="Metric card"
          >
            <Card className="bg-ds-surface">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-ds-orange-soft text-ds-orange-ink">
                    <Icon name="wallet" size={16} />
                  </span>
                  <span className="text-[13px] font-medium text-ds-muted">Validated volume</span>
                </div>
                <Badge tone="green">↑ 8.2%</Badge>
              </div>
              <p className="mb-0 mt-5 text-[36px] font-[560] leading-none tracking-[-0.05em] tabular-nums text-ds-ink">
                $36,435<span className="text-[22px] text-ds-muted">.00</span>
              </p>
              <p className="mb-0 mt-1.5 text-[12.5px] text-ds-muted">Total funded this week</p>
              <div className="mt-6">
                <DotMatrix
                  values={volumeDots}
                  tone="orange"
                  label="Validated volume over the last 32 days, with the highest concentration in the middle of the period"
                />
              </div>
              <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-ds-line/70 pt-4 text-[11.5px] text-ds-muted">
                <span>
                  Batches <strong className="font-ds-mono font-medium text-ds-ink">12</strong>
                </span>
                <span>
                  Average <strong className="font-ds-mono font-medium text-ds-ink">$3,036</strong>
                </span>
                <span>
                  Peak <strong className="font-ds-mono font-medium text-ds-ink">$9,480</strong>
                </span>
              </div>
            </Card>
          </StoryCard>

          <StoryCard
            title="Rings — workload"
            description="Concentric arcs show share of work in each queue. Numeric labels stay inside the ring for instant scanning."
            meta="Segmented list"
          >
            <div className="divide-y divide-ds-line/70 overflow-hidden rounded-[18px] border border-ds-line bg-ds-surface">
              {[
                { label: "In review", value: 0.3, count: "2", due: "Due 12 Nov", tone: "orange" as const, people: ["M", "J"] },
                { label: "Ready to claim", value: 0.16, count: "1", due: "Due 14 Nov", tone: "blue" as const, people: ["A"] },
                { label: "Settled", value: 0.82, count: "14", due: "This cycle", tone: "green" as const, people: ["L", "K"] },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-3 px-4 py-3">
                  <RadialRing value={item.value} label={item.count} tone={item.tone} srLabel={`${item.label}: ${item.count} items`} />
                  <div className="min-w-0 flex-1">
                    <p className="m-0 truncate text-[13px] font-[560] tracking-[-0.015em] text-ds-ink">{item.label}</p>
                    <p className="m-0 mt-0.5 text-[11px] text-ds-muted">{item.due}</p>
                  </div>
                  <div className="flex -space-x-1.5">
                    {item.people.map((person, index) => (
                      <span
                        key={person}
                        className={cn(
                          "grid h-6 w-6 place-items-center rounded-full border-2 border-ds-surface text-[10px] font-semibold",
                          index === 0 ? "bg-ds-green-soft text-ds-green" : "bg-ds-violet-soft text-ds-violet",
                        )}
                      >
                        {person}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-ds-muted">
              <span>17 items across three queues</span>
              <span className="font-ds-mono text-[10.5px] text-ds-faint">Updated 2 min ago</span>
            </div>
          </StoryCard>
        </div>

        <StoryCard
          title="Capacity bar — composition"
          description="Three segments, one measure. Labels carry both the share and the absolute unit so the bar never has to be decoded alone."
          meta="Stacked bar"
        >
          <div className="rounded-[18px] border border-ds-line bg-ds-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="m-0 text-[13.5px] font-[560] tracking-[-0.015em] text-ds-ink">Batch capacity</p>
                <p className="m-0 mt-0.5 text-[11.5px] text-ds-muted">Sprint 14 · 6 days left</p>
              </div>
              <Badge>
                <Icon name="clock" size={12} />
                This cycle
              </Badge>
            </div>
            <div className="mt-7 flex flex-wrap items-baseline gap-2">
              <span className="text-[40px] font-[560] leading-none tracking-[-0.055em] tabular-nums text-ds-ink">240h</span>
              <span className="text-[13px] text-ds-muted">Team capacity</span>
            </div>
            <div className="mt-8 grid grid-cols-3 gap-4">
              {capacitySegments.map((segment) => (
                <div key={segment.label} className="border-l border-ds-line pl-3">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-[13.5px] font-[560] tabular-nums text-ds-ink">{segment.pct}%</span>
                    <span className="font-ds-mono text-[11px] tabular-nums text-ds-muted">{segment.hours}h</span>
                  </div>
                  <p className="m-0 mt-1 text-[11.5px] text-ds-muted">{segment.label}</p>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <CapacityBar
                label="Capacity allocation: Intake 50 percent, Validation 30 percent, Settlement 20 percent"
                segments={capacitySegments}
              />
            </div>
          </div>
        </StoryCard>
      </div>
    </SectionShell>
  );
}
