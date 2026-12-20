import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import HeroStage from "./HeroStage";
import PayrollDossierArt from "./PayrollDossierArt";

const proofFacts: ReadonlyArray<{ readonly label: string; readonly value: string }> = [
  { label: "Proof system", value: "Groth16 · BN254" },
  { label: "On-chain state", value: "Merkle root + nullifier" },
  { label: "Settlement", value: "USDC on Stellar Testnet" },
];

export default function LandingHero() {
  return (
    <HeroStage
      copy={
        <div className="flex flex-col items-start">
          <span className="inline-flex items-center gap-2 rounded-full border border-ds-line bg-white px-3 py-1.5 text-[12px] font-medium text-ds-muted shadow-ds-card">
            <span className="h-1.5 w-1.5 rounded-full bg-ds-green" aria-hidden="true" />
            Confidential B2B payroll on Stellar
          </span>

          <h1
            id="hero-heading"
            className="m-0 mt-5 text-[clamp(42px,5.4vw,74px)] font-[610] leading-[0.96] tracking-[-0.055em] text-ds-ink"
          >
            Salaries stay
            <br />
            <span className="relative isolate inline-block">
              <span
                aria-hidden="true"
                className="absolute inset-x-[-0.05em] bottom-[0.07em] -z-10 h-[0.3em] rounded-[5px] bg-[#D6E4FE]"
              />
              private.
            </span>
            <br />
            Compliance stays
            <br />
            <span className="relative isolate inline-block">
              <span
                aria-hidden="true"
                className="absolute inset-x-[-0.05em] bottom-[0.07em] -z-10 h-[0.3em] rounded-[5px] bg-[#C9EDF3]"
              />
              provable.
            </span>
          </h1>

          <p className="m-0 mt-6 max-w-[540px] text-[16.5px] leading-[1.6] text-ds-muted sm:text-[17.5px]">
            Pay global contractors and vendors in USDC. Your finance team locks one audited batch, your
            team claims with Face ID, and the public chain learns nothing except that every payout was
            compliant.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-ds-ink px-5 py-3 text-[14px] font-semibold tracking-[-0.01em] text-white shadow-ds-card transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/25"
            >
              Open Workspace
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-full border border-ds-line-strong bg-white px-5 py-3 text-[14px] font-semibold tracking-[-0.01em] text-ds-ink transition-transform duration-200 hover:-translate-y-0.5 hover:border-ds-ink/30 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/25"
            >
              Sign In
            </Link>
            <a
              href="#ledger"
              className="inline-flex items-center gap-1.5 px-2 py-2.5 text-[13.5px] font-medium text-ds-blue transition-colors hover:text-ds-blue-hover"
            >
              See what the chain sees
              <ArrowDown size={14} aria-hidden="true" />
            </a>
          </div>

          <dl className="mt-9 grid w-full max-w-[560px] grid-cols-3 gap-x-4 gap-y-3 border-t border-ds-line pt-5 sm:gap-x-6">
            {proofFacts.map((fact) => (
              <div key={fact.label}>
                <dt className="text-[11px] text-ds-muted sm:text-[11.5px]">{fact.label}</dt>
                <dd className="m-0 mt-0.5 text-[12.5px] font-medium leading-snug tracking-[-0.01em] text-ds-ink sm:text-[13.5px]">
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      }
      art={<PayrollDossierArt />}
    />
  );
}
