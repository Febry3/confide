import Link from "next/link";

const features = [
  {
    icon: "AI",
    tag: "Intake",
    title: "Read-only AI auditor",
    description:
      "Upload multi-currency payroll CSVs or vendor invoice PDFs and images. Strict schema extraction is followed by deterministic math, duplicate, KYC and policy-cap checks.",
  },
  {
    icon: "FX",
    tag: "Oracle",
    title: "Reflector FX & solvency",
    description:
      "Convert CLP, TRY, IDR and USD obligations into exact integer stroops with oracle timestamps and a hard 100% reserve invariant before any escrow lock.",
  },
  {
    icon: "ZK",
    tag: "Circom · BN254",
    title: "Compliance proofs",
    description:
      "Each payout leaf commits a secret, exact USDC amount, KYC flag and batch ID inside a Poseidon Merkle tree. Only the root reaches Soroban.",
  },
  {
    icon: "ES",
    tag: "Trustless Work",
    title: "Non-custodial escrow",
    description:
      "Deploy and fund a per-batch USDC escrow for the exact solvency total, then trigger release only when a valid ZK claim is verified on-chain.",
  },
  {
    icon: "PK",
    tag: "Passkey Kit",
    title: "Seedless contractor claims",
    description:
      "Contractors open a private claim link and use Face ID, Touch ID or Windows Hello to provision a fresh Stellar smart wallet — no seed phrases or extensions.",
  },
  {
    icon: "SDK",
    tag: "Reusable",
    title: "ZK Compliance SDK",
    description:
      "Merkle builder, claim credentials, browser Groth16 prover, Soroban BN254 serializers and typed verifier bindings packaged for Stellar builders.",
  },
];

const steps = [
  {
    index: "01",
    title: "AI audit",
    description: "Structured extraction + deterministic validator gates approval on unresolved errors.",
    code: "DUPLICATE_INVOICE / MATH_MISMATCH",
  },
  {
    index: "02",
    title: "FX + solvency",
    description: "Reflector prices each payout into stroops and enforces an exact batch reserve match.",
    code: "sum(leaf) === totalFunding",
  },
  {
    index: "03",
    title: "Lock escrow",
    description: "Trustless Work funds the batch; only Merkle root + escrow linkage are committed on Soroban.",
    code: "commit_batch(root, escrow, total)",
  },
  {
    index: "04",
    title: "Private claim",
    description: "Browser Groth16 proof binds recipient smart wallet and exact amount; nullifier prevents replay.",
    code: "verify_claim(proof, publicInputs)",
  },
];

const flowRows = [
  { color: "bg-acid", label: "AI audit — deterministic schema & anomalies", meta: "2.1s" },
  { color: "bg-indigo-glow", label: "Reflector FX — CLP · TRY · IDR → USDC", meta: "fresh" },
  { color: "bg-amber-glow", label: "Poseidon Merkle tree — depth 20", meta: "3 leaves" },
  { color: "bg-emerald-glow", label: "Soroban verifier — BN254 pairing check", meta: "on-chain" },
];

const eyebrowClass =
  "m-0 font-mono text-[10.5px] uppercase tracking-[0.12em] text-acid";
const sectionTitleClass =
  "mt-2 text-[clamp(26px,3vw,38px)] font-semibold leading-[1.05] tracking-[-0.045em]";
const sectionSubClass = "m-0 max-w-[420px] text-sm leading-relaxed text-muted";
const btnPrimaryClass =
  "inline-flex items-center justify-center gap-2 rounded-[9px] bg-ink px-3.5 py-2.5 text-[13px] font-semibold tracking-[-0.01em] text-canvas transition-transform hover:-translate-y-px";
const btnSecondaryClass =
  "inline-flex items-center justify-center gap-2 rounded-[9px] border border-white/15 bg-white/[0.055] px-3.5 py-2.5 text-[13px] font-semibold tracking-[-0.01em] text-ink transition-all hover:-translate-y-px hover:bg-white/[0.09]";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-[1280px] px-4 pb-10 pt-16 sm:px-7">
      <section className="grid items-center gap-12 py-11 pb-[72px] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div className="flex flex-col items-start gap-[22px]">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-emerald-glow shadow-[0_0_0_3px_rgba(57,230,162,0.16)]"
            />
            <span>Stellar Testnet</span>
            <span>·</span>
            <strong className="font-medium text-acid">4/4 bonus tools</strong>
          </div>
          <h1 className="m-0 text-[clamp(42px,5.8vw,74px)] font-[620] leading-[0.98] tracking-[-0.055em]">
            Payroll that stays
            <br />
            <em className="not-italic text-muted">private.</em> Proof that doesn&apos;t.
          </h1>
          <p className="m-0 max-w-[560px] text-base leading-[1.6] text-muted sm:text-[16.5px]">
            Confidential B2B payroll and vendor escrow in USDC. Salaries and recipient identities never
            touch the public ledger, while every claim proves KYC compliance with a Groth16 proof verified
            on Soroban.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/employer" className={btnPrimaryClass}>
              Open Employer Dashboard
              <span aria-hidden="true">→</span>
            </Link>
            <a href="#protocol" className={btnSecondaryClass}>
              See the protocol
            </a>
          </div>
          <div className="mt-2 flex w-full flex-wrap gap-x-6 gap-y-4 border-t border-white/[0.08] pt-5">
            <div>
              <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">
                Proof system
              </div>
              <div className="mt-0.5 text-[15px] font-semibold tracking-[-0.02em]">Groth16 · BN254</div>
            </div>
            <div>
              <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">
                On-chain state
              </div>
              <div className="mt-0.5 text-[15px] font-semibold tracking-[-0.02em]">
                Root + nullifier only
              </div>
            </div>
            <div>
              <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Escrow</div>
              <div className="mt-0.5 text-[15px] font-semibold tracking-[-0.02em]">
                100% reserve match
              </div>
            </div>
          </div>
        </div>

        <div className="relative">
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
              <div className="whitespace-pre text-dim">// committed on-chain</div>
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
            <div className="grid gap-2 px-4 pb-4 pt-3.5">
              {flowRows.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center gap-2.5 rounded-[9px] border border-white/[0.08] bg-white/[0.025] px-2.5 py-2 text-xs"
                >
                  <span className={`h-[7px] w-[7px] shrink-0 rounded-full ${row.color}`} aria-hidden="true" />
                  <span className="text-ink">{row.label}</span>
                  <span className="ml-auto whitespace-nowrap font-mono text-[10px] text-dim">
                    {row.meta}
                  </span>
                </div>
              ))}
            </div>
          </div>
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
            From messy multi-currency spreadsheets to an on-chain compliance proof — without exposing a
            single salary.
          </p>
        </div>
        <div className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <article
              key={feature.title}
              className="flex min-h-[170px] flex-col gap-3 rounded-[14px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.022),transparent_45%),#0e1014] p-5 transition-all hover:-translate-y-0.5 hover:border-white/15"
            >
              <div className="flex items-center justify-between">
                <span
                  aria-hidden="true"
                  className="grid h-8 w-8 place-items-center rounded-[9px] border border-white/15 bg-white/[0.04] font-mono text-xs text-acid"
                >
                  {feature.icon}
                </span>
                <span className="font-mono text-[9.5px] uppercase tracking-[0.06em] text-dim">
                  {feature.tag}
                </span>
              </div>
              <h3 className="m-0 text-[15.5px] font-semibold tracking-[-0.02em]">{feature.title}</h3>
              <p className="m-0 text-[12.5px] leading-[1.55] text-muted">{feature.description}</p>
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
            Each boundary is swappable for deterministic testing; production adapters target Stellar
            Testnet services.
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
        <div className="mb-0 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={eyebrowClass}>Live on Stellar Testnet</p>
            <h2 className={sectionTitleClass} id="cta-heading">
              Ready to lock a confidential batch?
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/employer" className={btnPrimaryClass}>
              Launch Employer Dashboard
            </Link>
            <Link href="/employer" className={btnSecondaryClass}>
              Load sample Q4 payroll
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
