"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Loading03Icon } from "@hugeicons/core-free-icons";
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

export function cn(...parts: ReadonlyArray<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export type ButtonVariant = "primary" | "accent" | "secondary" | "ghost" | "soft" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const buttonBase =
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-[10px] font-medium leading-none transition-[transform,background-color,border-color,box-shadow,color,opacity] duration-200 ease-ds-out active:scale-[0.975] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20 focus-visible:ring-offset-2 focus-visible:ring-offset-ds-surface disabled:pointer-events-none disabled:opacity-45";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-ds-ink text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_1px_2px_rgba(15,28,46,0.18)] hover:bg-ds-ink-soft",
  accent:
    "bg-ds-blue text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_8px_18px_-10px_rgba(29,78,216,0.9)] hover:bg-ds-blue-hover",
  secondary:
    "border border-ds-line-strong/80 bg-ds-surface text-ds-ink shadow-[0_1px_2px_rgba(15,28,46,0.05)] hover:border-ds-line-strong hover:bg-ds-surface-soft",
  ghost: "text-ds-muted hover:bg-black/[0.045] hover:text-ds-ink",
  soft: "bg-ds-surface-muted text-ds-ink hover:bg-[#dce6f1]",
  danger:
    "bg-ds-red text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_6px_14px_-8px_rgba(197,48,48,0.8)] hover:bg-[#a82525]",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-8 rounded-[8px] px-3 text-[12.5px]",
  md: "h-10 px-4 text-[13.5px]",
  lg: "h-11 rounded-[10px] px-5 text-sm",
};

const iconOnlySizes: Record<ButtonSize, string> = {
  sm: "w-8 px-0",
  md: "w-10 px-0",
  lg: "w-11 px-0",
};

export function buttonClassName({
  variant = "primary",
  size = "md",
  iconOnly = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
  className?: string;
} = {}): string {
  return cn(buttonBase, buttonVariants[variant], iconOnly ? iconOnlySizes[size] : buttonSizes[size], className);
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  iconOnly?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  iconOnly = false,
  leadingIcon,
  trailingIcon,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClassName({ variant, size, iconOnly, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <HugeiconsIcon
          icon={Loading03Icon}
          size={16}
          color="currentColor"
          strokeWidth={2.2}
          className="animate-spin"
          aria-hidden="true"
        />
      ) : leadingIcon ? (
        <span className="-ml-0.5 inline-flex shrink-0">{leadingIcon}</span>
      ) : null}
      {children}
      {trailingIcon && !loading ? <span className="-mr-0.5 inline-flex shrink-0">{trailingIcon}</span> : null}
    </button>
  );
}

export type SpinnerSize = "xs" | "sm" | "md" | "lg" | "xl";
export type SpinnerTone = "ink" | "blue" | "teal" | "muted" | "white";

const spinnerSizes: Record<SpinnerSize, number> = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 28,
  xl: 36,
};

const spinnerTones: Record<SpinnerTone, string> = {
  ink: "text-ds-ink",
  blue: "text-ds-blue",
  teal: "text-ds-teal",
  muted: "text-ds-muted",
  white: "text-white",
};

export function Spinner({
  size = "md",
  tone = "ink",
  label = "Loading",
  className,
}: {
  size?: SpinnerSize;
  tone?: SpinnerTone;
  label?: string;
  className?: string;
}) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn("inline-flex items-center justify-center", spinnerTones[tone], className)}
    >
      <HugeiconsIcon
        icon={Loading03Icon}
        size={spinnerSizes[size]}
        color="currentColor"
        strokeWidth={2}
        className="animate-spin"
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("ds-skeleton block rounded-[8px]", className)} />;
}

export function Card({
  className,
  interactive = false,
  padded = true,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { interactive?: boolean; padded?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-[16px] border border-ds-line bg-ds-surface shadow-ds-card",
        padded && "p-5 sm:p-6",
        interactive &&
          "transition-[transform,box-shadow,border-color] duration-200 ease-ds-out hover:-translate-y-0.5 hover:border-ds-line-strong hover:shadow-ds-raised motion-reduce:transform-none motion-reduce:transition-none",
        className,
      )}
      {...rest}
    />
  );
}

export type BadgeTone = "neutral" | "blue" | "green" | "amber" | "teal" | "red" | "violet";

const badgeTones: Record<BadgeTone, string> = {
  neutral: "border-ds-line bg-ds-surface-soft text-ds-muted",
  blue: "border-ds-blue/15 bg-ds-blue-soft text-ds-blue",
  green: "border-ds-green/15 bg-ds-green-soft text-ds-green",
  amber: "border-ds-amber/15 bg-ds-amber-soft text-ds-amber",
  teal: "border-ds-teal/20 bg-ds-teal-soft text-ds-teal-ink",
  red: "border-ds-red/15 bg-ds-red-soft text-ds-red",
  violet: "border-ds-violet/15 bg-ds-violet-soft text-ds-violet",
};

const badgeDots: Record<BadgeTone, string> = {
  neutral: "bg-ds-faint",
  blue: "bg-ds-blue",
  green: "bg-ds-green",
  amber: "bg-ds-amber",
  teal: "bg-ds-teal",
  red: "bg-ds-red",
  violet: "bg-ds-violet",
};

export function Badge({
  tone = "neutral",
  dot = false,
  className,
  children,
}: {
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium leading-none",
        badgeTones[tone],
        className,
      )}
    >
      {dot ? <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", badgeDots[tone])} /> : null}
      {children}
    </span>
  );
}

export const fieldBase =
  "w-full rounded-[10px] border border-ds-line-strong/75 bg-ds-surface px-3 text-[13.5px] text-ds-ink shadow-[inset_0_1px_2px_rgba(15,28,46,0.035)] placeholder:text-ds-faint transition-[border-color,box-shadow,background-color] duration-150 ease-ds-out hover:border-ds-line-strong focus:border-ds-blue focus:outline-none focus:ring-4 focus:ring-ds-blue/15 disabled:cursor-not-allowed disabled:bg-ds-surface-soft disabled:text-ds-faint";

export const fieldInvalid = "border-ds-red/60 focus:border-ds-red focus:ring-ds-red/15";

export function Input({
  className,
  invalid = false,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cn(fieldBase, "h-10", invalid && fieldInvalid, className)}
      {...rest}
    />
  );
}

export function Textarea({
  className,
  invalid = false,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return (
    <textarea
      aria-invalid={invalid || undefined}
      className={cn(fieldBase, "min-h-[92px] resize-y py-2.5 leading-relaxed", invalid && fieldInvalid, className)}
      {...rest}
    />
  );
}

export function Select({
  className,
  invalid = false,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return (
    <select
      aria-invalid={invalid || undefined}
      className={cn(fieldBase, "h-10 appearance-none pr-9", invalid && fieldInvalid, className)}
      {...rest}
    >
      {children}
    </select>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="min-w-0">
        <span className="block text-[13px] font-medium text-ds-ink">{label}</span>
        {description ? <span className="mt-0.5 block text-xs leading-relaxed text-ds-muted">{description}</span> : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full border transition-colors duration-200 ease-ds-out focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20 disabled:opacity-45",
          checked ? "border-ds-blue bg-ds-blue" : "border-ds-line-strong bg-ds-surface-muted",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "inline-block h-4 w-4 rounded-full bg-white shadow-[0_1px_3px_rgba(15,28,46,0.25)] transition-transform duration-200 ease-ds-out",
            checked ? "translate-x-[17px]" : "translate-x-[2px]",
          )}
        />
      </button>
    </div>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  size = "md",
  className,
}: {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  label: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "relative inline-grid rounded-full border border-ds-line bg-ds-surface-soft p-1",
        className,
      )}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className="absolute bottom-1 left-1 top-1 rounded-full bg-ds-surface shadow-[0_1px_2px_rgba(15,28,46,0.08),0_4px_10px_-6px_rgba(15,28,46,0.22)] ring-1 ring-black/[0.04] transition-transform duration-300 ease-ds-out"
        style={{
          width: `calc((100% - 8px) / ${options.length})`,
          transform: `translateX(${activeIndex * 100}%)`,
        }}
      />
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "relative z-10 whitespace-nowrap rounded-full font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20",
              size === "sm" ? "h-7 px-3 text-xs" : "h-8 px-3.5 text-[12.5px]",
              active ? "text-ds-ink" : "text-ds-muted hover:text-ds-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
