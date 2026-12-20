import Link from "next/link";

export default function SiteHeader() {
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
