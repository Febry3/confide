import { Check, ScanFace, ShieldCheck, Waypoints } from "lucide-react";

interface ContractorRow {
  readonly initial: string;
  readonly name: string;
  readonly currency: string;
  readonly amount: string;
  readonly tone: string;
  readonly redactClass: string;
}

const contractors: ReadonlyArray<ContractorRow> = [
  {
    initial: "A",
    name: "Ana Rojas",
    currency: "CLP",
    amount: "1,200,000",
    tone: "bg-ds-blue-soft text-ds-blue",
    redactClass: "dossier-redact-1",
  },
  {
    initial: "E",
    name: "Emre Yılmaz",
    currency: "TRY",
    amount: "42,000",
    tone: "bg-ds-teal-soft text-ds-teal-ink",
    redactClass: "dossier-redact-2",
  },
  {
    initial: "S",
    name: "Siti Pratama",
    currency: "IDR",
    amount: "18,500,000",
    tone: "bg-ds-violet-soft text-ds-violet",
    redactClass: "dossier-redact-3",
  },
];

const ledgerRows: ReadonlyArray<{ readonly label: string; readonly value: string }> = [
  { label: "commit_batch(root)", value: "tx 9f2c…7a1e" },
  { label: "merkle_root", value: "1ab67f11…a719" },
  { label: "nullifier", value: "9c2e…04f1" },
];

export default function PayrollDossierArt() {
  return (
    <div className="relative mx-auto w-full max-w-[560px]">
      <p className="sr-only">
        A private payroll sheet for three contractors is redacted as you scroll, folded into a Merkle tree,
        and replaced by a public ledger card that shows only a Merkle root, a nullifier and zero leaked
        salary bytes.
      </p>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-10 -z-10 rounded-[56px] bg-[radial-gradient(60%_60%_at_62%_32%,rgba(29,78,216,0.13),transparent_70%),radial-gradient(48%_48%_at_22%_76%,rgba(14,116,144,0.13),transparent_72%)]"
      />
      <div
        aria-hidden="true"
        className="landing-dot-grid parallax-layer depth-1 absolute inset-x-6 top-10 -z-10 h-[430px] rounded-[36px] border border-ds-line bg-white/55 opacity-70"
      />

      <div aria-hidden="true" className="relative mx-auto aspect-[5/5.5] w-full">
        {/* Ambient documents drifting behind the main sheet */}
        <div className="parallax-layer depth-2 absolute left-0 top-24 z-0 hidden w-[180px] rounded-2xl border border-ds-line bg-white p-4 shadow-ds-card [--rotate:-7deg] sm:block">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-medium text-ds-muted">Invoice</span>
            <span className="rounded-full bg-ds-amber-soft px-2 py-0.5 text-[10px] font-medium text-ds-amber">
              PDF
            </span>
          </div>
          <div className="mt-3 space-y-1.5">
            <div className="h-2 w-4/5 rounded-full bg-ds-surface-muted" />
            <div className="h-2 w-3/5 rounded-full bg-ds-surface-muted" />
            <div className="h-2 w-2/3 rounded-full bg-ds-surface-muted" />
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-ds-line pt-2.5">
            <span className="text-[10.5px] text-ds-muted">Total</span>
            <span className="text-[11px] font-medium tabular-nums text-ds-ink">$1,260.00</span>
          </div>
        </div>

        <div className="parallax-layer depth-2 absolute right-0 top-12 z-0 hidden w-[168px] rounded-2xl border border-ds-line bg-white p-4 shadow-ds-card [--rotate:6deg] sm:block">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-ds-teal-soft text-ds-teal-ink">
              <Waypoints size={14} />
            </span>
            <div>
              <p className="m-0 text-[10.5px] text-ds-muted">Reflector FX</p>
              <p className="m-0 text-[11.5px] font-medium text-ds-ink">CLP → USDC</p>
            </div>
          </div>
          <div className="mt-3 space-y-1.5">
            <div className="h-1.5 w-full rounded-full bg-ds-surface-muted">
              <div className="h-1.5 w-2/3 rounded-full bg-ds-teal/60" />
            </div>
            <p className="m-0 text-[10.5px] tabular-nums text-ds-muted">oracle quote · 14:32 UTC</p>
          </div>
        </div>

        {/* Stage 1 — the private payroll sheet */}
        <div className="hero-stage-private absolute inset-x-1 top-8 z-10 sm:inset-x-5">
          <div className="overflow-hidden rounded-[22px] border border-ds-line bg-white shadow-ds-raised">
            <div className="flex items-center justify-between gap-3 border-b border-ds-line px-5 py-3.5">
              <div>
                <p className="m-0 text-[11px] font-medium text-ds-muted">Q4 payroll batch</p>
                <p className="m-0 mt-0.5 text-[13.5px] font-[600] tracking-[-0.02em] text-ds-ink">
                  3 contractors · private sheet
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ds-blue-soft px-2.5 py-1 text-[11px] font-medium text-ds-blue">
                <ShieldCheck size={12} /> Off-chain
              </span>
            </div>

            <div className="divide-y divide-ds-line">
              {contractors.map((row) => (
                <div key={row.name} className="flex items-center gap-3 px-5 py-3.5">
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[12px] font-semibold ${row.tone}`}
                  >
                    {row.initial}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="relative block w-fit max-w-full">
                      <span className="text-[13.5px] font-medium tracking-[-0.01em] text-ds-ink">
                        {row.name}
                      </span>
                      <span
                        className={`dossier-redact ${row.redactClass} absolute -inset-x-1 inset-y-[2px] rounded-[4px] bg-ds-ink`}
                      />
                    </div>
                    <div className="relative mt-0.5 block w-fit">
                      <span className="text-[11.5px] tabular-nums text-ds-muted">
                        {row.currency} {row.amount}
                      </span>
                      <span
                        className={`dossier-redact ${row.redactClass} absolute -inset-x-1 inset-y-[1px] rounded-[4px] bg-ds-ink`}
                      />
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ds-green-soft px-2 py-1 text-[10.5px] font-medium text-ds-green">
                    <Check size={11} strokeWidth={2.4} /> KYC
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-ds-line bg-ds-surface-soft px-5 py-3">
              <span className="text-[11px] text-ds-muted">Leaf secrets stay in the browser</span>
              <span className="text-[11.5px] font-medium tabular-nums text-ds-ink">3,435.00 USDC</span>
            </div>
          </div>
        </div>

        {/* Stage 2 — leaves fold into a Merkle tree */}
        <div className="hero-stage-tree absolute inset-0 z-20 grid place-items-center">
          <div className="w-[76%] rounded-[22px] border border-ds-line bg-white/95 p-5 shadow-ds-raised backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-ds-muted">Merkle tree</span>
              <span className="rounded-full bg-ds-violet-soft px-2.5 py-1 text-[11px] font-medium text-ds-violet">
                3 leaves
              </span>
            </div>

            <svg viewBox="0 0 240 128" className="mt-3 h-auto w-full" aria-hidden="true">
              <path
                d="M120 30 L44 64 M120 30 L120 64 M120 30 L196 64 M44 64 L44 98 M120 64 L120 98 M196 64 L196 98"
                fill="none"
                stroke="#C8D3E1"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <circle cx="120" cy="24" r="12" fill="#5B46D9" />
              <circle cx="44" cy="64" r="7" fill="#E8F0FE" stroke="#1D4ED8" strokeWidth="1.5" />
              <circle cx="120" cy="64" r="7" fill="#E6F6F9" stroke="#0E7490" strokeWidth="1.5" />
              <circle cx="196" cy="64" r="7" fill="#E7F7F0" stroke="#047857" strokeWidth="1.5" />
              <rect x="26" y="98" width="36" height="18" rx="6" fill="#F3F6FA" stroke="#C8D3E1" />
              <rect x="102" y="98" width="36" height="18" rx="6" fill="#F3F6FA" stroke="#C8D3E1" />
              <rect x="178" y="98" width="36" height="18" rx="6" fill="#F3F6FA" stroke="#C8D3E1" />
            </svg>

            <div className="grid grid-cols-3 gap-2 text-center text-[10.5px] text-ds-muted">
              <span>Ana</span>
              <span>Emre</span>
              <span>Siti</span>
            </div>

            <div className="mt-3 rounded-xl border border-ds-line bg-ds-surface-soft px-3 py-2 text-center">
              <span className="text-[10.5px] text-ds-muted">root</span>
              <p className="m-0 text-[12px] font-medium tabular-nums text-ds-ink">1ab67f11…a719</p>
            </div>
          </div>
        </div>

        {/* Stage 3 — what the public ledger receives */}
        <div className="hero-stage-root absolute inset-x-2 bottom-0 z-30 sm:inset-x-6">
          <div className="overflow-hidden rounded-[22px] border border-ds-line bg-white shadow-ds-overlay">
            <div className="flex items-center justify-between bg-ds-ink px-5 py-3 text-white">
              <span className="text-[12px] font-medium">Stellar public ledger</span>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-white/80">
                <span className="h-1.5 w-1.5 rounded-full bg-ds-green" />
                Testnet
              </span>
            </div>
            <div className="space-y-2 px-5 py-4">
              {ledgerRows.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3 text-[12px]">
                  <span className="text-ds-muted">{row.label}</span>
                  <span className="font-medium tabular-nums text-ds-ink">{row.value}</span>
                </div>
              ))}
              <div className="mt-1 flex items-center justify-between gap-3 rounded-xl bg-ds-green-soft px-3 py-2.5 text-[11.5px] font-medium text-ds-green">
                <span>Salaries &amp; identities leaked</span>
                <span className="shrink-0 font-[600] tabular-nums">0 bytes</span>
              </div>
            </div>
          </div>
        </div>

        {/* Floating satellite chips */}
        <div className="parallax-layer depth-5 landing-idle-float absolute -right-2 -top-3 z-30 hidden sm:block">
          <div className="flex items-center gap-2 rounded-full border border-ds-line bg-white px-3 py-2 text-[11px] font-medium text-ds-ink shadow-ds-raised">
            <ScanFace size={14} className="text-ds-blue" />
            Passkey · no seed phrase
          </div>
        </div>
      </div>
    </div>
  );
}
