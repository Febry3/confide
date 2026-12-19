"use client";

import type { ReactNode } from "react";
import { Card, cn } from "./primitives";

export interface ToastPayload {
  tone: "success" | "info" | "warning" | "error";
  title: string;
  message?: string;
}

export type PushToast = (toast: ToastPayload) => void;

export function SectionShell({
  id,
  index,
  eyebrow,
  title,
  description,
  children,
}: {
  id: string;
  index: string;
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      data-ds-section={id}
      aria-labelledby={`${id}-heading`}
      className="scroll-mt-24 border-t border-ds-line/80 py-12 lg:py-16"
    >
      <div className="mb-7 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:items-end lg:gap-12">
        <div>
          <p className="m-0 flex items-center gap-2.5 font-ds-mono text-[10.5px] uppercase tracking-[0.12em] text-ds-faint">
            <span className="text-ds-blue">{index}</span>
            <span aria-hidden="true" className="h-px w-5 bg-ds-line-strong" />
            {eyebrow}
          </p>
          <h2
            id={`${id}-heading`}
            className="mb-0 mt-2.5 text-[clamp(26px,3vw,34px)] font-[560] leading-[1.08] tracking-[-0.04em] text-ds-ink"
          >
            {title}
          </h2>
        </div>
        <p className="m-0 max-w-[420px] text-[13.5px] leading-relaxed text-ds-muted lg:justify-self-end">
          {description}
        </p>
      </div>
      {children}
    </section>
  );
}

export function StoryCard({
  title,
  description,
  meta,
  children,
  stage = "dots",
  stageClassName,
  className,
  headerRight,
}: {
  title: string;
  description?: string;
  meta?: string;
  children: ReactNode;
  stage?: "dots" | "plain" | "none";
  stageClassName?: string;
  className?: string;
  headerRight?: ReactNode;
}) {
  return (
    <Card padded={false} className={cn("overflow-hidden", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ds-line/70 px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <h3 className="m-0 text-[14px] font-[560] tracking-[-0.015em] text-ds-ink">{title}</h3>
          {description ? <p className="mb-0 mt-0.5 text-[12.5px] leading-relaxed text-ds-muted">{description}</p> : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {headerRight}
          {meta ? (
            <span className="rounded-full border border-ds-line bg-ds-surface-soft px-2.5 py-1 font-ds-mono text-[10px] uppercase tracking-[0.05em] text-ds-faint">
              {meta}
            </span>
          ) : null}
        </div>
      </div>
      <div
        className={cn(
          stage === "dots" && "ds-dot-grid bg-ds-surface-soft/70",
          stage === "plain" && "bg-ds-surface",
          stage === "none" && "bg-transparent",
          stage !== "none" && "p-5 sm:p-6",
          stageClassName,
        )}
      >
        {children}
      </div>
    </Card>
  );
}

export function SmallLabel({ children }: { children: ReactNode }) {
  return (
    <span className="font-ds-mono text-[10px] font-medium uppercase tracking-[0.09em] text-ds-faint">
      {children}
    </span>
  );
}
