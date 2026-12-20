import Link from "next/link";
import { ArrowRight } from "lucide-react";
import HeroFilmShowcase from "./HeroFilmShowcase";
import {
  DoodleCurvedArrow,
  DoodleDottedArc,
  DoodleLoop,
  DoodlePlusCluster,
  DoodleSparkle,
  DoodleUnderline,
} from "./Doodles";

export default function LandingHero() {
  return (
    <section aria-labelledby="hero-heading" className="relative overflow-hidden bg-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 select-none"
      >
        <DoodleLoop className="absolute left-[4%] top-[20%] hidden w-28 text-[#B9CDF3] lg:block" />
        <DoodleSparkle className="absolute left-[11%] top-[13%] w-5 text-[#EFCF9A]" />
        <DoodleSparkle className="absolute right-[7%] top-[16%] w-9 text-[#92D2E0]" />
        <DoodleSparkle className="absolute right-[11%] top-[25%] w-4 text-[#C9BFF0]" />
        <DoodlePlusCluster className="absolute bottom-[16%] left-[7%] hidden w-16 text-[#B9CDF3] sm:block" />
        <DoodleDottedArc className="absolute right-[4%] top-[44%] hidden w-28 text-[#C9BFF0] lg:block" />
        <DoodleCurvedArrow className="absolute left-[63%] top-[54%] hidden w-20 rotate-[24deg] text-[#92D2E0] xl:block" />
      </div>

      <div className="relative mx-auto grid w-full max-w-[1380px] items-center gap-14 px-6 pb-20 pt-14 sm:px-10 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-10 lg:pb-28 lg:pt-20 xl:px-14">
        <div className="relative z-10 text-center lg:text-left">
          <p className="m-0 inline-flex items-center gap-2 rounded-full border border-ds-line bg-white/90 px-3.5 py-1.5 text-[12px] font-semibold tracking-[0.01em] text-ds-blue shadow-ds-card">
            <span className="h-1.5 w-1.5 rounded-full bg-ds-blue" aria-hidden="true" />
            Confidential payroll · Stellar Testnet
          </p>

          <h1
            id="hero-heading"
            className="m-0 mt-6 text-balance text-[clamp(40px,5.4vw,76px)] font-[600] leading-[0.98] tracking-[-0.045em] text-ds-ink"
          >
            Salaries stay{" "}
            <span className="relative inline-block">
              private.
              <DoodleUnderline className="absolute -bottom-[0.12em] left-[2%] h-[0.16em] w-[96%] text-[#8FB5F0]" />
            </span>
            <br />
            Compliance stays{" "}
            <span className="relative inline-block">
              provable.
              <DoodleUnderline className="absolute -bottom-[0.12em] left-[2%] h-[0.16em] w-[96%] text-[#82CFDD]" />
            </span>
          </h1>

          <p className="m-0 mx-auto mt-6 max-w-[480px] text-[16.5px] leading-[1.55] text-ds-muted sm:text-[18px] lg:mx-0">
            Confidential B2B payroll and vendor escrow in USDC on Stellar. Salaries stay off-chain,
            every claim is proven compliant.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-ds-ink px-5 py-3 text-[14px] font-semibold tracking-[-0.01em] text-white shadow-ds-card transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/25"
            >
              Open Workspace
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link
              href="/employer"
              className="inline-flex items-center justify-center rounded-full border border-ds-line-strong bg-white px-5 py-3 text-[14px] font-semibold tracking-[-0.01em] text-ds-ink transition-colors duration-200 hover:border-ds-ink/30"
            >
              Preview Payroll Run
            </Link>
          </div>

          <dl className="m-0 mt-10 grid max-w-[460px] grid-cols-3 gap-4 border-t border-ds-line pt-6 text-left max-lg:mx-auto">
            {[
              ["0", "salaries published"],
              ["256 B", "Groth16 proof"],
              ["100%", "KYC-gated claims"],
            ].map(([value, label]) => (
              <div key={label}>
                <dt className="text-[26px] font-[600] leading-none tracking-[-0.04em] tabular-nums text-ds-ink">
                  {value}
                </dt>
                <dd className="m-0 mt-1.5 text-[12px] leading-snug text-ds-muted">{label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative">
          <HeroFilmShowcase />
        </div>
      </div>
    </section>
  );
}
