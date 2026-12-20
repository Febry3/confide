import type { ReactNode } from "react";

export type FrameBadgeTone = "blue" | "teal" | "violet" | "green" | "amber";

const badgeToneClass: Record<FrameBadgeTone, string> = {
  blue: "bg-ds-blue-soft text-ds-blue",
  teal: "bg-ds-teal-soft text-ds-teal-ink",
  violet: "bg-ds-violet-soft text-ds-violet",
  green: "bg-ds-green-soft text-ds-green",
  amber: "bg-ds-amber-soft text-ds-amber",
};

export default function ProductFrame({
  title,
  badge,
  badgeTone = "blue",
  children,
}: {
  title: string;
  badge?: string;
  badgeTone?: FrameBadgeTone;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-[24px] border border-ds-line bg-white shadow-ds-raised">
      <div className="flex items-center gap-3 border-b border-ds-line bg-ds-surface-soft px-4 py-3 sm:px-5">
        <div className="flex shrink-0 gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-ds-line-strong" />
          <span className="h-2.5 w-2.5 rounded-full bg-ds-line-strong" />
          <span className="h-2.5 w-2.5 rounded-full bg-ds-line-strong" />
        </div>
        <span className="ml-1 truncate text-[12px] font-medium text-ds-ink">{title}</span>
        {badge ? (
          <span
            className={`ml-auto shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${badgeToneClass[badgeTone]}`}
          >
            {badge}
          </span>
        ) : null}
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </div>
  );
}
