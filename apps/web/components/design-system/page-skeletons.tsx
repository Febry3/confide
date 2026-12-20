import type { ReactNode } from "react";
import { Skeleton, cn } from "./primitives";

/**
 * Shared shell for page-level loading states. Mirrors the workspace page header
 * geometry so fetched content swaps in without layout shift.
 */
export function PageSkeleton({
  label,
  maxWidth = "max-w-[1320px]",
  backLink = false,
  children,
}: {
  label: string;
  maxWidth?: string;
  backLink?: boolean;
  children: ReactNode;
}) {
  return (
    <main
      data-ready="false"
      aria-busy="true"
      className={cn("ds mx-auto px-4 pb-16 pt-7 sm:px-7", maxWidth)}
    >
      <span role="status" className="sr-only">
        {label}
      </span>
      {backLink ? <Skeleton className="h-3.5 w-40" /> : null}
      <div className={cn("flex flex-wrap items-end justify-between gap-4 pb-6", backLink && "mt-5")}>
        <div className="min-w-0">
          <Skeleton className="h-3 w-48" />
          <Skeleton className="mt-3 h-10 w-72 max-w-full" />
          <div className="mt-3 space-y-2">
            <Skeleton className="h-3 w-[520px] max-w-full" />
            <Skeleton className="h-3 w-[380px] max-w-full" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2" aria-hidden="true">
          <Skeleton className="h-10 w-32 rounded-[10px]" />
          <Skeleton className="h-10 w-36 rounded-[10px]" />
        </div>
      </div>
      {children}
    </main>
  );
}

export function StatsCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <section
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      aria-hidden="true"
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card"
        >
          <div className="flex items-start justify-between gap-2">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-8 w-8 rounded-[8px]" />
          </div>
          <Skeleton className="mt-4 h-7 w-16" />
          <Skeleton className="mt-2.5 h-3 w-36 max-w-full" />
        </div>
      ))}
    </section>
  );
}

export function TablePanelSkeleton({
  rows = 5,
  columns = 4,
  className,
}: {
  rows?: number;
  columns?: number;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card sm:p-5",
        className,
      )}
      aria-hidden="true"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Skeleton className="h-3 w-32" />
          <Skeleton className="mt-2 h-5 w-48 max-w-full" />
        </div>
        <Skeleton className="h-6 w-24 rounded-full" />
      </div>
      <div className="mt-4 overflow-x-auto rounded-[12px] border border-ds-line">
        <div className="flex min-w-[640px] gap-4 border-b border-ds-line bg-ds-surface-soft px-3.5 py-2.5">
          {Array.from({ length: columns }, (_, index) => (
            <Skeleton
              key={index}
              className={cn("h-3", index === 0 ? "w-28" : "flex-1")}
            />
          ))}
        </div>
        {Array.from({ length: rows }, (_, row) => (
          <div
            key={row}
            className="flex min-w-[640px] items-center gap-4 border-b border-ds-line px-3.5 py-4 last:border-b-0"
          >
            <div className="w-32 shrink-0 space-y-1.5">
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-2.5 w-2/3" />
            </div>
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-2.5 w-1/2" />
            </div>
            <Skeleton className="h-3 w-20 shrink-0" />
            <Skeleton className="h-7 w-20 shrink-0 rounded-[8px]" />
          </div>
        ))}
      </div>
    </section>
  );
}

export function PanelRowsSkeleton({
  rows = 3,
  className,
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card sm:p-5",
        className,
      )}
      aria-hidden="true"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Skeleton className="h-8 w-8 shrink-0 rounded-[8px]" />
          <div>
            <Skeleton className="h-4 w-48 max-w-full" />
            <Skeleton className="mt-2 h-3 w-64 max-w-full" />
          </div>
        </div>
        <Skeleton className="h-8 w-24 rounded-[10px]" />
      </div>
      <div className="mt-4 grid gap-2.5">
        {Array.from({ length: rows }, (_, index) => (
          <div
            key={index}
            className="rounded-[12px] border border-ds-line bg-ds-surface-soft p-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Skeleton className="h-3.5 w-44 max-w-full" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
            <Skeleton className="mt-2.5 h-3 w-3/4 max-w-full" />
            <Skeleton className="mt-1.5 h-2.5 w-1/2 max-w-full" />
          </div>
        ))}
      </div>
    </section>
  );
}
