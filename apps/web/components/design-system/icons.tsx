"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import type { IconSvgElement } from "@hugeicons/react";
import {
  Activity01Icon,
  AiSparklesIcon,
  Alert02Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  ArrowUpRight01Icon,
  BankIcon,
  Building02Icon,
  Calendar03Icon,
  Cancel01Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  ClipboardListIcon,
  Delete02Icon,
  Download01Icon,
  FileKeyIcon,
  InboxIcon,
  PauseIcon,
  PrinterIcon,
  SaveIcon,
  Upload01Icon,
  UserCheck01Icon,
  UserRemove01Icon,
  ViewIcon,
  ViewOffIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  Clock01Icon,
  CodeSimpleIcon,
  Copy01Icon,
  CreditCardIcon,
  Database01Icon,
  ExternalLinkIcon,
  File01Icon,
  FilterHorizontalIcon,
  GridViewIcon,
  InformationCircleIcon,
  Invoice01Icon,
  Layers01Icon,
  Layout01Icon,
  LockKeyholeIcon,
  Logout01Icon,
  Mail01Icon,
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
  | "arrow-left"
  | "arrow-right"
  | "arrow-up-right"
  | "bank"
  | "bell"
  | "building"
  | "calendar"
  | "card"
  | "check"
  | "check-circle"
  | "chevron-down"
  | "chevron-right"
  | "chevron-up"
  | "clipboard"
  | "clock"
  | "code"
  | "copy"
  | "database"
  | "download"
  | "external"
  | "eye"
  | "eye-off"
  | "file"
  | "file-key"
  | "filter"
  | "grid"
  | "inbox"
  | "info"
  | "layers"
  | "layout"
  | "lock"
  | "logout"
  | "mail"
  | "menu"
  | "palette"
  | "pause"
  | "play"
  | "plus"
  | "printer"
  | "receipt"
  | "refresh"
  | "save"
  | "search"
  | "send"
  | "settings"
  | "shield"
  | "sparkles"
  | "trash"
  | "type"
  | "upload"
  | "user-check"
  | "user-x"
  | "users"
  | "wallet"
  | "x"
  | "x-circle";

const iconMap: Record<IconName, IconSvgElement> = {
  activity: Activity01Icon,
  alert: Alert02Icon,
  "arrow-left": ArrowLeft01Icon,
  "arrow-right": ArrowRight01Icon,
  "arrow-up-right": ArrowUpRight01Icon,
  bank: BankIcon,
  bell: Notification03Icon,
  building: Building02Icon,
  calendar: Calendar03Icon,
  card: CreditCardIcon,
  check: Tick02Icon,
  "check-circle": CheckmarkCircle02Icon,
  "chevron-down": ChevronDownIcon,
  "chevron-right": ChevronRightIcon,
  "chevron-up": ChevronUpIcon,
  clipboard: ClipboardListIcon,
  clock: Clock01Icon,
  code: CodeSimpleIcon,
  copy: Copy01Icon,
  database: Database01Icon,
  download: Download01Icon,
  external: ExternalLinkIcon,
  eye: ViewIcon,
  "eye-off": ViewOffIcon,
  file: File01Icon,
  "file-key": FileKeyIcon,
  filter: FilterHorizontalIcon,
  grid: GridViewIcon,
  inbox: InboxIcon,
  info: InformationCircleIcon,
  layers: Layers01Icon,
  layout: Layout01Icon,
  lock: LockKeyholeIcon,
  logout: Logout01Icon,
  mail: Mail01Icon,
  menu: Menu01Icon,
  palette: PaletteIcon,
  pause: PauseIcon,
  play: PlayIcon,
  plus: PlusSignIcon,
  printer: PrinterIcon,
  receipt: Invoice01Icon,
  refresh: RefreshIcon,
  save: SaveIcon,
  search: Search01Icon,
  send: SentIcon,
  settings: Settings02Icon,
  shield: Shield01Icon,
  sparkles: AiSparklesIcon,
  trash: Delete02Icon,
  type: TextFontIcon,
  upload: Upload01Icon,
  "user-check": UserCheck01Icon,
  "user-x": UserRemove01Icon,
  users: UserMultiple02Icon,
  wallet: Wallet01Icon,
  x: Cancel01Icon,
  "x-circle": CancelCircleIcon,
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
