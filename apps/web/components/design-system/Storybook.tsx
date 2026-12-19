"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ComponentsGallery } from "./ComponentsGallery";
import { DataVizGallery } from "./DataVizGallery";
import { Foundations } from "./Foundations";
import { MotionSection } from "./MotionSection";
import { DashboardPattern } from "./Patterns";
import { Badge, Card, buttonClassName, cn } from "./primitives";
import { DotMatrix } from "./charts";
import { Icon, BrandMark, type IconName } from "./icons";
import { SectionShell, SmallLabel, type PushToast, type ToastPayload } from "./StoryParts";
import { colorGroups, flatNavItems, navGroups, principles, references } from "@/lib/design-system/tokens";

const heroDots = [
  0.18, 0.24, 0.16, 0.22, 0.3, 0.26, 0.2, 0.28, 0.34, 0.3, 0.38, 0.46, 0.42, 0.5, 0.62, 0.78, 0.66, 0.54, 0.44, 0.38,
  0.34, 0.26, 0.22, 0.3,
];

const heroReferences: ReadonlyArray<{ name: string; href: string; kicker: string; copy: string }> = [
  {
    name: "Symmetry",
    href: "https://www.getsymmetry.com/",
    kicker: "Editorial calm",
    copy: "Warm paper tones, confident display type and one vivid accent per view.",
  },
  {
    name: "beUI",
    href: "https://beui.dev/",
    kicker: "Motion with intent",
    copy: "Sliding indicators, tactile buttons and state transitions that explain change.",
  },
  {
    name: "Bento dashboards",
    href: "https://saaspo.com/",
    kicker: "Numbers at a glance",
    copy: "One idea per card, oversized metrics and dot-matrix texture with soft hairlines.",
  },
];

const principleStyles: Record<string, string> = {
  palette: "bg-ds-blue-soft text-ds-blue",
  grid: "bg-ds-violet-soft text-ds-violet",
  activity: "bg-ds-orange-soft text-ds-orange-ink",
  sparkles: "bg-ds-green-soft text-ds-green",
};

const toastStyles: Record<ToastPayload["tone"], { icon: IconName; box: string }> = {
  success: { icon: "check-circle", box: "bg-ds-green-soft text-ds-green" },
  info: { icon: "info", box: "bg-ds-blue-soft text-ds-blue" },
  warning: { icon: "alert", box: "bg-ds-amber-soft text-ds-amber" },
  error: { icon: "alert", box: "bg-ds-red-soft text-ds-red" },
};

interface ToastItem extends ToastPayload {
  id: number;
}

const colorTokenCount = colorGroups.reduce((total, group) => total + group.tokens.length, 0);

function HeroPreview() {
  return (
    <div className="relative isolate">
      <div
        aria-hidden="true"
        className="absolute -inset-3 -z-10 rounded-[36px] bg-[radial-gradient(420px_260px_at_72%_8%,rgba(37,99,235,0.11),transparent_70%),radial-gradient(340px_240px_at_8%_92%,rgba(240,120,24,0.10),transparent_70%)] sm:-inset-8 sm:rounded-[44px]"
      />
      <div className="ds-dot-grid rounded-[28px] border border-ds-line bg-ds-surface-soft/80 p-4 shadow-ds-card sm:p-5">
        <div className="animate-ds-rise rounded-[22px] border border-ds-line bg-ds-surface p-5 shadow-ds-card">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <BrandMark size={28} />
              <div>
                <p className="m-0 text-[12.5px] font-[560] text-ds-ink">Design system</p>
                <p className="m-0 mt-0.5 font-ds-mono text-[10px] text-ds-faint">runtime / foundation</p>
              </div>
            </div>
            <Badge tone="green" dot>
              v0.1 live
            </Badge>
          </div>
          <div className="mt-5 flex flex-wrap items-end gap-x-2.5 gap-y-2">
            <span className="text-[46px] font-[560] leading-none tracking-[-0.055em] tabular-nums text-ds-ink">
              61.9<span className="ml-0.5 text-[24px] tracking-[-0.03em] text-ds-muted">%</span>
            </span>
            <Badge tone="green" className="mb-2">
              ↗ 1.3 pts
            </Badge>
          </div>
          <p className="m-0 mt-2 text-[12.5px] text-ds-muted">Rows resolved on the first pass, last 7 days</p>
          <div className="mt-5">
            <DotMatrix
              values={heroDots}
              tone="blue"
              label="First-pass resolution trend over 24 days, rising toward the middle of the period"
            />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-ds-line/70 pt-3.5 text-[11.5px] text-ds-muted">
            <span>{colorTokenCount} color tokens</span>
            <span className="font-ds-mono text-ds-ink">8 type roles</span>
            <span>5 motion tokens</span>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div
            className="animate-ds-rise rounded-[20px] border border-ds-line bg-ds-surface p-4 shadow-ds-card"
            style={{ animationDelay: "80ms" }}
          >
            <div className="flex items-center justify-between gap-2">
              <SmallLabel>Palette</SmallLabel>
              <span className="font-ds-mono text-[10px] text-ds-faint">tokens.css</span>
            </div>
            <div className="mt-3 flex gap-1.5" aria-hidden="true">
              {[
                ["Ink", "#1B1B19"],
                ["Blue", "#2563EB"],
                ["Orange", "#F07818"],
                ["Green", "#15803D"],
                ["Red", "#C93F3F"],
                ["Canvas", "#F4F3F0"],
              ].map(([label, hex]) => (
                <span
                  key={label}
                  title={label}
                  className="h-10 flex-1 rounded-[9px] border border-black/[0.06]"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
            <p className="m-0 mt-3 text-[11.5px] leading-snug text-ds-muted">
              Warm neutrals first. Color is reserved for action and state.
            </p>
          </div>

          <div
            className="animate-ds-rise flex flex-col justify-between rounded-[20px] border border-ds-line bg-ds-surface p-4 shadow-ds-card"
            style={{ animationDelay: "160ms" }}
          >
            <div className="flex items-center justify-between gap-2">
              <SmallLabel>Explore</SmallLabel>
              <Icon name="arrow-up-right" size={13} className="text-ds-faint" />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href="#buttons" className={buttonClassName({ variant: "accent", size: "sm" })}>
                Components
              </a>
              <a href="#dataviz" className={buttonClassName({ variant: "secondary", size: "sm" })}>
                Data viz
              </a>
            </div>
            <p className="m-0 mt-3 text-[11.5px] leading-snug text-ds-muted">
              Every example below is live and assembled from the same primitives.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Storybook() {
  const [activeId, setActiveId] = useState("overview");
  const [navOpen, setNavOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [toasts, setToasts] = useState<ReadonlyArray<ToastItem>>([]);
  const searchRef = useRef<HTMLInputElement>(null);
  const toastIdRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const pushToast = useCallback<PushToast>((toast) => {
    toastIdRef.current += 1;
    const id = toastIdRef.current;
    setToasts((current) => [...current.slice(-2), { ...toast, id }]);
    const timer = window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, 3600);
    timersRef.current.push(timer);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-ds-section]"));

    function updateActiveSection() {
      const marker = 148;
      let current = sections[0]?.id ?? "overview";
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= marker) {
          current = section.id;
        }
      }
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atBottom) {
        current = sections.at(-1)?.id ?? current;
      }
      setActiveId(current);
    }

    updateActiveSection();
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    window.addEventListener("resize", updateActiveSection);
    return () => {
      window.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("resize", updateActiveSection);
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
      if (event.key === "Escape") {
        setNavOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const activeLabel = flatNavItems.find((item) => item.id === activeId)?.label ?? "Introduction";

  const filteredGroups = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return navGroups
      .map((group) => {
        const groupMatches = normalized.length > 0 && group.title.toLowerCase().includes(normalized);
        const items =
          normalized.length === 0 || groupMatches
            ? group.items
            : group.items.filter((item) => item.label.toLowerCase().includes(normalized));
        return { ...group, items };
      })
      .filter((group) => group.items.length > 0);
  }, [query]);

  return (
    <div className="ds min-h-screen overflow-x-clip bg-ds-canvas font-ds-sans text-ds-ink">
      <a
        href="#overview"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-[10px] focus:bg-ds-ink focus:px-3 focus:py-2 focus:text-[13px] focus:text-white"
      >
        Skip to content
      </a>

      {navOpen ? (
        <button
          type="button"
          aria-label="Close section navigation"
          onClick={() => setNavOpen(false)}
          className="fixed inset-0 z-40 bg-ds-ink/25 backdrop-blur-[2px] lg:hidden"
        />
      ) : null}

      <aside
        aria-label="Design system sections"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[276px] flex-col border-r border-ds-line bg-[#fbfaf8] transition-transform duration-300 ease-ds-out lg:translate-x-0",
          navOpen ? "translate-x-0 shadow-ds-overlay" : "-translate-x-full",
        )}
      >
        <div className="flex items-center gap-2.5 px-4 pb-3 pt-4">
          <BrandMark size={34} />
          <div className="min-w-0">
            <p className="m-0 text-[15px] font-[560] leading-tight tracking-[-0.025em] text-ds-ink">confide</p>
            <p className="m-0 mt-0.5 font-ds-mono text-[9.5px] uppercase tracking-[0.09em] text-ds-faint">
              Design system
            </p>
          </div>
          <Badge className="ml-auto hidden xl:inline-flex">v0.1</Badge>
          <button
            type="button"
            aria-label="Close section navigation"
            onClick={() => setNavOpen(false)}
            className="ml-auto grid h-8 w-8 place-items-center rounded-[9px] text-ds-muted transition-colors hover:bg-black/[0.05] hover:text-ds-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20 lg:hidden"
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        <div className="px-3 pb-2 pt-1">
          <div className="relative">
            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ds-faint">
              <Icon name="search" size={14} />
            </span>
            <input
              ref={searchRef}
              id="ds-nav-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Jump to section…"
              aria-label="Filter sections"
              autoComplete="off"
              className="h-9 w-full rounded-[10px] border border-ds-line bg-ds-surface pl-8 pr-12 text-[12.5px] text-ds-ink placeholder:text-ds-faint transition-[border-color,box-shadow] focus:border-ds-blue focus:outline-none focus:ring-4 focus:ring-ds-blue/15"
            />
            <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded-[6px] border border-ds-line bg-ds-surface-soft px-1.5 py-0.5 font-ds-mono text-[9.5px] text-ds-faint sm:block">
              ⌘K
            </kbd>
          </div>
        </div>

        <nav aria-label="Sections" className="ds-scrollbar-none flex-1 overflow-y-auto px-3 pb-4">
          {filteredGroups.length === 0 ? (
            <p className="m-0 px-2.5 py-6 text-center text-[12.5px] text-ds-muted">
              No section matches “{query.trim()}”.
            </p>
          ) : (
            filteredGroups.map((group) => (
              <div key={group.title}>
                <p className="mb-1 mt-4 px-2.5 font-ds-mono text-[9.5px] font-medium uppercase tracking-[0.1em] text-ds-faint">
                  {group.title}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const active = activeId === item.id;
                    return (
                      <a
                        key={item.id}
                        href={`#${item.id}`}
                        aria-current={active ? "location" : undefined}
                        onClick={() => {
                          setActiveId(item.id);
                          setNavOpen(false);
                        }}
                        className={cn(
                          "group flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[13px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20",
                          active
                            ? "bg-ds-surface font-medium text-ds-ink shadow-[0_1px_2px_rgba(27,27,25,0.06)] ring-1 ring-black/[0.04]"
                            : "text-ds-muted hover:bg-black/[0.035] hover:text-ds-ink",
                        )}
                      >
                        <span
                          className={cn(
                            "w-5 shrink-0 font-ds-mono text-[10px] tabular-nums",
                            active ? "text-ds-blue" : "text-ds-faint",
                          )}
                        >
                          {item.index}
                        </span>
                        <span className="flex-1">{item.label}</span>
                        <span
                          aria-hidden="true"
                          className={cn(
                            "h-1.5 w-1.5 rounded-full bg-ds-blue transition-opacity duration-200",
                            active ? "opacity-100" : "opacity-0 group-hover:opacity-30",
                          )}
                        />
                      </a>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </nav>

        <div className="border-t border-ds-line p-4">
          <div className="flex items-center justify-between gap-2 text-[11.5px] text-ds-muted">
            <span>v0.1 · Foundation</span>
            <span className="font-ds-mono text-[10px] text-ds-faint">Stellar Testnet</span>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Link
              href="/employer"
              className={buttonClassName({ variant: "primary", size: "sm", className: "flex-1" })}
            >
              Open app
              <Icon name="arrow-up-right" size={14} />
            </Link>
            <Link
              href="/"
              aria-label="Back to Confide home"
              className={buttonClassName({ variant: "secondary", size: "sm", iconOnly: true })}
            >
              <Icon name="arrow-right" size={15} className="rotate-180" />
            </Link>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[276px]">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-ds-line/80 bg-ds-canvas/85 px-4 backdrop-blur-xl sm:px-6 lg:px-10">
          <button
            type="button"
            aria-label="Open section navigation"
            aria-expanded={navOpen}
            onClick={() => setNavOpen(true)}
            className={buttonClassName({ variant: "secondary", size: "sm", iconOnly: true, className: "lg:hidden" })}
          >
            <Icon name="menu" size={16} />
          </button>
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[12.5px] text-ds-muted">
            <span className="hidden font-ds-mono text-[10.5px] uppercase tracking-[0.07em] text-ds-faint sm:inline">
              Confide
            </span>
            <Icon name="chevron-right" size={12} className="hidden text-ds-faint sm:block" />
            <span className="hidden sm:inline">Design System</span>
            <Icon name="chevron-right" size={12} className="hidden text-ds-faint sm:block" />
            <span className="truncate font-medium text-ds-ink">{activeLabel}</span>
          </nav>
          <div className="ml-auto flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-ds-line bg-ds-surface px-2.5 py-1 font-ds-mono text-[10px] uppercase tracking-[0.05em] text-ds-muted xl:inline-flex">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-ds-green" />
              Light · v0.1
            </span>
            <Link href="/employer" className={buttonClassName({ variant: "primary", size: "sm" })}>
              Open app
              <Icon name="arrow-up-right" size={14} />
            </Link>
          </div>
        </header>

        <main className="mx-auto max-w-[1160px] px-4 pb-16 sm:px-6 lg:px-10">
          <section
            id="overview"
            data-ds-section="overview"
            aria-labelledby="overview-heading"
            className="scroll-mt-24 pb-12 pt-10 sm:pt-14 lg:pb-16 lg:pt-16"
          >
            <div className="grid items-center gap-10 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] xl:gap-14">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-ds-line bg-ds-surface px-3 py-1.5 text-[11.5px] font-medium text-ds-muted shadow-ds-card">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-ds-green shadow-[0_0_0_3px_rgba(21,128,61,0.12)]"
                  />
                  Confide Design System · v0.1
                </div>
                <h1
                  id="overview-heading"
                  className="mb-0 mt-5 text-[clamp(40px,5.4vw,64px)] font-[560] leading-[0.99] tracking-[-0.055em] text-ds-ink"
                >
                  Quiet surfaces.
                  <br />
                  <span className="text-ds-muted">Precise numbers.</span>
                  <br />
                  Proof when it matters.
                </h1>
                <p className="mb-0 mt-5 max-w-[560px] text-[15.5px] leading-[1.65] text-ds-muted">
                  A living style guide and component inventory for Confide&apos;s confidential payroll and escrow
                  flows. It borrows Symmetry&apos;s editorial calm, beUI&apos;s purposeful motion and the bento
                  clarity of modern finance dashboards — then tunes them for high-stakes B2B payments on Stellar
                  Testnet.
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-2.5">
                  <a href="#buttons" className={buttonClassName({ variant: "primary", size: "md" })}>
                    Browse components
                    <Icon name="arrow-right" size={16} />
                  </a>
                  <Link href="/employer" className={buttonClassName({ variant: "secondary", size: "md" })}>
                    Open employer dashboard
                  </Link>
                  <a
                    href="#principles"
                    className="px-2 py-2 text-[13px] font-medium text-ds-muted underline decoration-ds-line-strong underline-offset-4 transition-colors hover:text-ds-ink"
                  >
                    Read principles
                  </a>
                </div>
                <dl className="mb-0 mt-9 grid max-w-[520px] grid-cols-2 gap-x-6 gap-y-5 border-t border-ds-line pt-6 sm:grid-cols-4">
                  {[
                    [String(colorTokenCount), "Color tokens"],
                    ["18+", "Components"],
                    ["5", "Motion tokens"],
                    ["3", "Reference DNA"],
                  ].map(([value, label]) => (
                    <div key={label}>
                      <dd className="m-0 text-[24px] font-[560] leading-none tracking-[-0.04em] tabular-nums text-ds-ink">
                        {value}
                      </dd>
                      <dt className="mt-1.5 font-ds-mono text-[10px] uppercase tracking-[0.07em] text-ds-faint">
                        {label}
                      </dt>
                    </div>
                  ))}
                </dl>
              </div>
              <HeroPreview />
            </div>

            <div className="mt-12 grid gap-3 md:grid-cols-3">
              {heroReferences.map((reference) => (
                <a
                  key={reference.name}
                  href={reference.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col rounded-[18px] border border-ds-line bg-ds-surface p-4 shadow-ds-card transition-[transform,box-shadow,border-color] duration-200 ease-ds-out hover:-translate-y-0.5 hover:border-ds-line-strong hover:shadow-ds-raised focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20 motion-reduce:transform-none"
                >
                  <div className="flex items-center justify-between gap-2">
                    <SmallLabel>{reference.kicker}</SmallLabel>
                    <Icon
                      name="arrow-up-right"
                      size={14}
                      className="text-ds-faint transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ds-ink motion-reduce:transform-none"
                    />
                  </div>
                  <span className="mt-2.5 text-[14px] font-[560] tracking-[-0.015em] text-ds-ink">{reference.name}</span>
                  <span className="mt-1 text-[12.5px] leading-relaxed text-ds-muted">{reference.copy}</span>
                </a>
              ))}
            </div>
          </section>

          <SectionShell
            id="principles"
            index="01"
            eyebrow="Overview"
            title="Principles"
            description="Four rules keep every screen calm, legible and trustworthy — from the marketing page to the claim portal."
          >
            <div className="grid gap-4 md:grid-cols-2">
              {principles.map((principle) => (
                <Card key={principle.index} className="flex flex-col">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={cn(
                        "grid h-9 w-9 place-items-center rounded-[11px]",
                        principleStyles[principle.icon],
                      )}
                    >
                      <Icon name={principle.icon} size={17} />
                    </span>
                    <span className="font-ds-mono text-[10.5px] tracking-[0.08em] text-ds-faint">
                      {principle.index}
                    </span>
                  </div>
                  <h3 className="mb-0 mt-4 text-[18px] font-[560] tracking-[-0.025em] text-ds-ink">
                    {principle.title}
                  </h3>
                  <p className="mb-0 mt-2 text-[13px] leading-relaxed text-ds-muted">{principle.body}</p>
                  <div className="mt-5 space-y-2 border-t border-ds-line/70 pt-4 text-[12px] leading-relaxed">
                    <p className="m-0 flex items-start gap-2 text-ds-ink-soft">
                      <span className="mt-0.5 font-ds-mono text-[10px] uppercase tracking-[0.06em] text-ds-green">Do</span>
                      <span>{principle.do}</span>
                    </p>
                    <p className="m-0 flex items-start gap-2 text-ds-muted">
                      <span className="mt-0.5 font-ds-mono text-[10px] uppercase tracking-[0.06em] text-ds-red">
                        Avoid
                      </span>
                      <span>{principle.avoid}</span>
                    </p>
                  </div>
                </Card>
              ))}
            </div>
          </SectionShell>

          <Foundations />

          <ComponentsGallery pushToast={pushToast} />

          <DataVizGallery />

          <MotionSection pushToast={pushToast} />

          <DashboardPattern pushToast={pushToast} />

          <SectionShell
            id="references"
            index="13"
            eyebrow="Patterns"
            title="References & adoption"
            description="What we borrowed, what we deliberately left behind, and how this foundation rolls into the product."
          >
            <div className="grid gap-4 lg:grid-cols-3">
              {references.map((reference) => (
                <Card key={reference.name} className="flex flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <a
                        href={reference.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-[18px] font-[560] tracking-[-0.025em] text-ds-ink underline-offset-4 transition-colors hover:text-ds-blue hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20"
                      >
                        {reference.name}
                        <Icon name="arrow-up-right" size={16} />
                      </a>
                      <p className="m-0 mt-1 font-ds-mono text-[10.5px] text-ds-faint">{reference.tag}</p>
                    </div>
                    <Badge>Reference</Badge>
                  </div>
                  <div className="mt-5 space-y-4 border-t border-ds-line/70 pt-4">
                    <div>
                      <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-ds-green">
                        <Icon name="check-circle" size={13} />
                        Borrow
                      </div>
                      <p className="mb-0 mt-1.5 text-[12.5px] leading-relaxed text-ds-muted">{reference.borrow}</p>
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-ds-red">
                        <Icon name="x" size={13} />
                        Leave behind
                      </div>
                      <p className="mb-0 mt-1.5 text-[12.5px] leading-relaxed text-ds-muted">{reference.leave}</p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            <Card className="mt-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="m-0 text-[16px] font-[560] tracking-[-0.02em] text-ds-ink">Adoption path</h3>
                  <p className="mb-0 mt-1 text-[12.5px] text-ds-muted">
                    The foundation is live. The next three passes bring the product screens onto it.
                  </p>
                </div>
                <Badge tone="blue" dot>
                  Foundation ready
                </Badge>
              </div>
              <div className="mt-5 grid gap-x-8 gap-y-3 border-t border-ds-line/70 pt-5 md:grid-cols-2">
                {[
                  { done: true, text: "Tokens & primitives in globals.css and components/design-system/" },
                  { done: true, text: "Living Storybook at /design-system with interactive stories" },
                  { done: true, text: "Charts: DotMatrix, RadialRing and CapacityBar" },
                  { done: false, text: "Migrate the landing page onto the light system" },
                  { done: false, text: "Reskin Employer Dashboard and Claim Portal" },
                  { done: false, text: "Add visual regression snapshots per story" },
                ].map((step, index) => (
                  <div key={step.text} className="flex items-start gap-2.5">
                    {step.done ? (
                      <span className="mt-0.5 text-ds-green">
                        <Icon name="check-circle" size={16} />
                      </span>
                    ) : (
                      <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center font-ds-mono text-[10px] text-ds-faint">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                    )}
                    <span className={cn("text-[12.5px] leading-relaxed", step.done ? "text-ds-ink-soft" : "text-ds-muted")}>
                      {step.text}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-ds-line/70 pt-5">
                <Link href="/employer" className={buttonClassName({ variant: "primary", size: "sm" })}>
                  Open Employer Dashboard
                  <Icon name="arrow-right" size={14} />
                </Link>
                <Link href="/" className={buttonClassName({ variant: "secondary", size: "sm" })}>
                  Back to landing page
                </Link>
                <code className="ml-auto hidden rounded-[9px] border border-ds-line bg-ds-surface-soft px-2.5 py-1.5 font-ds-mono text-[10.5px] text-ds-muted sm:inline">
                  docs/design-system.md
                </code>
              </div>
            </Card>
          </SectionShell>

          <footer className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-ds-line py-8">
            <div className="flex items-center gap-2.5 text-[12.5px] text-ds-muted">
              <BrandMark size={24} />
              <span>
                <strong className="font-[560] text-ds-ink">Confide Design System</strong> · v0.1 · Stellar Testnet
                only
              </span>
            </div>
            <div className="flex items-center gap-4 text-[12.5px] text-ds-muted">
              <Link href="/" className="underline-offset-4 transition-colors hover:text-ds-ink hover:underline">
                Landing page
              </Link>
              <Link href="/employer" className="underline-offset-4 transition-colors hover:text-ds-ink hover:underline">
                Employer dashboard
              </Link>
            </div>
          </footer>
        </main>
      </div>

      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2.5 sm:bottom-6 sm:right-6"
      >
        {toasts.map((toast) => {
          const style = toastStyles[toast.tone];
          return (
            <div
              key={toast.id}
              role="status"
              className="animate-ds-toast pointer-events-auto flex items-start gap-3 rounded-[16px] border border-ds-line bg-ds-surface p-3.5 shadow-ds-overlay"
            >
              <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-[10px]", style.box)}>
                <Icon name={style.icon} size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="m-0 text-[12.5px] font-[560] text-ds-ink">{toast.title}</p>
                {toast.message ? (
                  <p className="m-0 mt-0.5 text-[12px] leading-relaxed text-ds-muted">{toast.message}</p>
                ) : null}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(toast.id)}
                className="grid h-6 w-6 shrink-0 place-items-center rounded-[7px] text-ds-faint transition-colors hover:bg-black/[0.05] hover:text-ds-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20"
              >
                <Icon name="x" size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
