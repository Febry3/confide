import Link from "next/link";
import {
  ArrowRight,
  Code2,
  FileSearch,
  Fingerprint,
  Landmark,
  LineChart,
  LockKeyhole,
  Send,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import ContractTrustStrip from "@/components/marketing/ContractTrustStrip";

const features = [
  {
    icon: Landmark,
    tag: "Fystack Sandbox · MPC",
    title: "Corporate MPC treasury",
    description:
      "Upstream enterprise custody for the company's Stellar Testnet XLM/USDC. Checks trustline readiness and USDC reserve coverage, then sends one idempotent aggregate lump sum to the batch escrow — never salaries, identities, leaves or claim secrets.",
  },
  {
    icon: LineChart,
    tag: "Reflector Oracle",
    title: "Reflector FX & solvency",
    description:
      "Convert CLP, TRY, IDR and USD obligations into exact integer stroops with oracle timestamps, then enforce both the 100% leaf-sum invariant and Fystack MPC treasury coverage before locking.",
  },
  {
    icon: LockKeyhole,
    tag: "Trustless Work",
    title: "Per-batch non-custodial escrow",
    description:
      "Deploy and fund a dedicated USDC escrow for each approved batch. Trustless Work ring-fences contractor obligations separately from the corporate MPC treasury and releases only on a verified ZK claim.",
  },
  {
    icon: ShieldCheck,
    tag: "Circom · BN254",
    title: "ZK compliance on Soroban",
    description:
      "Each payout leaf commits a secret, exact USDC amount, KYC flag and batch ID inside a Poseidon Merkle tree. Only the root is committed to the Soroban verifier after Fystack funding executes.",
  },
  {
    icon: Fingerprint,
    tag: "Passkey Kit",
    title: "Seedless contractor smart wallets",
    description:
      "Contractors open a private claim link and use Face ID, Touch ID or Windows Hello to provision a fresh Stellar smart wallet — no seed phrases, extensions or linkage to the employer.",
  },
  {
    icon: Send,
    tag: "OpenZeppelin Relayer",
    title: "Gasless claim submission",
    description:
      "OpenZeppelin Relayer Channels sponsors network fees for Passkey Smart Wallet onboarding and claims so contractors need no XLM. It never holds employer payroll funds or Fystack credentials.",
  },
  {
    icon: FileSearch,
    tag: "Read-only",
    title: "Read-only AI auditor & invoice studio",
    description:
      "Upload multi-currency payroll CSVs or vendor invoice PDFs and images, or draft branded invoices in the Studio with AI or manual line items. Strict schema extraction plus deterministic math, duplicate, KYC and policy-cap checks; AI holds no keys and cannot withdraw.",
  },
  {
    icon: Code2,
    tag: "Reusable",
    title: "ZK Compliance SDK",
    description:
      "Merkle builder, claim credentials, browser Groth16 prover, Soroban BN254 serializers and typed verifier bindings packaged for Stellar builders.",
  },
];

const layers = [
  {
    order: "01",
    name: "Fystack MPC Treasury",
    role: "Upstream corporate XLM/USDC custody, policy approvals, USDC trustline and one aggregate lump-sum batch funding transfer.",
    never: "Never sees salaries, identities, leaves or claim secrets; never acts as per-batch escrow.",
  },
  {
    order: "02",
    name: "Reflector Oracle FX",
    role: "Testnet price feed converting local payroll currencies into exact USDC quotes with freshness timestamps.",
    never: "Never custodies funds or signs payroll transactions.",
  },
  {
    order: "03",
    name: "Trustless Work Escrow",
    role: "Per-batch non-custodial Stellar escrow ring-fencing each approved batch until valid claims release funds.",
    never: "Never holds the company's operating treasury or sees individual salaries.",
  },
  {
    order: "04",
    name: "ZK Payroll Verifier on Soroban",
    role: "Commits the Poseidon Merkle root after funding, verifies Groth16 BN254 claims and records on-chain nullifiers.",
    never: "Never stores recipient labels, salaries, Merkle leaves or claim secrets.",
  },
  {
    order: "05",
    name: "Passkey Smart Wallet",
    role: "Seedless contractor smart account provisioned with WebAuthn biometrics for each private claim.",
    never: "Never requires seed phrases or links the contractor wallet to the employer.",
  },
  {
    order: "06",
    name: "OpenZeppelin Relayer",
    role: "Channels gasless fee sponsorship for contractor Passkey onboarding and claim transactions on Stellar Testnet.",
    never: "Never custodies employer payroll funds, Fystack keys or Fystack withdrawal permissions.",
  },
];

const steps = [
  {
    index: "01",
    title: "AI audit & invoice studio",
    description: "Structured extraction + deterministic validator gates approval on unresolved errors; draft invoices with AI or manual line items.",
    code: "DUPLICATE_INVOICE / MATH_MISMATCH",
  },
  {
    index: "02",
    title: "FX + Fystack solvency",
    description:
      "Reflector prices every leaf into stroops; the MPC treasury must cover the exact batch total with an active USDC trustline.",
    code: "sum(leaf) === total && mpcUsdc >= total",
  },
  {
    index: "03",
    title: "MPC funding + escrow lock",
    description:
      "Fystack sends one idempotent aggregate USDC transfer to Trustless Work; the Merkle root commits only after the transfer executes.",
    code: "X-Idempotency-Key: batchId → commit_batch",
  },
  {
    index: "04",
    title: "Private claim",
    description:
      "Passkey Smart Wallet + OpenZeppelin Relayer submit a browser Groth16 proof binding recipient and exact amount; nullifier blocks replay.",
    code: "verify_claim(proof, publicInputs)",
  },
];

const zeroLeakGuarantees = [
  "Fystack MPC Treasury sees only one aggregate lump-sum USDC transfer — never individual salaries, contractor identities, Merkle leaves or Private Claim Links.",
  "Trustless Work Escrow holds each approved batch separately and releases funds only against a verified Groth16 proof.",
  "The Soroban verifier stores only batch Merkle roots and spent nullifier hashes — 0 bytes of salary or PII ever reach the public ledger.",
  "Passkey Smart Wallets are seedless, fresh and unlinkable, with $0 gas fees sponsored by OpenZeppelin Relayer.",
];

const eyebrowClass = "m-0 font-mono text-[10.5px] uppercase tracking-[0.12em] text-acid";
const sectionTitleClass = "mt-2 text-[clamp(26px,3vw,38px)] font-semibold leading-[1.05] tracking-[-0.045em]";
const sectionSubClass = "m-0 max-w-[460px] text-sm leading-relaxed text-muted";
const btnPrimaryClass =
  "inline-flex items-center justify-center gap-2 rounded-[9px] bg-acid px-3.5 py-2.5 text-[13px] font-semibold tracking-[-0.01em] text-black transition-transform hover:-translate-y-px";
const btnSecondaryClass =
  "inline-flex items-center justify-center gap-2 rounded-[9px] border border-white/15 bg-white/[0.055] px-3.5 py-2.5 text-[13px] font-semibold tracking-[-0.01em] text-ink transition-all hover:-translate-y-px hover:bg-white/[0.09]";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-[1280px] px-4 pb-10 pt-12 sm:px-7">
      <section className="grid items-center gap-12 py-8 pb-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div className="flex flex-col items-start gap-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-glow" aria-hidden="true" />
            <span>Stellar Testnet</span>
            <span>·</span>
            <strong className="font-medium text-acid">Build Your Bridge + Fystack Sandbox</strong>
          </div>
          <h1 className="m-0 text-[clamp(42px,5.8vw,72px)] font-[620] leading-[0.98] tracking-[-0.055em]">
            Payroll that stays
            <br />
            <em className="not-italic text-muted">private.</em> Proof that doesn&apos;t.
          </h1>
          <p className="m-0 max-w-[560px] text-base leading-[1.6] text-muted sm:text-[16.5px]">
            Confidential B2B payroll, invoicing and vendor escrow in USDC on Stellar Testnet.
            Corporate funds move from a Fystack MPC Treasury as one aggregate lump sum into Trustless
            Work per-batch escrow, while every contractor claim proves KYC compliance with a Passkey
            Smart Wallet and a Groth16 proof verified on Soroban — salaries and identities never touch
            the public ledger.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/dashboard" className={btnPrimaryClass}>
              Open Workspace <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link href="/login" className={btnSecondaryClass}>
              Sign In
            </Link>
            <Link href="/employer" className="inline-flex items-center gap-2 px-2 py-2.5 text-[13px] font-medium text-muted hover:text-ink">
              Preview Payroll Run
            </Link>
          </div>
          <div className="mt-2 flex w-full flex-wrap gap-x-6 gap-y-4 border-t border-white/[0.08] pt-5">
            <div>
              <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Proof system</div>
              <div className="mt-0.5 text-[15px] font-semibold tracking-[-0.02em]">Groth16 · BN254</div>
            </div>
            <div>
              <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">On-chain state</div>
              <div className="mt-0.5 text-[15px] font-semibold tracking-[-0.02em]">Root + nullifier only</div>
            </div>
            <div>
              <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Custody</div>
              <div className="mt-0.5 text-[15px] font-semibold tracking-[-0.02em]">Fystack MPC → escrow</div>
            </div>
          </div>
        </div>

        <div className="relative flex flex-col gap-4">
          <div className="overflow-hidden rounded-[18px] border border-white/15 bg-[linear-gradient(180deg,rgba(255,255,255,0.03),transparent_30%),#0e1014] shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
            <div className="flex items-center gap-2.5 border-b border-white/[0.08] bg-white/[0.02] px-4 py-3">
              <div className="flex gap-1.5" aria-hidden="true">
                <span className="h-[7px] w-[7px] rounded-full bg-white/15" />
                <span className="h-[7px] w-[7px] rounded-full bg-white/15" />
                <span className="h-[7px] w-[7px] rounded-full bg-white/15" />
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-muted">
                batch / lock-escrow
              </span>
              <span className="ml-auto rounded-full border border-acid/25 bg-acid/[0.08] px-2 py-0.5 font-mono text-[9.5px] text-acid">
                SOLVENT · 100%
              </span>
            </div>
            <div className="overflow-x-auto p-[18px] font-mono text-[11.5px] leading-[1.75]">
              <div className="whitespace-pre text-dim">// payout leaf — never leaves the browser</div>
              <div className="whitespace-pre">
                <span className="text-[#b9baff]">leaf</span> ={" "}
                <span className="text-[#8fe9ff]">Poseidon</span>(
                <span className="text-[#d8f59a]">secret</span>,{" "}
                <span className="text-[#d8f59a]">amount</span>,{" "}
                <span className="text-[#ffd166]">1</span>,{" "}
                <span className="text-[#d8f59a]">batchId</span>)
              </div>
              <div className="whitespace-pre">
                <span className="text-[#b9baff]">nullifier</span> ={" "}
                <span className="text-[#8fe9ff]">Poseidon</span>(
                <span className="text-[#d8f59a]">secret</span>,{" "}
                <span className="text-[#d8f59a]">batchId</span>)
              </div>
              <div className="my-3.5 h-px bg-white/[0.08]" />
              <div className="whitespace-pre text-dim">
                // Fystack MPC treasury — aggregate only, zero salaries
              </div>
              <div className="whitespace-pre">
                <span className="text-[#8fe9ff]">withdraw</span>(
                <span className="text-[#b9baff]">X-Idempotency-Key</span>:{" "}
                <span className="text-[#d8f59a]">&quot;batch-id&quot;</span>,{" "}
                <span className="text-[#ffd166]">36_435_000_000n</span>)
              </div>
              <div className="my-3.5 h-px bg-white/[0.08]" />
              <div className="whitespace-pre text-dim">// committed on-chain after MPC EXECUTED</div>
              <div className="whitespace-pre">
                <span className="text-[#8fe9ff]">commit_batch</span>(
              </div>
              <div className="whitespace-pre">
                {"  "}
                <span className="text-[#b9baff]">merkleRoot</span>:{" "}
                <span className="text-[#d8f59a]">&quot;1ab67f11…a719&quot;</span>,
              </div>
              <div className="whitespace-pre">
                {"  "}
                <span className="text-[#b9baff]">totalAmount</span>:{" "}
                <span className="text-[#ffd166]">36_435_000_000n</span>
              </div>
              <div className="whitespace-pre">)</div>
              <div className="my-3.5 h-px bg-white/[0.08]" />
              <div className="whitespace-pre">
                <span className="text-dim">// salaries &amp; identities leaked: </span>
                <span className="text-[#d8f59a]">0 bytes</span>
              </div>
            </div>
          </div>
          <ContractTrustStrip />
        </div>
      </section>

      <section className="border-t border-white/[0.08] py-12" aria-labelledby="custody-guarantee-heading">
        <div className="grid gap-6 rounded-[18px] border border-emerald-glow/20 bg-[linear-gradient(135deg,rgba(57,230,162,0.07),rgba(255,255,255,0.015)_55%)] p-5 sm:p-7 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div>
            <p className="m-0 flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-emerald-200">
              <Sparkles size={13} aria-hidden="true" /> Plain-English guarantee
            </p>
            <h2 id="custody-guarantee-heading" className="mt-2 text-[clamp(26px,3vw,36px)] font-semibold leading-[1.06] tracking-[-0.045em]">
              Custody &amp; Zero-Leak Guarantee
            </h2>
            <p className="m-0 mt-3 text-[13.5px] leading-relaxed text-muted">
              Your company&apos;s money sits in an institutional Fystack MPC treasury. Each approved
              payroll batch is ring-fenced in Trustless Work escrow. Contractors claim with a fresh
              Passkey wallet and a zero-knowledge proof — so the public blockchain never learns who
              was paid or how much.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link href="/login" className={btnPrimaryClass}>
                Enter Demo Workspace <ArrowRight size={14} aria-hidden="true" />
              </Link>
              <Link href="/dashboard/invoices" className={btnSecondaryClass}>
                <Wallet size={14} aria-hidden="true" /> Explore Invoice Studio
              </Link>
            </div>
          </div>
          <ul className="m-0 grid list-none gap-2.5 p-0">
            {zeroLeakGuarantees.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 rounded-[12px] border border-white/[0.08] bg-[#07080a]/45 px-3.5 py-3 text-[12.5px] leading-relaxed text-[#d7dae2]"
              >
                <ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-glow" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t border-white/[0.08] py-12" aria-labelledby="capabilities-heading">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={eyebrowClass}>Built for confidential payouts</p>
            <h2 className={sectionTitleClass} id="capabilities-heading">
              Everything in one private batch.
            </h2>
          </div>
          <p className={sectionSubClass}>
            From multi-currency spreadsheets and branded invoices to an on-chain compliance proof —
            without exposing a single salary.
          </p>
        </div>
        <div className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                className="flex min-h-[170px] flex-col gap-3 rounded-[14px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.022),transparent_45%),#0e1014] p-5 transition-all hover:-translate-y-0.5 hover:border-white/15"
              >
                <div className="flex items-center justify-between">
                  <span
                    aria-hidden="true"
                    className="grid h-8 w-8 place-items-center rounded-[9px] border border-white/15 bg-white/[0.04] text-acid"
                  >
                    <Icon size={15} />
                  </span>
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.06em] text-dim">
                    {feature.tag}
                  </span>
                </div>
                <h3 className="m-0 text-[15.5px] font-semibold tracking-[-0.02em]">{feature.title}</h3>
                <p className="m-0 text-[12.5px] leading-[1.55] text-muted">{feature.description}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-t border-white/[0.08] py-12" id="architecture" aria-labelledby="architecture-heading">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={eyebrowClass}>Separation of concerns</p>
            <h2 className={sectionTitleClass} id="architecture-heading">
              Six layers. Zero overlapping custody.
            </h2>
          </div>
          <p className={sectionSubClass}>
            Built for both <strong className="text-ink">Build Your Bridge</strong> (ZK on Soroban,
            Reflector, Trustless Work, Passkey Kit + OpenZeppelin Relayer) and{" "}
            <strong className="text-ink">Stellar Payments with Fystack &amp; Gaian</strong> (Fystack
            Sandbox MPC Treasury on Stellar Testnet).
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {layers.map((layer) => (
            <article key={layer.order} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] tracking-[0.08em] text-acid">{layer.order}</span>
                <span className="font-mono text-[9.5px] uppercase tracking-[0.06em] text-dim">Layer</span>
              </div>
              <h3 className="mb-1.5 mt-2 text-[13.5px] font-semibold tracking-[-0.02em]">{layer.name}</h3>
              <p className="m-0 text-xs leading-[1.55] text-muted">{layer.role}</p>
              <p className="mb-0 mt-2 text-[11px] leading-[1.5] text-dim">{layer.never}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-t border-white/[0.08] py-12" id="protocol" aria-labelledby="protocol-heading">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={eyebrowClass}>Protocol flow</p>
            <h2 className={sectionTitleClass} id="protocol-heading">
              Four steps from invoice to private payout.
            </h2>
          </div>
          <p className={sectionSubClass}>
            Each boundary is swappable for deterministic testing; live adapters target Stellar Testnet
            and Fystack Sandbox only.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step) => (
            <div key={step.index} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
              <span className="font-mono text-[10px] tracking-[0.08em] text-acid">{step.index}</span>
              <h3 className="mb-1.5 mt-2 text-[13.5px] font-semibold tracking-[-0.02em]">{step.title}</h3>
              <p className="m-0 text-xs leading-[1.55] text-muted">{step.description}</p>
              <div className="mt-2.5 truncate rounded-[7px] border border-white/[0.08] bg-canvas px-2 py-[7px] font-mono text-[10px] text-muted">
                {step.code}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-white/[0.08] py-12" aria-labelledby="cta-heading">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={eyebrowClass}>Live on Stellar Testnet</p>
            <h2 className={sectionTitleClass} id="cta-heading">
              Ready to lock a confidential batch?
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/employer" className={btnPrimaryClass}>
              Open Payroll Run
            </Link>
            <Link href="/dashboard/privacy" className={btnSecondaryClass}>
              Inspect Privacy Explorer
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
