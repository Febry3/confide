import Link from "next/link";
import { ArrowRight, Check, CircleAlert } from "lucide-react";
import LandingHero from "@/components/marketing/LandingHero";
import LedgerScene from "@/components/marketing/LedgerScene";
import ProofChapters from "@/components/marketing/ProofChapters";
import ProtocolRail from "@/components/marketing/ProtocolRail";
import TrustSection from "@/components/marketing/TrustSection";
import BuilderBand from "@/components/marketing/BuilderBand";

function WhyHardSection() {
  return (
    <section aria-labelledby="problem-heading" className="border-b border-ds-line bg-white">
      <div className="mx-auto max-w-[1320px] px-6 py-16 sm:px-10 lg:py-20 xl:px-14">
        <p className="m-0 text-[12px] font-semibold tracking-[0.01em] text-ds-blue">The problem</p>
        <h2
          id="problem-heading"
          className="m-0 mt-3 max-w-[560px] text-[clamp(30px,3.8vw,48px)] font-[600] leading-[1.04] tracking-[-0.045em] text-ds-ink"
        >
          On-chain payroll leaks by default.
        </h2>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          <div className="border-t border-ds-line pt-5">
            <span className="text-[12px] font-semibold tabular-nums text-ds-faint">01</span>
            <h3 className="m-0 mt-2 text-[19px] font-[600] leading-[1.18] tracking-[-0.03em] text-ds-ink">
              Salaries are public.
            </h3>
            <p className="m-0 mt-2 text-[13.5px] leading-[1.55] text-ds-muted">
              Anyone can read amounts and wallet graphs.
            </p>
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-ds-blue-soft/70 px-3.5 py-2.5 text-[11.5px] tabular-nums text-ds-ink">
              <span className="text-ds-muted">GB7Q…K2M9 → Ana</span>
              <span className="shrink-0 font-medium">2,400.0000000 USDC</span>
            </div>
          </div>

          <div className="border-t border-ds-line pt-5">
            <span className="text-[12px] font-semibold tabular-nums text-ds-faint">02</span>
            <h3 className="m-0 mt-2 text-[19px] font-[600] leading-[1.18] tracking-[-0.03em] text-ds-ink">
              Mixers ignore KYC.
            </h3>
            <p className="m-0 mt-2 text-[13.5px] leading-[1.55] text-ds-muted">
              Compliance cannot be optional.
            </p>
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-ds-violet-soft/70 px-3.5 py-2.5 text-[11.5px]">
              <span className="tabular-nums text-ds-ink">kycVerified == 1</span>
              <span className="inline-flex items-center gap-1 font-medium text-ds-violet">
                <Check size={12} strokeWidth={2.4} aria-hidden="true" />
                enforced
              </span>
            </div>
          </div>

          <div className="border-t border-ds-line pt-5">
            <span className="text-[12px] font-semibold tabular-nums text-ds-faint">03</span>
            <h3 className="m-0 mt-2 text-[19px] font-[600] leading-[1.18] tracking-[-0.03em] text-ds-ink">
              Spreadsheets hide errors.
            </h3>
            <p className="m-0 mt-2 text-[13.5px] leading-[1.55] text-ds-muted">
              Duplicates slip through before funds lock.
            </p>
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-ds-amber-soft/70 px-3.5 py-2.5 text-[11.5px]">
              <span className="tabular-nums text-ds-ink">INV-CLP-001</span>
              <span className="inline-flex items-center gap-1 font-medium text-ds-amber">
                <CircleAlert size={12} aria-hidden="true" />
                duplicate
              </span>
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
      className="overflow-hidden border-t border-ds-line bg-white"
    >
      <div className="mx-auto flex max-w-[960px] flex-col items-center px-6 py-24 text-center sm:px-10 lg:py-32">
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
        <p className="m-0 mt-5 max-w-[460px] text-[15.5px] leading-[1.6] text-ds-muted">
          Run a confidential batch end to end on Stellar Testnet.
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
