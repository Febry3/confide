import { FileSearch, LineChart, LockKeyhole, ShieldCheck } from "lucide-react";
import { DoodleLoop, DoodlePlusCluster, DoodleSparkle } from "./Doodles";

interface ProtocolStep {
  readonly index: string;
  readonly title: string;
  readonly description: string;
  readonly Icon: typeof FileSearch;
}

const steps: ReadonlyArray<ProtocolStep> = [
  {
    index: "01",
    title: "Audit & approve",
    description:
      "Extract rows from CSV or invoice. Duplicates, math errors and missing KYC block approval.",
    Icon: FileSearch,
  },
  {
    index: "02",
    title: "Price & prove solvency",
    description:
      "Reflector prices every currency into USDC stroops. The batch must be 100% covered.",
    Icon: LineChart,
  },
  {
    index: "03",
    title: "Fund escrow & commit root",
    description:
      "One aggregate MPC transfer funds Trustless Work escrow. Then the root is committed.",
    Icon: LockKeyhole,
  },
  {
    index: "04",
    title: "Claim in private",
    description: "Passkey wallet, browser Groth16 proof, nullifier recorded, USDC released.",
    Icon: ShieldCheck,
  },
];

export default function ProtocolRail() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="protocol-heading"
      className="relative scroll-mt-16 overflow-hidden border-y border-ds-line bg-white"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
        <DoodlePlusCluster className="absolute left-[8%] top-[88px] hidden w-14 text-[#B9CDF3] lg:block" />
        <DoodleLoop className="absolute right-[7%] top-[92px] hidden w-24 text-[#92D2E0] lg:block" />
        <DoodleSparkle className="absolute right-[15%] top-[210px] hidden w-5 text-[#EFCF9A] lg:block" />
        <DoodleSparkle className="absolute bottom-[20%] left-[3%] hidden w-4 text-[#C9BFF0] xl:block" />
      </div>
      <div className="relative mx-auto max-w-[1320px] px-6 py-20 sm:px-10 lg:py-28 xl:px-14">
        <div className="mx-auto max-w-[640px] text-center">
          <p className="m-0 text-[12px] font-semibold tracking-[0.01em] text-ds-blue">How it works</p>
          <h2
            id="protocol-heading"
            className="m-0 mt-3 text-balance text-[clamp(30px,3.8vw,48px)] font-[600] leading-[1.04] tracking-[-0.045em] text-ds-ink"
          >
            Four steps from invoice to private payout.
          </h2>
          <p className="m-0 mt-4 text-[15.5px] leading-[1.6] text-ds-muted">
            Live adapters target Stellar Testnet and Fystack Sandbox only.
          </p>
        </div>

        <ol className="m-0 mt-14 grid list-none gap-10 p-0 md:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {steps.map((step) => (
            <li key={step.index}>
              <div className="flex items-center gap-3 text-[12px] font-semibold tabular-nums text-ds-faint">
                <span>{step.index}</span>
                <span className="h-px flex-1 bg-ds-line" aria-hidden="true" />
                <step.Icon size={16} className="text-ds-blue" aria-hidden="true" />
              </div>
              <h3 className="m-0 mt-4 text-[17px] font-[600] tracking-[-0.025em] text-ds-ink">
                {step.title}
              </h3>
              <p className="m-0 mt-2 text-[13.5px] leading-[1.55] text-ds-muted">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
