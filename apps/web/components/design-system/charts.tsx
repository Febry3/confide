"use client";

import { cn } from "./primitives";

export type ChartTone = "blue" | "orange" | "green" | "red" | "ink";

const dotTone: Record<ChartTone, string> = {
  blue: "bg-ds-blue",
  orange: "bg-ds-orange",
  green: "bg-ds-green",
  red: "bg-ds-red",
  ink: "bg-ds-ink",
};

const strokeTone: Record<ChartTone, string> = {
  blue: "var(--color-ds-blue)",
  orange: "var(--color-ds-orange)",
  green: "var(--color-ds-green)",
  red: "var(--color-ds-red)",
  ink: "var(--color-ds-ink)",
};

const barTone: Record<ChartTone | "muted", string> = {
  blue: "bg-ds-blue",
  orange: "bg-ds-orange",
  green: "bg-ds-green",
  red: "bg-ds-red",
  ink: "bg-ds-ink",
  muted: "bg-ds-surface-muted",
};

export function DotMatrix({
  values,
  rows = 5,
  tone = "orange",
  label,
  className,
}: {
  values: ReadonlyArray<number>;
  rows?: number;
  tone?: ChartTone;
  label: string;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className={cn("grid w-full items-end gap-[4px]", className)}
      style={{ gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` }}
    >
      {values.map((value, column) => {
        const clamped = Math.max(0, Math.min(1, value));
        const activeRows = Math.round(clamped * rows);
        return (
          <span key={column} className="grid gap-[4px]">
            {Array.from({ length: rows }, (_, rowFromTop) => {
              const rowFromBottom = rows - rowFromTop;
              const active = rowFromBottom <= activeRows;
              return (
                <span
                  key={rowFromTop}
                  className={cn("aspect-square w-full rounded-full", active ? dotTone[tone] : "bg-black/[0.07]")}
                />
              );
            })}
          </span>
        );
      })}
    </div>
  );
}

export function RadialRing({
  value,
  label,
  tone = "ink",
  size = 46,
  srLabel,
}: {
  value: number;
  label: string;
  tone?: ChartTone;
  size?: number;
  srLabel?: string;
}) {
  const clamped = Math.max(0, Math.min(1, value));
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg
        viewBox="0 0 44 44"
        className="absolute inset-0 h-full w-full -rotate-90"
        role="img"
        aria-label={srLabel ?? `${label}: ${Math.round(clamped * 100)}%`}
      >
        <circle cx="22" cy="22" r={radius} fill="none" stroke="var(--color-ds-surface-muted)" strokeWidth="4" />
        <circle
          cx="22"
          cy="22"
          r={radius}
          fill="none"
          stroke={strokeTone[tone]}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${circumference * clamped} ${circumference}`}
        />
      </svg>
      <span className="relative text-[12.5px] font-[560] tabular-nums leading-none text-ds-ink">{label}</span>
    </span>
  );
}

export interface CapacitySegment {
  readonly label: string;
  readonly value: number;
  readonly tone: ChartTone | "muted";
}

export function CapacityBar({
  segments,
  label,
  animated = true,
}: {
  segments: ReadonlyArray<CapacitySegment>;
  label: string;
  animated?: boolean;
}) {
  return (
    <div role="img" aria-label={label} className="flex h-2.5 w-full items-stretch gap-1.5">
      {segments.map((segment) => (
        <span
          key={segment.label}
          className={cn(
            "h-full rounded-full",
            barTone[segment.tone],
            animated && "origin-left animate-ds-grow",
          )}
          style={{ flexGrow: Math.max(0, segment.value), flexBasis: 0 }}
        />
      ))}
    </div>
  );
}

export function MiniBars({
  values,
  tone = "blue",
  label,
}: {
  values: ReadonlyArray<number>;
  tone?: ChartTone;
  label: string;
}) {
  const max = Math.max(...values, 0.001);
  return (
    <div role="img" aria-label={label} className="flex h-12 items-end gap-1.5">
      {values.map((value, index) => (
        <span
          key={index}
          className={cn("min-w-[4px] flex-1 origin-bottom rounded-[3px]", barTone[tone], index === values.length - 1 && "opacity-100")}
          style={{ height: `${Math.max(8, (value / max) * 100)}%`, opacity: index === values.length - 1 ? 1 : 0.25 }}
        />
      ))}
    </div>
  );
}
