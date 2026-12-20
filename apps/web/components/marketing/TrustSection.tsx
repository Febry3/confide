import {
  Fingerprint,
  Landmark,
  LockKeyhole,
  ShieldCheck,
  Waypoints,
  Zap,
} from "lucide-react";
import ContractTrustStrip from "./ContractTrustStrip";
import { DoodleRings, DoodleSparkle, DoodleSquiggle } from "./Doodles";

interface CustodyNode {
  readonly order: string;
  readonly title: string;
  readonly role: string;
  readonly never: string;
  readonly iconClass: string;
}

const custodyNodes: ReadonlyArray<CustodyNode> = [
  {
    order: "01",
    title: "Fystack MPC treasury",
    role: "Corporate custody. Sends one aggregate USDC transfer per batch.",
    never: "Never sees salaries, leaves or claim links.",
    iconClass: "bg-ds-blue-soft text-ds-blue",
  },
  {
    order: "02",
    title: "Trustless Work escrow",
    role: "Per-batch USDC escrow. Releases only on a verified ZK claim.",
    never: "Never mixes batches or holds operating funds.",
    iconClass: "bg-ds-teal-soft text-ds-teal-ink",
  },
  {
    order: "03",
    title: "Soroban verifier",
    role: "Stores roots and spent nullifiers. Verifies Groth16 with native BN254.",
    never: "Never stores names, salaries or secrets.",
    iconClass: "bg-ds-violet-soft text-ds-violet",
  },
  {
    order: "04",
    title: "Passkey Smart Wallet",
    role: "Seedless contractor smart account via device biometrics.",
    never: "Never needs a seed phrase or links to the employer.",
    iconClass: "bg-ds-green-soft text-ds-green",
  },
];

const supportRails = [
  {
    title: "Reflector Oracle FX",
    role: "Live FX feeds for CLP, TRY, IDR and USD.",
    iconClass: "bg-ds-teal-soft text-ds-teal-ink",
    Icon: Waypoints,
  },
  {
    title: "OpenZeppelin Relayer",
    role: "Sponsors gas for Passkey claims.",
    iconClass: "bg-ds-blue-soft text-ds-blue",
    Icon: Zap,
  },
] as const;

const zeroLeakGuarantees = [
  {
    title: "Corporate MPC treasury",
    body: "Sees one aggregate transfer. Never salaries or identities.",
    iconClass: "bg-ds-blue-soft text-ds-blue",
    Icon: Landmark,
  },
  {
    title: "Trustless Work escrow",
    body: "Each batch is ring-fenced and releases only on a valid proof.",
    iconClass: "bg-ds-teal-soft text-ds-teal-ink",
    Icon: LockKeyhole,
  },
  {
    title: "Soroban and Passkey claims",
    body: "Only roots and nullifiers on-chain. Fresh unlinkable wallets.",
    iconClass: "bg-ds-violet-soft text-ds-violet",
    Icon: Fingerprint,
  },
] as const;

const stack = [
  "Stellar",
  "Fystack",
  "Trustless Work",
  "Reflector",
  "OpenZeppelin Relayer",
  "Passkey Kit",
  "Circom · snarkjs",
] as const;

export default function TrustSection() {
  return (
    <section
      id="security"
      aria-labelledby="security-heading"
      className="relative scroll-mt-16 overflow-hidden border-y border-ds-line bg-white"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
        <DoodleSquiggle className="absolute left-[9%] top-[92px] hidden w-20 text-[#B9CDF3] lg:block" />
        <DoodleSparkle className="absolute right-[10%] top-[104px] hidden w-6 text-[#C9BFF0] lg:block" />
        <DoodleRings className="absolute right-[4%] top-[40%] hidden w-20 text-[#92D2E0] xl:block" />
        <DoodleSparkle className="absolute bottom-[12%] left-[5%] hidden w-5 text-[#EFCF9A] xl:block" />
      </div>
      <div className="relative mx-auto max-w-[1320px] px-6 py-20 sm:px-10 lg:py-28 xl:px-14">
        <div className="mx-auto max-w-[640px] text-center">
          <p className="m-0 text-[12px] font-semibold tracking-[0.01em] text-ds-blue">
            Security &amp; custody
          </p>
          <h2
            id="security-heading"
            className="m-0 mt-3 text-balance text-[clamp(30px,3.8vw,48px)] font-[600] leading-[1.04] tracking-[-0.045em] text-ds-ink"
          >
            Built so the money can&apos;t lie.
          </h2>
          <p className="m-0 mt-4 text-[15.5px] leading-[1.6] text-ds-muted">
            Six layers. No single service sees both the roster and the funds.
          </p>
        </div>

        <div className="mt-10 rounded-[24px] border border-ds-line bg-white p-5 shadow-ds-card sm:p-7">
          <div className="grid gap-3 lg:grid-cols-4">
            {custodyNodes.map((node) => (
              <article
                key={node.order}
                className="flex flex-col rounded-2xl border border-ds-line bg-ds-surface-soft p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold tabular-nums text-ds-blue">
                    {node.order}
                  </span>
                  <span
                    className={`grid h-8 w-8 place-items-center rounded-lg ${node.iconClass}`}
                    aria-hidden="true"
                  >
                    <ShieldCheck size={15} />
                  </span>
                </div>
                <h3 className="m-0 mt-3 text-[14.5px] font-[600] tracking-[-0.02em] text-ds-ink">
                  {node.title}
                </h3>
                <p className="m-0 mt-2 text-[12.5px] leading-[1.55] text-ds-muted">{node.role}</p>
                <p className="m-0 mt-3 border-t border-ds-line pt-2.5 text-[11.5px] leading-[1.5] text-ds-faint">
                  {node.never}
                </p>
              </article>
            ))}
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {supportRails.map((rail) => (
              <div
                key={rail.title}
                className="flex items-start gap-3 rounded-2xl border border-ds-line bg-white p-4"
              >
                <span
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${rail.iconClass}`}
                  aria-hidden="true"
                >
                  <rail.Icon size={15} />
                </span>
                <div>
                  <h3 className="m-0 text-[13.5px] font-[600] tracking-[-0.02em] text-ds-ink">
                    {rail.title}
                  </h3>
                  <p className="m-0 mt-1 text-[12.5px] leading-[1.55] text-ds-muted">{rail.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6">
          <ContractTrustStrip />
        </div>

        <div className="mt-14">
          <h2 className="m-0 text-center text-[clamp(24px,2.8vw,34px)] font-[600] leading-[1.08] tracking-[-0.04em] text-ds-ink">
            Custody &amp; Zero-Leak Guarantee
          </h2>
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            {zeroLeakGuarantees.map((item) => (
              <article
                key={item.title}
                className="rounded-2xl border border-ds-line bg-white p-5 shadow-ds-card"
              >
                <span
                  className={`grid h-9 w-9 place-items-center rounded-xl ${item.iconClass}`}
                  aria-hidden="true"
                >
                  <item.Icon size={17} />
                </span>
                <h3 className="m-0 mt-3.5 text-[15px] font-[600] tracking-[-0.02em] text-ds-ink">
                  {item.title}
                </h3>
                <p className="m-0 mt-2 text-[13px] leading-[1.6] text-ds-muted">{item.body}</p>
              </article>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-center gap-2.5 border-t border-ds-line pt-8">
          <span className="mr-1 text-[12px] font-medium text-ds-muted">Built with</span>
          {stack.map((name) => (
            <span
              key={name}
              className="rounded-full border border-ds-line bg-white px-3 py-1.5 text-[12px] font-medium text-ds-ink-soft"
            >
              {name}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
