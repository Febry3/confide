import Link from "next/link";
import { ArrowRight, Check, CircleAlert, ShieldCheck } from "lucide-react";
import LandingHero from "@/components/marketing/LandingHero";
import LedgerScene from "@/components/marketing/LedgerScene";
import ProofChapters from "@/components/marketing/ProofChapters";
import ProtocolRail from "@/components/marketing/ProtocolRail";
import TrustSection from "@/components/marketing/TrustSection";
import BuilderBand from "@/components/marketing/BuilderBand";

function WhyHardSection() {
  return (
    <section
      aria-labelledby="problem-heading"
      className="border-b border-ds-line bg-white"
    >
      <div className="mx-auto max-w-[1320px] px-6 py-20 sm:px-10 lg:py-28 xl:px-14">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-end">
          <div>
            <p className="m-0 text-[12px] font-semibold tracking-[0.01em] text-ds-blue">
              Why confidential payroll is hard
            </p>
            <h2
              id="problem-heading"
              className="m-0 mt-3 max-w-[520px] text-[clamp(30px,3.8vw,48px)] font-[600] leading-[1.04] tracking-[-0.045em] text-ds-ink"
            >
              On-chain payroll leaks by default.
            </h2>
          </div>
          <p className="m-0 max-w-[500px] text-[16px] leading-[1.6] text-ds-muted lg:justify-self-end">
            Public blockchains publish every transfer. Mixers trade privacy for compliance. Manual
            spreadsheets hide expensive mistakes. Confide fixes all three in one audited batch.
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-3 lg:gap-10">
          <div className="border-t border-ds-line pt-6">
            <span className="text-[12px] font-semibold tabular-nums text-ds-faint">01</span>
            <h3 className="m-0 mt-3 text-[21px] font-[600] leading-[1.15] tracking-[-0.03em] text-ds-ink">
              Every on-chain salary is public.
            </h3>
            <p className="m-0 mt-3 text-[14px] leading-[1.6] text-ds-muted">
              Amounts, payment frequency and wallet graphs are readable by competitors, coworkers and the
              public.
            </p>
            <div className="mt-5 rounded-2xl bg-ds-blue-soft/70 p-4">
              <p className="m-0 text-[11px] font-medium text-ds-muted">Public ledger · anyone can read</p>
              <div className="mt-2.5 space-y-1.5 text-[12px] tabular-nums text-ds-ink">
                <p className="m-0 flex items-center justify-between gap-3">
                  <span className="text-ds-muted">GB7Q…K2M9 → Ana</span>
                  <span className="font-medium">2,400.0000000 USDC</span>
                </p>
                <p className="m-0 flex items-center justify-between gap-3">
                  <span className="text-ds-muted">GB7Q…K2M9 → Emre</span>
                  <span className="font-medium">1,150.0000000 USDC</span>
                </p>
              </div>
              <p className="m-0 mt-3 text-[11px] text-ds-muted">
                Salary and recipient stay linked forever.
              </p>
            </div>
          </div>

          <div className="border-t border-ds-line pt-6">
            <span className="text-[12px] font-semibold tabular-nums text-ds-faint">02</span>
            <h3 className="m-0 mt-3 text-[21px] font-[600] leading-[1.15] tracking-[-0.03em] text-ds-ink">
              Mixers trade privacy for compliance.
            </h3>
            <p className="m-0 mt-3 text-[14px] leading-[1.6] text-ds-muted">
              Legitimate businesses cannot use unregulated pools. Confidential payroll only works when KYC
              is enforced mathematically.
            </p>
            <div className="mt-5 rounded-2xl bg-ds-violet-soft/70 p-4">
              <p className="m-0 text-[11px] font-medium text-ds-muted">Circuit constraint</p>
              <p className="m-0 mt-2 text-[14px] font-medium tabular-nums text-ds-ink">
                kycVerified == 1
              </p>
              <p className="m-0 mt-2 flex items-center gap-1.5 text-[11.5px] font-medium text-ds-violet">
                <Check size={12} strokeWidth={2.4} aria-hidden="true" />
                Proof is rejected on-chain if the flag is not active
              </p>
            </div>
          </div>

          <div className="border-t border-ds-line pt-6">
            <span className="text-[12px] font-semibold tabular-nums text-ds-faint">03</span>
            <h3 className="m-0 mt-3 text-[21px] font-[600] leading-[1.15] tracking-[-0.03em] text-ds-ink">
              Spreadsheets hide expensive mistakes.
            </h3>
            <p className="m-0 mt-3 text-[14px] leading-[1.6] text-ds-muted">
              Duplicate invoices, math errors and missing KYC slip through manual review right before funds
              are locked.
            </p>
            <div className="mt-5 rounded-2xl bg-ds-amber-soft/70 p-4">
              <p className="m-0 text-[11px] font-medium text-ds-muted">Payroll intake</p>
              <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl bg-white/70 px-3 py-2.5 text-[12px]">
                <span className="text-ds-ink">INV-CLP-001</span>
                <span className="inline-flex items-center gap-1 font-medium text-ds-amber">
                  <CircleAlert size={12} aria-hidden="true" />
                  Duplicate invoice
                </span>
              </div>
              <p className="m-0 mt-2 flex items-center gap-1.5 text-[11.5px] font-medium text-ds-green">
                <ShieldCheck size={12} strokeWidth={2.4} aria-hidden="true" />
                Deterministic checks block approval until resolved
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section
      aria-labelledby="cta-heading"
      className="relative overflow-hidden border-t border-ds-line bg-white"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(640px_320px_at_50%_0%,rgba(29,78,216,0.09),transparent_70%),radial-gradient(520px_280px_at_78%_100%,rgba(14,116,144,0.09),transparent_72%)]"
      />
      <div className="relative mx-auto flex max-w-[960px] flex-col items-center px-6 py-24 text-center sm:px-10 lg:py-32">
        <span className="inline-flex items-center gap-2 rounded-full border border-ds-line bg-white px-3 py-1.5 text-[12px] font-medium text-ds-muted shadow-ds-card">
          <span className="h-1.5 w-1.5 rounded-full bg-ds-green" aria-hidden="true" />
          Live on Stellar Testnet
        </span>
        <h2
          id="cta-heading"
          className="m-0 mt-6 max-w-[840px] text-[clamp(38px,6vw,78px)] font-[610] leading-[0.98] tracking-[-0.055em] text-ds-ink"
        >
          Payroll that stays private.
          <br />
          <span className="relative isolate inline-block">
            <span
              aria-hidden="true"
              className="absolute inset-x-[-0.05em] bottom-[0.07em] -z-10 h-[0.3em] rounded-[5px] bg-[#D6E4FE]"
            />
            Proof that doesn&apos;t.
          </span>
        </h2>
        <p className="m-0 mt-6 max-w-[540px] text-[16px] leading-[1.6] text-ds-muted">
          Open the demo workspace to run a confidential batch end to end, from invoice audit to a private
          Passkey claim on Soroban.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-ds-ink px-5 py-3 text-[14px] font-semibold tracking-[-0.01em] text-white shadow-ds-card transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/25"
          >
            Open demo workspace
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link
            href="/employer"
            className="inline-flex items-center justify-center rounded-full border border-ds-line-strong bg-white px-5 py-3 text-[14px] font-semibold tracking-[-0.01em] text-ds-ink transition-transform duration-200 hover:-translate-y-0.5 hover:border-ds-ink/30"
          >
            Preview Payroll Run
          </Link>
        </div>
        <p className="m-0 mt-7 text-[12px] text-ds-faint">
          Stellar Testnet only · USDC settlement · Non-custodial escrow
        </p>
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <main className="landing-root min-h-screen overflow-x-clip">
      <LandingHero />
      <LedgerScene />
      <WhyHardSection />
      <ProofChapters />
      <ProtocolRail />
      <TrustSection />
      <BuilderBand />
      <FinalCta />
    </main>
  );
}
