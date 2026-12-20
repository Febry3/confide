import Link from "next/link";
import { ArrowRight } from "lucide-react";
import PayrollDossierArt from "./PayrollDossierArt";

export default function LandingHero() {
  return (
    <section aria-labelledby="hero-heading" className="relative bg-white">
      <div className="mx-auto flex max-w-[1320px] flex-col items-center px-6 pb-6 pt-16 text-center sm:px-10 lg:pt-24 xl:px-14">
        <h1
          id="hero-heading"
          className="m-0 max-w-[980px] text-balance text-[clamp(40px,6.2vw,82px)] font-[600] leading-[0.98] tracking-[-0.045em] text-ds-ink"
        >
          Salaries stay private.
          <br />
          Compliance stays provable.
        </h1>

        <p className="m-0 mt-6 max-w-[560px] text-[16.5px] leading-[1.55] text-ds-muted sm:text-[18px]">
          Confidential B2B payroll and vendor escrow in USDC on Stellar. Salaries stay off-chain,
          every claim is proven compliant.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-ds-ink px-5 py-3 text-[14px] font-semibold tracking-[-0.01em] text-white shadow-ds-card transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/25"
          >
            Open Workspace
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <p className="m-0 mt-4 text-[12.5px] text-ds-faint">
          Live on Stellar Testnet · Demo workspace ready
        </p>
      </div>

      <div className="mx-auto w-full max-w-[680px] px-6 pb-20 pt-6 sm:px-10 lg:pb-24">
        <PayrollDossierArt />
      </div>
    </section>
  );
}
