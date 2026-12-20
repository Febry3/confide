"use client";

import { Check, Link2, ShieldCheck } from "lucide-react";
import { useSceneProgress } from "./useSceneProgress";

const privateRows: ReadonlyArray<{
  readonly initial: string;
  readonly name: string;
  readonly detail: string;
  readonly tone: string;
}> = [
  {
    initial: "A",
    name: "Ana Rojas",
    detail: "CLP 1,200,000 · claim link active",
    tone: "bg-ds-blue-soft text-ds-blue",
  },
  {
    initial: "E",
    name: "Emre Yılmaz",
    detail: "TRY 42,000 · KYC verified",
    tone: "bg-ds-teal-soft text-ds-teal-ink",
  },
  {
    initial: "S",
    name: "Siti Pratama",
    detail: "IDR 18,500,000 · KYC verified",
    tone: "bg-ds-violet-soft text-ds-violet",
  },
];

const publicRows: ReadonlyArray<{ readonly label: string; readonly value: string }> = [
  { label: "call", value: "commit_batch(root)" },
  { label: "merkle_root", value: "1ab67f11…a719" },
  { label: "aggregate_total", value: "34,350,000,000 stroops" },
  { label: "nullifier", value: "9c2e…04f1 · unspent → spent" },
];

export default function LedgerScene() {
  const ref = useSceneProgress<HTMLElement>({ mode: "sticky", pointer: true });

  return (
    <section
      ref={ref}
      id="ledger"
      aria-labelledby="ledger-heading"
      className="relative bg-ds-surface-muted/60 lg:h-[230vh]"
    >
      <div className="lg:sticky lg:top-[68px] lg:flex lg:h-[calc(100vh-68px)] lg:items-center">
        <div className="mx-auto grid w-full max-w-[1320px] items-center gap-12 px-6 py-20 sm:px-10 lg:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)] lg:gap-12 lg:py-8 xl:px-14">
          <div className="max-w-[480px]">
            <span className="inline-flex items-center gap-2 rounded-full border border-ds-line bg-white px-3 py-1.5 text-[12px] font-medium text-ds-muted shadow-ds-card">
              <ShieldCheck size={13} className="text-ds-blue" aria-hidden="true" />
              Privacy by construction
            </span>
            <h2
              id="ledger-heading"
              className="m-0 mt-5 text-[clamp(34px,4.4vw,56px)] font-[600] leading-[1.02] tracking-[-0.05em] text-ds-ink"
            >
              The public chain sees a root.
              <br />
              <span className="relative isolate inline-block">
                <span
                  aria-hidden="true"
                  className="absolute inset-x-[-0.04em] bottom-[0.06em] -z-10 h-[0.28em] rounded-[5px] bg-[#C9EDF3]"
                />
                Nothing else.
              </span>
            </h2>
            <p className="m-0 mt-5 text-[16px] leading-[1.6] text-ds-muted">
              Every approved payout becomes a private Merkle leaf. Only the batch root is committed to
              Soroban, and each claim proves KYC compliance, the exact amount and a one-time nullifier in
              zero knowledge.
            </p>

            <div className="mt-7 grid grid-cols-2 gap-4 border-t border-ds-line pt-5">
              <div>
                <p className="m-0 text-[clamp(30px,3vw,40px)] font-[600] leading-none tracking-[-0.05em] tabular-nums text-ds-ink">
                  0
                </p>
                <p className="m-0 mt-1.5 text-[12.5px] leading-snug text-ds-muted">
                  salary amounts or identities published
                </p>
              </div>
              <div>
                <p className="m-0 text-[clamp(30px,3vw,40px)] font-[600] leading-none tracking-[-0.05em] tabular-nums text-ds-ink">
                  256<span className="ml-0.5 text-[14px] font-medium text-ds-muted">bytes</span>
                </p>
                <p className="m-0 mt-1.5 text-[12.5px] leading-snug text-ds-muted">
                  Groth16 proof verified on Soroban
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-2 text-[12.5px]">
              <p className="m-0 flex items-start gap-2 text-ds-ink-soft">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ds-teal" aria-hidden="true" />
                <span>
                  <span className="font-medium text-ds-ink">Public:</span> aggregate total, Merkle root,
                  spent nullifiers, proof verified
                </span>
              </p>
              <p className="m-0 flex items-start gap-2 text-ds-ink-soft">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ds-violet" aria-hidden="true" />
                <span>
                  <span className="font-medium text-ds-ink">Private:</span> names, salaries, currencies,
                  leaves and claim links
                </span>
              </p>
            </div>
          </div>

          <div className="relative mx-auto h-[600px] w-full max-w-[600px] lg:h-[560px]">
            {/* Private plane behind */}
            <div className="ledger-back absolute left-0 top-4 z-10 w-[92%] sm:w-[88%]">
              <div className="ledger-private-dim overflow-hidden rounded-[22px] border border-ds-line bg-white shadow-ds-card">
                <div className="flex items-center justify-between border-b border-ds-line px-5 py-3.5">
                  <div>
                    <p className="m-0 text-[11px] font-medium text-ds-muted">Employer workspace</p>
                    <p className="m-0 mt-0.5 text-[13.5px] font-[600] tracking-[-0.02em] text-ds-ink">
                      Private layer · never on-chain
                    </p>
                  </div>
                  <span className="rounded-full bg-ds-violet-soft px-2.5 py-1 text-[11px] font-medium text-ds-violet">
                    Off-chain
                  </span>
                </div>
                <div className="divide-y divide-ds-line">
                  {privateRows.map((row) => (
                    <div key={row.name} className="flex items-center gap-3 px-5 py-3.5">
                      <span
                        className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[12px] font-semibold ${row.tone}`}
                      >
                        {row.initial}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="m-0 truncate text-[13px] font-medium text-ds-ink">{row.name}</p>
                        <p className="m-0 mt-0.5 truncate text-[11.5px] tabular-nums text-ds-muted">
                          {row.detail}
                        </p>
                      </div>
                      <Link2 size={14} className="shrink-0 text-ds-faint" aria-hidden="true" />
                    </div>
                  ))}
                </div>
                <div className="border-t border-ds-line bg-ds-surface-soft px-5 py-3 text-[11px] text-ds-muted">
                  Claim links and secrets stay off-chain, shared privately with each contractor.
                </div>
              </div>

              {/* Frosted shield that covers the private plane as scroll progresses */}
              <div className="ledger-shield pointer-events-none absolute inset-0 hidden flex-col items-center justify-center rounded-[22px] border border-ds-line bg-white/85 px-6 text-center shadow-ds-card backdrop-blur-md lg:flex">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-ds-blue-soft text-ds-blue">
                  <ShieldCheck size={22} aria-hidden="true" />
                </span>
                <p className="m-0 mt-3 text-[15px] font-[600] tracking-[-0.02em] text-ds-ink">
                  Shielded from public view
                </p>
                <p className="m-0 mt-1.5 max-w-[300px] text-[12.5px] leading-relaxed text-ds-muted">
                  Only the batch Merkle root and spent nullifier hashes leave this layer.
                </p>
              </div>
            </div>

            {/* Public plane in front */}
            <div className="ledger-front absolute bottom-2 right-0 z-20 w-[92%] sm:w-[86%] lg:w-[78%]">
              <div className="overflow-hidden rounded-[22px] border border-ds-line bg-white shadow-ds-overlay">
                <div className="flex items-center justify-between bg-ds-ink px-5 py-3.5 text-white">
                  <span className="text-[12.5px] font-medium">Stellar Testnet · public layer</span>
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-white/80">
                    <span className="h-1.5 w-1.5 rounded-full bg-ds-green" aria-hidden="true" />
                    live
                  </span>
                </div>
                <div className="space-y-2.5 px-5 py-4">
                  {publicRows.map((row) => (
                    <div key={row.label} className="flex items-center justify-between gap-3 text-[12px]">
                      <span className="text-ds-muted">{row.label}</span>
                      <span className="text-right font-medium tabular-nums text-ds-ink">{row.value}</span>
                    </div>
                  ))}
                  <div className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-ds-green-soft px-3 py-2.5 text-[11.5px] font-medium text-ds-green">
                    <span className="inline-flex items-center gap-1.5">
                      <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                      Proof verified · nullifier recorded
                    </span>
                    <span className="shrink-0 tabular-nums">0 bytes leaked</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
