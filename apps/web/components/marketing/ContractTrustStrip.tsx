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
      className="rounded-[24px] border border-ds-line bg-white p-5 shadow-ds-card sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-ds-blue-soft text-ds-blue">
            <ShieldCheck size={17} aria-hidden="true" />
          </span>
          <div>
            <p className="m-0 text-[13.5px] font-[600] tracking-[-0.02em] text-ds-ink">
              Live on-chain contracts
            </p>
            <p className="m-0 mt-0.5 text-[12px] text-ds-muted">
              Runtime configuration. Inspect either contract on Stellar Expert Testnet.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ds-green-soft px-2.5 py-1 text-ds-green">
            <span className="h-1.5 w-1.5 rounded-full bg-ds-green" aria-hidden="true" />
            {config?.stellar.network === "testnet" ? "Stellar Testnet" : "Testnet only"}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ds-blue-soft px-2.5 py-1 text-ds-blue">
            <Landmark size={11} aria-hidden="true" /> Fystack Sandbox
          </span>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-ds-line bg-ds-surface-soft p-4">
          <p className="m-0 text-[11px] font-medium text-ds-muted">
            ZK Payroll Verifier Contract · Soroban
          </p>
          {verifierId ? (
            <>
              <p
                className="m-0 mt-1.5 break-all text-[11.5px] font-medium tabular-nums text-ds-ink"
                data-testid="trust-verifier-id"
              >
                {verifierId}
              </p>
              <a
                href={contractUrl(verifierId)}
                target="_blank"
                rel="noreferrer"
                className="mt-2.5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-ds-blue transition-colors hover:text-ds-blue-hover"
              >
                Verify ZK Payroll Verifier Contract on Stellar Expert
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            </>
          ) : (
            <p className="m-0 mt-1.5 text-[11.5px] text-ds-faint">
              {error || config ? "Not configured in runtime config" : "Loading runtime configuration…"}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-ds-line bg-ds-surface-soft p-4">
          <p className="m-0 text-[11px] font-medium text-ds-muted">
            Trustless Work Escrow Contract · Soroban
          </p>
          {escrowId ? (
            <>
              <p
                className="m-0 mt-1.5 break-all text-[11.5px] font-medium tabular-nums text-ds-ink"
                data-testid="trust-escrow-id"
              >
                {shorten(escrowId)}
              </p>
              <a
                href={contractUrl(escrowId)}
                target="_blank"
                rel="noreferrer"
                className="mt-2.5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-ds-blue transition-colors hover:text-ds-blue-hover"
              >
                Verify Trustless Work Escrow Contract on Stellar Expert
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            </>
          ) : (
            <p className="m-0 mt-1.5 text-[11.5px] text-ds-faint">
              {error || config ? "Not configured in runtime config" : "Loading runtime configuration…"}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
