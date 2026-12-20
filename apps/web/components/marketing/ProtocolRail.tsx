"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, FileSearch, LineChart, LockKeyhole, ShieldCheck } from "lucide-react";

type StepKind = "audit" | "price" | "fund" | "claim";

interface ProtocolStep {
  readonly index: string;
  readonly kind: StepKind;
  readonly title: string;
  readonly description: string;
}

const steps: ReadonlyArray<ProtocolStep> = [
  {
    index: "01",
    kind: "audit",
    title: "Audit & approve",
    description:
      "Upload a CSV or invoice. Structured extraction and deterministic checks flag duplicates, math mismatches and missing KYC before the approval gate opens.",
  },
  {
    index: "02",
    kind: "price",
    title: "Price & prove solvency",
    description:
      "Reflector Oracle converts each local obligation into exact USDC stroops. The batch must equal 100% of approved leaves and be fully covered by the MPC treasury.",
  },
  {
    index: "03",
    kind: "fund",
    title: "Fund escrow & commit root",
    description:
      "Fystack sends one idempotent aggregate USDC transfer to Trustless Work escrow. Only after it executes is the batch Merkle root committed to the Soroban verifier.",
  },
  {
    index: "04",
    kind: "claim",
    title: "Claim in private",
    description:
      "A contractor signs in with their Passkey wallet, generates a Groth16 proof in the browser, and the verifier records the nullifier and releases their exact USDC.",
  },
];

const stepIcons = {
  audit: FileSearch,
  price: LineChart,
  fund: LockKeyhole,
  claim: ShieldCheck,
} as const;

function StepDiagram({ kind }: { kind: StepKind }) {
  if (kind === "audit") {
    return (
      <div className="flex flex-wrap gap-2">
        <span className="rounded-full bg-ds-amber-soft px-2.5 py-1 text-[11px] font-medium text-ds-amber">
          duplicate invoice flagged
        </span>
        <span className="rounded-full bg-ds-green-soft px-2.5 py-1 text-[11px] font-medium text-ds-green">
          math check passed
        </span>
        <span className="rounded-full bg-ds-red-soft px-2.5 py-1 text-[11px] font-medium text-ds-red">
          missing KYC blocks
        </span>
      </div>
    );
  }

  if (kind === "price") {
    return (
      <div className="space-y-1.5 rounded-xl border border-ds-line bg-ds-surface-soft px-3.5 py-3 text-[11.5px]">
        <div className="flex items-center justify-between gap-3">
          <span className="text-ds-muted">Sum of leaves</span>
          <span className="font-medium tabular-nums text-ds-ink">3,435.00 USDC</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-ds-muted">Batch total</span>
          <span className="font-medium tabular-nums text-ds-ink">3,435.00 USDC</span>
        </div>
        <p className="m-0 flex items-center gap-1.5 pt-0.5 text-[11px] font-medium text-ds-green">
          <Check size={11} strokeWidth={2.4} aria-hidden="true" />
          Solvent · MPC treasury covers 100%
        </p>
      </div>
    );
  }

  if (kind === "fund") {
    return (
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-ds-line bg-ds-surface-soft px-3.5 py-3 text-[11px] font-medium text-ds-ink">
        <span className="rounded-lg bg-ds-blue-soft px-2.5 py-1 text-ds-blue">MPC treasury</span>
        <ArrowRight size={12} className="text-ds-faint" aria-hidden="true" />
        <span className="rounded-lg bg-ds-teal-soft px-2.5 py-1 text-ds-teal-ink">Escrow funded</span>
        <ArrowRight size={12} className="text-ds-faint" aria-hidden="true" />
        <span className="rounded-lg bg-ds-violet-soft px-2.5 py-1 text-ds-violet">Root committed</span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-ds-line bg-ds-surface-soft px-3.5 py-3 text-[11px] font-medium">
      <span className="rounded-lg bg-ds-blue-soft px-2.5 py-1 text-ds-blue">Passkey wallet</span>
      <ArrowRight size={12} className="text-ds-faint" aria-hidden="true" />
      <span className="rounded-lg bg-ds-violet-soft px-2.5 py-1 text-ds-violet">256-byte proof</span>
      <ArrowRight size={12} className="text-ds-faint" aria-hidden="true" />
      <span className="rounded-lg bg-ds-green-soft px-2.5 py-1 text-ds-green">USDC released</span>
    </div>
  );
}

export default function ProtocolRail() {
  const [active, setActive] = useState(0);
  const stepRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const rawIndex = entry.target.getAttribute("data-step-index");
          if (rawIndex === null) continue;
          const parsed = Number.parseInt(rawIndex, 10);
          if (!Number.isNaN(parsed)) setActive(parsed);
        }
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: 0 },
    );

    for (const node of stepRefs.current) {
      if (node) observer.observe(node);
    }

    return () => observer.disconnect();
  }, []);

  const progressPercent = ((active + 1) / steps.length) * 100;

  return (
    <section
      id="how-it-works"
      aria-labelledby="protocol-heading"
      className="scroll-mt-16 border-y border-ds-line bg-ds-canvas"
    >
      <div className="mx-auto grid max-w-[1320px] gap-12 px-6 py-20 sm:px-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16 lg:py-28 xl:px-14">
        <div className="self-start lg:sticky lg:top-28">
          <p className="m-0 text-[12px] font-semibold tracking-[0.01em] text-ds-blue">Protocol flow</p>
          <h2
            id="protocol-heading"
            className="m-0 mt-3 max-w-[440px] text-[clamp(30px,3.8vw,48px)] font-[600] leading-[1.04] tracking-[-0.045em] text-ds-ink"
          >
            Four steps from invoice to private payout.
          </h2>
          <p className="m-0 mt-5 max-w-[400px] text-[15px] leading-[1.6] text-ds-muted">
            Every boundary is swappable for deterministic tests. Live adapters target Stellar Testnet
            and Fystack Sandbox only.
          </p>
        </div>

        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute bottom-4 left-[19px] top-4 w-0.5 rounded-full bg-ds-line"
          />
          <div
            aria-hidden="true"
            className="absolute left-[19px] top-4 w-0.5 rounded-full bg-ds-blue transition-[height] duration-500 ease-out"
            style={{ height: `calc((100% - 32px) * ${progressPercent / 100})` }}
          />

          <ol className="m-0 list-none space-y-6 p-0">
            {steps.map((step, index) => {
              const Icon = stepIcons[step.kind];
              const isActive = index === active;
              const isComplete = index < active;
              return (
                <li key={step.index}>
                  <div
                    ref={(node) => {
                      stepRefs.current[index] = node;
                    }}
                    data-step-index={index}
                    aria-current={isActive ? "step" : undefined}
                    className="relative pl-14"
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 top-1 grid h-10 w-10 place-items-center rounded-full border text-[12px] font-semibold tabular-nums transition-colors duration-300 ${
                        isActive
                          ? "border-ds-ink bg-ds-ink text-white"
                          : isComplete
                            ? "border-ds-blue/30 bg-ds-blue-soft text-ds-blue"
                            : "border-ds-line bg-white text-ds-muted"
                      }`}
                    >
                      {isComplete ? <Check size={15} strokeWidth={2.4} /> : step.index}
                    </span>
                    <div
                      className={`rounded-2xl border bg-white p-5 transition-all duration-300 sm:p-6 ${
                        isActive
                          ? "border-ds-line-strong shadow-ds-raised"
                          : "border-ds-line shadow-ds-card"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-colors ${
                            isActive
                              ? "bg-ds-blue-soft text-ds-blue"
                              : "bg-ds-surface-muted text-ds-muted"
                          }`}
                        >
                          <Icon size={17} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <h3 className="m-0 text-[17px] font-[600] tracking-[-0.025em] text-ds-ink">
                            {step.title}
                          </h3>
                          <p className="m-0 mt-1.5 text-[13.5px] leading-[1.55] text-ds-muted">
                            {step.description}
                          </p>
                        </div>
                      </div>
                      <div className="mt-4">
                        <StepDiagram kind={step.kind} />
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
