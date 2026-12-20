"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import type { IconSvgElement } from "@hugeicons/react";
import {
  Activity01Icon,
  AiSparklesIcon,
  Alert02Icon,
  ArrowRight01Icon,
  ArrowUpRight01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  Clock01Icon,
  CodeSimpleIcon,
  Copy01Icon,
  Database01Icon,
  ExternalLinkIcon,
  File01Icon,
  FilterHorizontalIcon,
  GridViewIcon,
  InformationCircleIcon,
  Layers01Icon,
  Layout01Icon,
  LockKeyholeIcon,
  Menu01Icon,
  Notification03Icon,
  PaletteIcon,
  PlayIcon,
  PlusSignIcon,
  RefreshIcon,
  Search01Icon,
  SentIcon,
  Settings02Icon,
  Shield01Icon,
  TextFontIcon,
  Tick02Icon,
  UserMultiple02Icon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";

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

const iconMap: Record<IconName, IconSvgElement> = {
  activity: Activity01Icon,
  alert: Alert02Icon,
  "arrow-right": ArrowRight01Icon,
  "arrow-up-right": ArrowUpRight01Icon,
  bell: Notification03Icon,
  check: Tick02Icon,
  "check-circle": CheckmarkCircle02Icon,
  "chevron-down": ChevronDownIcon,
  "chevron-right": ChevronRightIcon,
  "chevron-up": ChevronUpIcon,
  clock: Clock01Icon,
  code: CodeSimpleIcon,
  copy: Copy01Icon,
  database: Database01Icon,
  external: ExternalLinkIcon,
  file: File01Icon,
  filter: FilterHorizontalIcon,
  grid: GridViewIcon,
  info: InformationCircleIcon,
  layers: Layers01Icon,
  layout: Layout01Icon,
  lock: LockKeyholeIcon,
  menu: Menu01Icon,
  palette: PaletteIcon,
  play: PlayIcon,
  plus: PlusSignIcon,
  refresh: RefreshIcon,
  search: Search01Icon,
  send: SentIcon,
  settings: Settings02Icon,
  shield: Shield01Icon,
  sparkles: AiSparklesIcon,
  type: TextFontIcon,
  users: UserMultiple02Icon,
  wallet: Wallet01Icon,
  x: Cancel01Icon,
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
    <HugeiconsIcon
      icon={iconMap[name]}
      size={size}
      color="currentColor"
      strokeWidth={strokeWidth}
      className={className}
      aria-hidden="true"
    />
  );
}

export function BrandMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={`inline-grid shrink-0 place-items-center rounded-[8px] bg-ds-blue text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_6px_14px_-8px_rgba(29,78,216,0.8)] ${className ?? ""}`}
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
