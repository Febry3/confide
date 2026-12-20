import Link from "next/link";
import {
  ArrowRight,
  Check,
  CircleAlert,
  Landmark,
  LockKeyhole,
  ScanFace,
  ShieldCheck,
  Waypoints,
} from "lucide-react";
import ChapterStage from "./ChapterStage";
import ProductFrame from "./ProductFrame";

interface AuditRow {
  readonly initial: string;
  readonly name: string;
  readonly detail: string;
  readonly usdc: string;
  readonly tone: string;
  readonly status: "verified" | "blocked";
}

const auditRows: ReadonlyArray<AuditRow> = [
  {
    initial: "A",
    name: "Ana Rojas",
    detail: "CLP 1,200,000 · KYC verified",
    usdc: "1,260.00 USDC",
    tone: "bg-ds-blue-soft text-ds-blue",
    status: "verified",
  },
  {
    initial: "E",
    name: "Emre Yılmaz",
    detail: "TRY 42,000 · KYC verified",
    usdc: "1,008.00 USDC",
    tone: "bg-ds-teal-soft text-ds-teal-ink",
    status: "verified",
  },
  {
    initial: "S",
    name: "Siti Pratama",
    detail: "IDR 18,500,000 · missing KYC",
    usdc: "1,167.00 USDC",
    tone: "bg-ds-violet-soft text-ds-violet",
    status: "blocked",
  },
];

const publicInputs: ReadonlyArray<{ readonly label: string; readonly value: string }> = [
  { label: "merkleRoot", value: "1ab67f11…a719" },
  { label: "nullifierHash", value: "9c2e…04f1" },
  { label: "amountUsdc", value: "1,260.0000000" },
  { label: "recipient", value: "C…7K2Q" },
];

const chapterCopy = [
  {
    id: "chapter-audit",
    index: "01",
    label: "Intake & audit",
    labelClass: "text-ds-blue",
    highlightClass: "bg-ds-blue-soft",
    title: "Messy invoices in. Clean batch out.",
    description:
      "Upload a multi-currency payroll CSV or vendor invoice. The AI auditor extracts structured rows, then deterministic checks independently catch duplicates, math mismatches and missing KYC before anything can be approved.",
    bullets: [
      "Structured extraction with strict schemas, reviewed in one table",
      "Deterministic validation blocks unresolved errors at the approval gate",
      "Reflector Oracle prices every currency into exact USDC stroops",
    ],
    linkLabel: "Try the Invoice Studio",
    href: "/dashboard/invoices",
    tint: "bg-ds-blue-soft/55",
  },
  {
    id: "chapter-fund",
    index: "02",
    label: "Fund & lock",
    labelClass: "text-ds-teal-ink",
    highlightClass: "bg-ds-teal-soft",
    title: "One lump sum leaves treasury. Nothing else.",
    description:
      "The treasury covers the exact batch total from a Fystack MPC wallet in one idempotent aggregate transfer. Trustless Work ring-fences each batch, and only then is the Merkle root committed to Soroban.",
    bullets: [
      "Solvency asserted before lock: the sum of leaves equals the batch total",
      "Per-batch non-custodial escrow, separate from operating funds",
      "Merkle root committed only after the aggregate transfer executes",
    ],
    linkLabel: "Preview a payroll run",
    href: "/employer",
    tint: "bg-ds-teal-soft/60",
  },
  {
    id: "claim",
    index: "03",
    label: "Private claim",
    labelClass: "text-ds-violet",
    highlightClass: "bg-ds-violet-soft",
    title: "No seed phrase. No leaked salary. Just Face ID.",
    description:
      "Contractors open a private link, create a fresh Stellar smart wallet with device biometrics and prove their claim in the browser. The Soroban verifier checks KYC membership, amount and nullifier without revealing who was paid.",
    bullets: [
      "Seedless Passkey Smart Wallet, no extensions or seed phrases",
      "256-byte Groth16 proof generated locally in the browser",
      "Gasless claim submission sponsored by OpenZeppelin Relayer",
    ],
    linkLabel: "Inspect the privacy explorer",
    href: "/dashboard/privacy",
    tint: "bg-ds-violet-soft/60",
  },
] as const;

function AuditFrame() {
  return (
    <ProductFrame title="Payroll intake · Q4 batch" badge="Reflector FX live" badgeTone="teal">
      <div className="flex items-center gap-2 rounded-xl bg-ds-amber-soft px-3.5 py-2.5 text-[12px] font-medium text-ds-amber">
        <CircleAlert size={14} aria-hidden="true" />
        1 issue blocks approval until resolved
      </div>

      <div className="mt-3 overflow-hidden rounded-xl border border-ds-line">
        {auditRows.map((row) => (
          <div
            key={row.name}
            className="flex items-center gap-3 border-b border-ds-line px-3.5 py-3 last:border-b-0"
          >
            <span
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[12px] font-semibold ${row.tone}`}
            >
              {row.initial}
            </span>
            <div className="min-w-0 flex-1">
              <p className="m-0 truncate text-[12.5px] font-medium text-ds-ink">{row.name}</p>
              <p className="m-0 mt-0.5 truncate text-[11px] text-ds-muted">{row.detail}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="m-0 text-[12px] font-medium tabular-nums text-ds-ink">{row.usdc}</p>
              {row.status === "verified" ? (
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-ds-green-soft px-2 py-0.5 text-[10.5px] font-medium text-ds-green">
                  <Check size={10} strokeWidth={2.4} aria-hidden="true" />
                  Ready
                </span>
              ) : (
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-ds-red-soft px-2 py-0.5 text-[10.5px] font-medium text-ds-red">
                  Missing KYC
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-ds-surface-soft px-3.5 py-3 text-[11.5px]">
        <span className="inline-flex items-center gap-1.5 text-ds-muted">
          <Waypoints size={13} className="text-ds-teal" aria-hidden="true" />
          CLP, TRY, IDR priced with oracle timestamps
        </span>
        <span className="font-medium tabular-nums text-ds-ink">Total 3,435.00 USDC</span>
      </div>
    </ProductFrame>
  );
}

function FundFrame() {
  return (
    <ProductFrame title="Lock batch · 3,435.00 USDC" badge="Solvent · 100%" badgeTone="green">
      <div className="rounded-xl border border-ds-line bg-ds-surface-soft p-4">
        <div className="flex items-center justify-between gap-3 text-[12px]">
          <span className="text-ds-muted">Sum of approved leaves</span>
          <span className="font-medium tabular-nums text-ds-ink">3,435.00 USDC</span>
        </div>
        <div className="mt-2 flex items-center justify-between gap-3 text-[12px]">
          <span className="text-ds-muted">Fystack MPC treasury</span>
          <span className="font-medium tabular-nums text-ds-ink">12,000.00 USDC</span>
        </div>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-ds-surface-muted">
          <div className="h-full w-[29%] rounded-full bg-ds-teal" />
        </div>
        <p className="m-0 mt-2 flex items-center gap-1.5 text-[11px] font-medium text-ds-green">
          <Check size={12} strokeWidth={2.4} aria-hidden="true" />
          MPC balance covers 100% of the batch total
        </p>
      </div>

      <div className="mt-3 space-y-2.5">
        <div className="flex items-center gap-3 rounded-xl border border-ds-line px-3.5 py-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ds-blue-soft text-ds-blue">
            <Landmark size={15} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="m-0 text-[12.5px] font-medium text-ds-ink">Fystack MPC treasury</p>
            <p className="m-0 mt-0.5 text-[11px] text-ds-muted">One aggregate USDC transfer</p>
          </div>
          <span className="shrink-0 rounded-full bg-ds-green-soft px-2.5 py-1 text-[10.5px] font-medium text-ds-green">
            Sent
          </span>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-ds-line px-3.5 py-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ds-teal-soft text-ds-teal-ink">
            <LockKeyhole size={15} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="m-0 text-[12.5px] font-medium text-ds-ink">Trustless Work escrow</p>
            <p className="m-0 mt-0.5 text-[11px] text-ds-muted">Ring-fenced for this batch</p>
          </div>
          <span className="shrink-0 rounded-full bg-ds-teal-soft px-2.5 py-1 text-[10.5px] font-medium text-ds-teal-ink">
            Funded
          </span>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-ds-line px-3.5 py-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ds-violet-soft text-ds-violet">
            <ShieldCheck size={15} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="m-0 text-[12.5px] font-medium text-ds-ink">Soroban verifier</p>
            <p className="m-0 mt-0.5 text-[11px] tabular-nums text-ds-muted">
              merkle_root 1ab67f11…a719
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-ds-violet-soft px-2.5 py-1 text-[10.5px] font-medium text-ds-violet">
            Committed
          </span>
        </div>
      </div>
    </ProductFrame>
  );
}

function ClaimFrame() {
  return (
    <ProductFrame title="Private claim · Ana R." badge="No seed phrase" badgeTone="blue">
      <div className="flex items-center gap-3 rounded-xl border border-ds-line px-3.5 py-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-ds-blue-soft text-ds-blue">
          <ScanFace size={17} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-[12.5px] font-medium text-ds-ink">Passkey verified</p>
          <p className="m-0 mt-0.5 truncate text-[11px] text-ds-muted">
            Fresh smart wallet C…7K2Q · Face ID
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ds-green-soft px-2.5 py-1 text-[10.5px] font-medium text-ds-green">
          <Check size={10} strokeWidth={2.4} aria-hidden="true" />
          Active
        </span>
      </div>

      <div className="mt-3 rounded-xl border border-ds-violet/20 bg-ds-violet-soft/60 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-medium text-ds-ink">Groth16 proof · 256 bytes</span>
          <span className="rounded-full bg-white px-2.5 py-0.5 text-[10.5px] font-medium text-ds-violet">
            BN254
          </span>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5">
          {publicInputs.map((input) => (
            <div key={input.label} className="min-w-0">
              <dt className="text-[10.5px] text-ds-muted">{input.label}</dt>
              <dd className="m-0 mt-0.5 truncate text-[11.5px] font-medium tabular-nums text-ds-ink">
                {input.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-ds-ink px-4 py-3 text-white">
        <span className="text-[12.5px] font-semibold">Generate ZK Proof &amp; Claim</span>
        <ShieldCheck size={16} className="text-ds-teal-soft" aria-hidden="true" />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-ds-green-soft px-3.5 py-2.5 text-[11.5px] font-medium text-ds-green">
        <span className="inline-flex items-center gap-1.5">
          <Check size={13} strokeWidth={2.4} aria-hidden="true" />
          Released from Trustless Work escrow
        </span>
        <span className="tabular-nums">tx 9f2c…7a1e</span>
      </div>
    </ProductFrame>
  );
}

export default function ProofChapters() {
  return (
    <section id="product" aria-label="Product walkthrough">
      {chapterCopy.map((chapter, index) => {
        const isReversed = index % 2 === 1;
        const visual =
          index === 0 ? <AuditFrame /> : index === 1 ? <FundFrame /> : <ClaimFrame />;

        return (
          <div key={chapter.id} id={chapter.id} className={`${chapter.tint} scroll-mt-20`}>
            <div className="mx-auto grid max-w-[1320px] items-center gap-12 px-6 py-20 sm:px-10 lg:grid-cols-2 lg:gap-16 lg:py-28 xl:px-14">
              <div className={isReversed ? "lg:order-2" : ""}>
                <p
                  className={`m-0 text-[12px] font-semibold tracking-[0.01em] ${chapter.labelClass}`}
                >
                  {chapter.index} · {chapter.label}
                </p>
                <h2 className="m-0 mt-3 max-w-[520px] text-[clamp(30px,3.8vw,48px)] font-[600] leading-[1.04] tracking-[-0.045em] text-ds-ink">
                  {chapter.title}
                </h2>
                <p className="m-0 mt-5 max-w-[500px] text-[16px] leading-[1.6] text-ds-muted">
                  {chapter.description}
                </p>

                <ul className="m-0 mt-6 grid list-none gap-2.5 p-0">
                  {chapter.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2.5 text-[13.5px] leading-relaxed text-ds-ink-soft">
                      <span
                        className={`mt-0.5 grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full ${chapter.highlightClass} text-ds-ink`}
                      >
                        <Check size={11} strokeWidth={2.6} aria-hidden="true" />
                      </span>
                      {bullet}
                    </li>
                  ))}
                </ul>

                <Link
                  href={chapter.href}
                  className="mt-7 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-ds-blue transition-colors hover:text-ds-blue-hover"
                >
                  {chapter.linkLabel}
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>

              <ChapterStage className={isReversed ? "lg:order-1" : ""}>
                {index === 0 ? (
                  <>
                    <div className="chapter-parallax chapter-float-a absolute -top-4 right-6 z-20 hidden items-center gap-1.5 rounded-full border border-ds-line bg-white px-3 py-2 text-[11px] font-medium text-ds-ink shadow-ds-raised sm:flex">
                      <CircleAlert size={13} className="text-ds-amber" aria-hidden="true" />
                      Duplicate invoice caught
                    </div>
                    <div className="chapter-parallax chapter-float-b absolute -bottom-4 -left-3 z-20 hidden items-center gap-1.5 rounded-full border border-ds-line bg-white px-3 py-2 text-[11px] font-medium text-ds-ink shadow-ds-raised sm:flex">
                      <Waypoints size={13} className="text-ds-teal" aria-hidden="true" />
                      Reflector FX · oracle timestamp
                    </div>
                  </>
                ) : null}
                {index === 1 ? (
                  <>
                    <div className="chapter-parallax chapter-float-b absolute -top-4 left-6 z-20 hidden items-center gap-1.5 rounded-full border border-ds-line bg-white px-3 py-2 text-[11px] font-medium text-ds-ink shadow-ds-raised sm:flex">
                      <Landmark size={13} className="text-ds-blue" aria-hidden="true" />
                      Aggregate transfer only
                    </div>
                    <div className="chapter-parallax chapter-float-a absolute -bottom-4 -right-2 z-20 hidden items-center gap-1.5 rounded-full border border-ds-line bg-white px-3 py-2 text-[11px] font-medium text-ds-ink shadow-ds-raised sm:flex">
                      <ShieldCheck size={13} className="text-ds-violet" aria-hidden="true" />
                      Root committed after funding
                    </div>
                  </>
                ) : null}
                {index === 2 ? (
                  <>
                    <div className="chapter-parallax chapter-float-a absolute -top-4 right-6 z-20 hidden items-center gap-1.5 rounded-full border border-ds-line bg-white px-3 py-2 text-[11px] font-medium text-ds-ink shadow-ds-raised sm:flex">
                      <ShieldCheck size={13} className="text-ds-violet" aria-hidden="true" />
                      Nullifier spent once
                    </div>
                    <div className="chapter-parallax chapter-float-b absolute -bottom-4 -left-3 z-20 hidden items-center gap-1.5 rounded-full border border-ds-line bg-white px-3 py-2 text-[11px] font-medium text-ds-ink shadow-ds-raised sm:flex">
                      <ScanFace size={13} className="text-ds-blue" aria-hidden="true" />
                      Gas sponsored · $0 fees
                    </div>
                  </>
                ) : null}
                {visual}
              </ChapterStage>
            </div>
          </div>
        );
      })}
    </section>
  );
}
