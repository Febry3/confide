import type { ReactNode } from "react";

export type IconName =
  | "activity"
  | "alert"
  | "arrow-right"
  | "arrow-up-right"
  | "bell"
  | "check"
  | "check-circle"
  | "chevron-down"
  | "chevron-right"
  | "chevron-up"
  | "clock"
  | "code"
  | "copy"
  | "database"
  | "external"
  | "file"
  | "filter"
  | "grid"
  | "info"
  | "layers"
  | "layout"
  | "lock"
  | "menu"
  | "palette"
  | "play"
  | "plus"
  | "refresh"
  | "search"
  | "send"
  | "settings"
  | "shield"
  | "sparkles"
  | "type"
  | "users"
  | "wallet"
  | "x";

const paths: Record<IconName, ReactNode> = {
  activity: <path d="M3 12h4l2.5-7 5 14L17 12h4" />,
  alert: (
    <>
      <path d="M12 3.5 2.8 19a1.4 1.4 0 0 0 1.2 2h16a1.4 1.4 0 0 0 1.2-2L12 3.5Z" />
      <path d="M12 9v4.5" />
      <path d="M12 17.2h.01" />
    </>
  ),
  "arrow-right": (
    <>
      <path d="M4 12h15" />
      <path d="m13 6 6 6-6 6" />
    </>
  ),
  "arrow-up-right": (
    <>
      <path d="M7 17 17 7" />
      <path d="M8 7h9v9" />
    </>
  ),
  bell: (
    <>
      <path d="M6 9a6 6 0 1 1 12 0c0 4 1.6 5.5 2 6H4c.4-.5 2-2 2-6Z" />
      <path d="M10 19a2 2 0 0 0 4 0" />
    </>
  ),
  check: <path d="m4.5 12.5 5 5 10-11" />,
  "check-circle": (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12.3 2.8 2.8 5.4-6" />
    </>
  ),
  "chevron-down": <path d="m6 9 6 6 6-6" />,
  "chevron-right": <path d="m9 6 6 6-6 6" />,
  "chevron-up": <path d="m6 15 6-6 6 6" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  code: (
    <>
      <path d="m8.5 8-4 4 4 4" />
      <path d="m15.5 8 4 4-4 4" />
      <path d="m13.5 5-3 14" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2.5" />
      <path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="5.5" rx="8" ry="3" />
      <path d="M4 5.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
      <path d="M4 11.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
    </>
  ),
  external: (
    <>
      <path d="M13 5h6v6" />
      <path d="M19 5 10 14" />
      <path d="M19 13.5V18a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18V7a1.5 1.5 0 0 1 1.5-1.5H11" />
    </>
  ),
  file: (
    <>
      <path d="M6 3.5h7l5 5V20a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20V5a1.5 1.5 0 0 1 1-1.5Z" />
      <path d="M13 3.5V9h5" />
      <path d="M9 13h6" />
      <path d="M9 17h4" />
    </>
  ),
  filter: <path d="M4 6h16l-6 7.2V19l-4-2v-3.8L4 6Z" />,
  grid: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5" />
      <path d="M12 7.7h.01" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3.5 9 4.7-9 4.7-9-4.7 9-4.7Z" />
      <path d="m3.5 12.2 8.5 4.5 8.5-4.5" />
      <path d="m3.5 16.2 8.5 4.5 8.5-4.5" />
    </>
  ),
  layout: (
    <>
      <rect x="3.5" y="4" width="17" height="16" rx="2.5" />
      <path d="M3.5 9.5h17" />
      <path d="M9.5 9.5V20" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
      <path d="M12 14.5v2.5" />
    </>
  ),
  menu: (
    <>
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.3 0 2-.8 2-1.8 0-1.5 1-2.2 2.4-2.2h1.2a2.9 2.9 0 0 0 2.9-2.9 10.3 10.3 0 0 0-8.5-10.1Z" />
      <circle cx="7.8" cy="11.2" r=".9" fill="currentColor" stroke="none" />
      <circle cx="10.4" cy="7.8" r=".9" fill="currentColor" stroke="none" />
      <circle cx="14.8" cy="8.2" r=".9" fill="currentColor" stroke="none" />
      <circle cx="16.4" cy="11.8" r=".9" fill="currentColor" stroke="none" />
    </>
  ),
  play: <path d="M8 5.5v13l10-6.5-10-6.5Z" />,
  plus: (
    <>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 11a8 8 0 0 0-14.5-3.8L4 9" />
      <path d="M4 4.5V9h4.5" />
      <path d="M4 13a8 8 0 0 0 14.5 3.8L20 15" />
      <path d="M20 19.5V15h-4.5" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m16.2 16.2 4.3 4.3" />
    </>
  ),
  send: (
    <>
      <path d="M20.5 3.5 3.8 10.2l6.6 2.8 2.8 6.6 7.3-16.1Z" />
      <path d="m10.4 13 4.8-4.9" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7.7 7.7 0 0 0-2.1-1.2L14.1 3h-4.2l-.4 2.7a7.7 7.7 0 0 0-2.1 1.2l-2.3-1-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1a7.7 7.7 0 0 0 2.1 1.2l.4 2.7h4.2l.4-2.7a7.7 7.7 0 0 0 2.1-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.5 5 6v5.4c0 4.3 2.9 7.5 7 9.1 4.1-1.6 7-4.8 7-9.1V6l-7-2.5Z" />
      <path d="m9 12 2.2 2.2 4-4.4" />
    </>
  ),
  sparkles: (
    <>
      <path d="m12 3 1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3Z" />
      <path d="m18.5 14 .8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
      <path d="m5.2 14.8.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6.6-1.6Z" />
    </>
  ),
  type: (
    <>
      <path d="M5 6.5V4.5h14v2" />
      <path d="M12 4.5V20" />
      <path d="M9 20h6" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.3" />
      <path d="M3.5 19.5a5.5 5.5 0 0 1 11 0" />
      <path d="M15.5 5.6a3.3 3.3 0 0 1 0 5.8" />
      <path d="M17 14.4a5.5 5.5 0 0 1 3.5 5.1" />
    </>
  ),
  wallet: (
    <>
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17a2 2 0 0 1 2 2v1" />
      <rect x="3.5" y="8" width="17" height="12" rx="2.6" />
      <path d="M16 14h1.5" />
    </>
  ),
  x: (
    <>
      <path d="m6 6 12 12" />
      <path d="m18 6-12 12" />
    </>
  ),
};

export function Icon({
  name,
  size = 18,
  strokeWidth = 1.7,
  className,
}: {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {paths[name]}
    </svg>
  );
}

export function BrandMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={`inline-grid shrink-0 place-items-center rounded-[10px] bg-ds-blue text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_6px_14px_-8px_rgba(37,99,235,0.8)] ${className ?? ""}`}
    >
      <svg viewBox="0 0 20 20" width={size * 0.56} height={size * 0.56} fill="currentColor" aria-hidden="true">
        <rect x="2" y="7.4" width="5.2" height="5.2" rx="1.6" />
        <rect x="7.4" y="2" width="5.2" height="5.2" rx="1.6" />
        <rect x="12.8" y="7.4" width="5.2" height="5.2" rx="1.6" />
        <rect x="7.4" y="12.8" width="5.2" height="5.2" rx="1.6" />
      </svg>
    </span>
  );
}
