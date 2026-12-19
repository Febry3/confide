"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { ExternalLink, Landmark, ShieldCheck } from "lucide-react";

const PublicConfigSchema = z.object({
  stellar: z.object({
    network: z.string(),
    adapterMode: z.string(),
    verifierContractId: z.string(),
    escrowContractId: z.string(),
  }),
  fystackAdapterMode: z.string(),
  fystack: z
    .object({
      environment: z.string(),
    })
    .optional(),
});

type TrustConfig = z.infer<typeof PublicConfigSchema>;

function contractUrl(contractId: string): string {
  return `https://stellar.expert/explorer/testnet/contract/${contractId.trim()}`;
}

function shorten(value: string): string {
  if (value.length <= 16) return value;
  return `${value.slice(0, 8)}…${value.slice(-6)}`;
}

export default function ContractTrustStrip() {
  const [config, setConfig] = useState<TrustConfig | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/config");
        if (!response.ok) {
          if (!cancelled) setError(true);
          return;
        }
        const parsed = PublicConfigSchema.safeParse(await response.json());
        if (!cancelled) {
          if (parsed.success) setConfig(parsed.data);
          else setError(true);
        }
      } catch {
        if (!cancelled) setError(true);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const verifierId = config?.stellar.verifierContractId.trim() ?? "";
  const escrowId = config?.stellar.escrowContractId.trim() ?? "";

  return (
    <section
      aria-label="On-Chain Contract Trust Strip"
      data-testid="contract-trust-strip"
      className="rounded-[16px] border border-white/[0.1] bg-[linear-gradient(135deg,rgba(200,241,105,0.07),rgba(255,255,255,0.015)_48%)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-[9px] border border-acid/25 bg-acid/[0.08] text-acid">
            <ShieldCheck size={16} aria-hidden="true" />
          </span>
          <div>
            <div className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-acid">
              Live On-Chain Contract Trust Strip
            </div>
            <div className="text-[12px] text-muted">
              Runtime configuration · click either contract to verify on Stellar Expert Testnet.
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.05em]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-glow/25 bg-emerald-glow/[0.08] px-2.5 py-1 text-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-glow" aria-hidden="true" />
            {config?.stellar.network === "testnet" ? "Stellar Testnet" : "Testnet only"}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-glow/25 bg-indigo-glow/[0.08] px-2.5 py-1 text-indigo-200">
            <Landmark size={11} aria-hidden="true" /> Fystack Sandbox
          </span>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-[12px] border border-white/[0.08] bg-[#07080a]/50 p-3.5">
          <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-dim">
            ZK Payroll Verifier Contract · Soroban
          </div>
          {verifierId ? (
            <>
              <div className="mt-1 break-all font-mono text-[10.5px] text-ink" data-testid="trust-verifier-id">
                {verifierId}
              </div>
              <a
                href={contractUrl(verifierId)}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-[11.5px] text-acid hover:underline"
              >
                Verify ZK Payroll Verifier Contract on Stellar Expert <ExternalLink size={11} />
              </a>
            </>
          ) : (
            <div className="mt-1 font-mono text-[10.5px] text-dim">
              {error || config ? "Not configured in runtime config" : "Loading runtime configuration…"}
            </div>
          )}
        </div>
        <div className="rounded-[12px] border border-white/[0.08] bg-[#07080a]/50 p-3.5">
          <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-dim">
            Trustless Work Escrow Contract · Soroban
          </div>
          {escrowId ? (
            <>
              <div className="mt-1 break-all font-mono text-[10.5px] text-ink" data-testid="trust-escrow-id">
                {shorten(escrowId)}
              </div>
              <a
                href={contractUrl(escrowId)}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-[11.5px] text-acid hover:underline"
              >
                Verify Trustless Work Escrow Contract on Stellar Expert <ExternalLink size={11} />
              </a>
            </>
          ) : (
            <div className="mt-1 font-mono text-[10.5px] text-dim">
              {error || config ? "Not configured in runtime config" : "Loading runtime configuration…"}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
