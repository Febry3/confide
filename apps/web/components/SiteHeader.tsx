"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { BrandMark } from "@/components/design-system/icons";

const landingLinks = [
  { href: "#product", label: "Product" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#security", label: "Security" },
] as const;

export default function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  if (pathname !== "/") {
    return (
      <header className="sticky top-0 z-50 border-b border-white/[0.08] bg-[#07080a]/70 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center gap-7 px-4 sm:px-7">
          <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Confide home">
            <span
              aria-hidden="true"
              className="grid h-7 w-7 place-items-center rounded-lg bg-acid text-sm font-extrabold tracking-[-0.04em] text-black shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16)]"
            >
              C
            </span>
            <span className="text-[17px] font-semibold tracking-[-0.035em]">confide</span>
            <span className="hidden border-l border-white/10 pl-2.5 font-mono text-[10px] uppercase tracking-[0.09em] text-dim sm:inline">
              payroll / escrow
            </span>
          </Link>
          <nav className="ml-2.5 hidden items-center gap-1.5 md:flex" aria-label="Primary">
            <Link
              href="/"
              className="rounded-lg px-2.5 py-1.5 text-[13px] text-muted transition-colors hover:bg-white/5 hover:text-ink"
            >
              Overview
            </Link>
            <Link
              href="/employer"
              className="rounded-lg px-2.5 py-1.5 text-[13px] text-muted transition-colors hover:bg-white/5 hover:text-ink"
            >
              Employer workspace
            </Link>
            <Link
              href="/employer#fx-heading"
              className="rounded-lg px-2.5 py-1.5 text-[13px] text-muted transition-colors hover:bg-white/5 hover:text-ink"
            >
              FX &amp; escrow
            </Link>
            <Link
              href="/my-payouts"
              className="rounded-lg px-2.5 py-1.5 text-[13px] text-muted transition-colors hover:bg-white/5 hover:text-ink"
            >
              My payouts
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.05em] text-muted sm:inline-flex">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-emerald-glow shadow-[0_0_0_3px_rgba(57,230,162,0.16)]"
              />
              Stellar Testnet
            </span>
            <Link
              href="/employer"
              className="inline-flex items-center justify-center rounded-lg bg-ink px-2.5 py-1.5 text-xs font-semibold text-canvas transition-transform hover:-translate-y-px"
            >
              Open app
            </Link>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-50 border-b border-ds-line bg-white/80 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex h-[68px] max-w-[1320px] items-center gap-6 px-6 sm:px-10 xl:px-14">
        <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Confide home">
          <BrandMark size={30} />
          <span className="text-[18px] font-semibold tracking-[-0.035em] text-ds-ink">confide</span>
          <span className="hidden border-l border-ds-line pl-2.5 text-[11.5px] font-medium text-ds-muted lg:inline">
            confidential payroll
          </span>
        </Link>

        <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Primary">
          {landingLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-2 text-[13.5px] font-medium text-ds-muted transition-colors hover:bg-ds-surface-muted/70 hover:text-ds-ink"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2.5">
          <span className="hidden items-center gap-1.5 rounded-full border border-ds-line bg-white px-2.5 py-1.5 text-[11px] font-medium text-ds-muted sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-ds-green" aria-hidden="true" />
            Stellar Testnet
          </span>
          <Link
            href="/employer"
            className="inline-flex items-center justify-center rounded-full bg-ds-ink px-3.5 py-2 text-[12.5px] font-semibold tracking-[-0.01em] text-white transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/25"
          >
            Open app
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="landing-mobile-menu"
            className="grid h-9 w-9 place-items-center rounded-full border border-ds-line bg-white text-ds-ink md:hidden"
          >
            {menuOpen ? <X size={17} aria-hidden="true" /> : <Menu size={17} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <div
          id="landing-mobile-menu"
          className="border-b border-ds-line bg-white px-6 py-4 shadow-ds-raised md:hidden"
        >
          <nav className="flex flex-col gap-1" aria-label="Mobile primary">
            {landingLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 text-[14px] font-medium text-ds-ink-soft hover:bg-ds-surface-soft"
              >
                {item.label}
              </a>
            ))}
            <div className="my-2 h-px bg-ds-line" />
            <Link
              href="/employer"
              onClick={() => setMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 text-[14px] font-medium text-ds-ink-soft hover:bg-ds-surface-soft"
            >
              Employer workspace
            </Link>
            <Link
              href="/my-payouts"
              onClick={() => setMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 text-[14px] font-medium text-ds-ink-soft hover:bg-ds-surface-soft"
            >
              My payouts
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
