import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  DoodleLoop,
  DoodlePlusCluster,
  DoodleSparkle,
  DoodleSquiggle,
} from "@/components/marketing/Doodles";
import LandingHero from "@/components/marketing/LandingHero";
import LedgerScene from "@/components/marketing/LedgerScene";
import ProofChapters from "@/components/marketing/ProofChapters";
import ProtocolRail from "@/components/marketing/ProtocolRail";
import TrustSection from "@/components/marketing/TrustSection";
import BuilderBand from "@/components/marketing/BuilderBand";

function FinalCta() {
  return (
    <section
      aria-labelledby="cta-heading"
      className="relative overflow-hidden border-t border-ds-line bg-white"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
        <DoodleLoop className="absolute left-[7%] top-[26%] hidden w-24 text-[#B9CDF3] lg:block" />
        <DoodleSparkle className="absolute right-[9%] top-[20%] w-8 text-[#92D2E0]" />
        <DoodleSparkle className="absolute left-[14%] bottom-[22%] hidden w-5 text-[#EFCF9A] lg:block" />
        <DoodlePlusCluster className="absolute bottom-[18%] right-[11%] hidden w-14 text-[#C9BFF0] lg:block" />
        <DoodleSquiggle className="absolute right-[6%] top-[46%] hidden w-20 text-[#EFCF9A] xl:block" />
      </div>
      <div className="relative mx-auto flex max-w-[960px] flex-col items-center px-6 py-24 text-center sm:px-10 lg:py-32">
        <h2
          id="cta-heading"
          className="m-0 max-w-[820px] text-balance text-[clamp(38px,5.6vw,72px)] font-[600] leading-[1.0] tracking-[-0.045em] text-ds-ink"
        >
          Payroll that stays private.
          <br />
          Proof that doesn&apos;t.
        </h2>
        <p className="m-0 mt-5 max-w-[440px] text-[16px] leading-[1.6] text-ds-muted">
          Run a confidential batch end to end on Stellar Testnet.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-ds-ink px-5 py-3 text-[14px] font-semibold tracking-[-0.01em] text-white shadow-ds-card transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/25"
          >
            Open demo workspace
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link
            href="/employer"
            className="inline-flex items-center justify-center rounded-full border border-ds-line-strong bg-white px-5 py-3 text-[14px] font-semibold tracking-[-0.01em] text-ds-ink transition-colors duration-200 hover:border-ds-ink/30"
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

function PayrollOperationsSection() {
  const capabilities = [
    {
      title: "Payee Directory",
      copy: "Save employees, contractors and vendors with unique org emails, KYC flags, payout currencies and optional PPh 21 tax profiles — or import a CSV roster with row-level validation.",
    },
    {
      title: "Maker/Checker Approvals",
      copy: "Drafts move draft → submitted → approved → locked. Self-approval is blocked, edits invalidate approval hashes, and only an MPC Approver can lock escrow.",
    },
    {
      title: "Recurring Payroll Drafts",
      copy: "Weekly, biweekly or monthly schedules reuse the same audit, KYC, FX and treasury checks and stop at submitted. Nothing locks or calls Fystack without a human checker.",
    },
    {
      title: "Reminders & Private My Payouts",
      copy: "Automatic and manual claim reminders stop after a claim or at the configured cap. Contractors keep a local-only My Payouts history with export and clear controls.",
    },
    {
      title: "Analytics & Report Export",
      copy: "Exact Stroops spend by currency, month-over-month totals, claim rate, unclaimed balances and anomaly trends, with organization-scoped CSV and print-ready reports.",
    },
    {
      title: "PPh 21 Estimates & Refunds",
      copy: "Optional Indonesian PPh 21 estimates (TER / freelancer rules) are clearly labelled and off-chain only. Expired batches can be cancelled on-chain to refund unclaimed escrow.",
    },
  ];
  return (
    <section aria-labelledby="payroll-ops-heading" className="border-t border-ds-line bg-white">
      <div className="mx-auto max-w-[1320px] px-6 py-20 sm:px-10 lg:py-24 xl:px-14">
        <div className="max-w-[720px]">
          <p className="m-0 text-[12px] font-semibold tracking-[0.01em] text-ds-blue">
            Payroll operations layer
          </p>
          <h2
            id="payroll-ops-heading"
            className="m-0 mt-3 text-[clamp(30px,3.8vw,46px)] font-[600] leading-[1.04] tracking-[-0.045em] text-ds-ink"
          >
            From one-off batch to a finance team&apos;s payroll system.
          </h2>
          <p className="m-0 mt-4 text-[15.5px] leading-[1.6] text-ds-muted">
            Payees, schedule-driven drafts, maker/checker approvals, claim reminders, analytics exports,
            PPh 21 estimates and expired-batch escrow refunds sit on top of the confidential ZK
            pipeline without weakening custody or privacy boundaries.
          </p>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {capabilities.map((item, index) => (
            <article
              key={item.title}
              className="rounded-2xl border border-ds-line bg-white p-5 shadow-ds-card"
            >
              <span className="text-[12px] font-semibold tabular-nums text-ds-faint">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="m-0 mt-2.5 text-[18px] font-[600] leading-tight tracking-[-0.025em] text-ds-ink">
                {item.title}
              </h3>
              <p className="m-0 mt-2 text-[13.5px] leading-[1.6] text-ds-muted">{item.copy}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <main className="landing-root min-h-screen overflow-x-clip">
      <LandingHero />
      <LedgerScene />
      <ProofChapters />
      <ProtocolRail />
      <TrustSection />
      <PayrollOperationsSection />
      <BuilderBand />
      <FinalCta />
    </main>
  );
}
