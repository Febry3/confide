"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark, Icon } from "@/components/design-system/icons";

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
      <header className="sticky top-0 z-50 border-b border-ds-line bg-white/95 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-6 px-4 sm:px-7">
          <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Confide home">
            <BrandMark size={28} />
            <span className="text-[17px] font-semibold tracking-[-0.035em] text-ds-ink">confide</span>
            <span className="hidden border-l border-ds-line pl-2.5 text-[11px] font-medium text-ds-faint sm:inline">
              Payroll and escrow
            </span>
          </Link>
          <nav className="ml-2.5 hidden items-center gap-1 md:flex" aria-label="Primary">
            <Link
              href="/"
              className="rounded-[8px] px-2.5 py-1.5 text-[13px] text-ds-muted transition-colors hover:bg-ds-surface-soft hover:text-ds-ink"
            >
              Overview
            </Link>
            <Link
              href="/employer"
              className="rounded-[8px] px-2.5 py-1.5 text-[13px] text-ds-muted transition-colors hover:bg-ds-surface-soft hover:text-ds-ink"
            >
              Employer workspace
            </Link>
            <Link
              href="/employer#fx-heading"
              className="rounded-[8px] px-2.5 py-1.5 text-[13px] text-ds-muted transition-colors hover:bg-ds-surface-soft hover:text-ds-ink"
            >
              FX &amp; escrow
            </Link>
            <Link
              href="/my-payouts"
              aria-current={pathname === "/my-payouts" ? "page" : undefined}
              className={
                pathname === "/my-payouts"
                  ? "rounded-[8px] bg-ds-blue-soft px-2.5 py-1.5 text-[13px] font-medium text-ds-blue"
                  : "rounded-[8px] px-2.5 py-1.5 text-[13px] text-ds-muted transition-colors hover:bg-ds-surface-soft hover:text-ds-ink"
              }
            >
              My payouts
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-ds-green/15 bg-ds-green-soft px-2.5 py-1 text-[11px] font-medium text-ds-green sm:inline-flex">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-ds-green"
              />
              Stellar Testnet
            </span>
            <Link
              href="/employer"
              className="inline-flex items-center justify-center rounded-[10px] bg-ds-ink px-3 py-1.5 text-[12.5px] font-semibold text-white transition-transform hover:-translate-y-px"
            >
              Open app
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={menuOpen}
              aria-controls="public-mobile-menu"
              className="-mr-1 grid h-9 w-9 place-items-center rounded-full text-ds-ink md:hidden"
            >
              <Icon name={menuOpen ? "x" : "menu"} size={18} />
            </button>
          </div>
        </div>
        {menuOpen ? (
          <div id="public-mobile-menu" className="border-t border-ds-line bg-white px-4 py-4 md:hidden">
            <nav className="flex flex-col gap-1" aria-label="Mobile primary">
              {[
                { href: "/", label: "Overview" },
                { href: "/employer", label: "Employer workspace" },
                { href: "/employer#fx-heading", label: "FX & escrow" },
                { href: "/my-payouts", label: "My payouts" },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-[8px] px-3 py-2.5 text-[14px] font-medium text-ds-ink-soft hover:bg-ds-surface-soft"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        ) : null}
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-50 border-b border-ds-line bg-white">
      <div className="relative mx-auto flex h-[68px] max-w-[1320px] items-center justify-between px-6 sm:px-10 xl:px-14">
        <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Confide home">
          <BrandMark size={28} />
          <span className="text-[17px] font-semibold tracking-[-0.035em] text-ds-ink">confide</span>
        </Link>

        <nav
          className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 md:flex"
          aria-label="Primary"
        >
          {landingLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-2 text-[13.5px] font-medium text-ds-muted transition-colors hover:text-ds-ink"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3 sm:gap-4">
          <Link
            href="/login"
            className="text-[13.5px] font-medium text-ds-muted transition-colors hover:text-ds-ink"
          >
            Sign In
          </Link>
          <Link
            href="/employer"
            className="inline-flex items-center justify-center rounded-full bg-ds-ink px-4 py-2 text-[12.5px] font-semibold tracking-[-0.01em] text-white transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/25"
          >
            Open app
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="landing-mobile-menu"
            className="-mr-1 grid h-9 w-9 place-items-center rounded-full text-ds-ink md:hidden"
          >
            <Icon name={menuOpen ? "x" : "menu"} size={18} />
          </button>
        </div>
      </div>

      {menuOpen ? (
        <div
          id="landing-mobile-menu"
          className="border-b border-ds-line bg-white px-6 py-4 md:hidden"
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
