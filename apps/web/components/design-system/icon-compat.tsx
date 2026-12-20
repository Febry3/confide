"use client";

import { Icon, type IconName } from "./icons";

export interface CompatIconProps {
  size?: number | string;
  className?: string;
  strokeWidth?: number;
  [key: string]: unknown;
}

function renderCompatIcon(name: IconName, { size = 24, className, strokeWidth = 1.7 }: CompatIconProps) {
  const numericSize = typeof size === "number" ? size : Number.parseInt(size, 10) || 24;
  return <Icon name={name} size={numericSize} strokeWidth={strokeWidth} className={className} />;
}

export function Activity(props: CompatIconProps) {
  return renderCompatIcon("activity", props);
}

export function ArrowLeft(props: CompatIconProps) {
  return renderCompatIcon("arrow-left", props);
}

export function ArrowRight(props: CompatIconProps) {
  return renderCompatIcon("arrow-right", props);
}

export function Building2(props: CompatIconProps) {
  return renderCompatIcon("building", props);
}

export function CalendarClock(props: CompatIconProps) {
  return renderCompatIcon("calendar", props);
}

export function CheckCircle2(props: CompatIconProps) {
  return renderCompatIcon("check-circle", props);
}

export function ClipboardList(props: CompatIconProps) {
  return renderCompatIcon("clipboard", props);
}

export function Clock(props: CompatIconProps) {
  return renderCompatIcon("clock", props);
}

export function Download(props: CompatIconProps) {
  return renderCompatIcon("download", props);
}

export function ExternalLink(props: CompatIconProps) {
  return renderCompatIcon("external", props);
}

export function Eye(props: CompatIconProps) {
  return renderCompatIcon("eye", props);
}

export function EyeOff(props: CompatIconProps) {
  return renderCompatIcon("eye-off", props);
}

export function FileKey2(props: CompatIconProps) {
  return renderCompatIcon("file-key", props);
}

export function FileText(props: CompatIconProps) {
  return renderCompatIcon("file", props);
}

export function Inbox(props: CompatIconProps) {
  return renderCompatIcon("inbox", props);
}

export function Landmark(props: CompatIconProps) {
  return renderCompatIcon("bank", props);
}

export function LockKeyhole(props: CompatIconProps) {
  return renderCompatIcon("lock", props);
}

export function Mail(props: CompatIconProps) {
  return renderCompatIcon("mail", props);
}

export function Pause(props: CompatIconProps) {
  return renderCompatIcon("pause", props);
}

export function Play(props: CompatIconProps) {
  return renderCompatIcon("play", props);
}

export function Plus(props: CompatIconProps) {
  return renderCompatIcon("plus", props);
}

export function Printer(props: CompatIconProps) {
  return renderCompatIcon("printer", props);
}

export function RefreshCw(props: CompatIconProps) {
  return renderCompatIcon("refresh", props);
}

export function Save(props: CompatIconProps) {
  return renderCompatIcon("save", props);
}

export function Search(props: CompatIconProps) {
  return renderCompatIcon("search", props);
}

export function ShieldCheck(props: CompatIconProps) {
  return renderCompatIcon("shield", props);
}

export function Sparkles(props: CompatIconProps) {
  return renderCompatIcon("sparkles", props);
}

export function Trash2(props: CompatIconProps) {
  return renderCompatIcon("trash", props);
}

export function Upload(props: CompatIconProps) {
  return renderCompatIcon("upload", props);
}

export function UserCheck(props: CompatIconProps) {
  return renderCompatIcon("user-check", props);
}

export function UserX(props: CompatIconProps) {
  return renderCompatIcon("user-x", props);
}

export function Users(props: CompatIconProps) {
  return renderCompatIcon("users", props);
}

export function Wallet(props: CompatIconProps) {
  return renderCompatIcon("wallet", props);
}

export function XCircle(props: CompatIconProps) {
  return renderCompatIcon("x-circle", props);
}
