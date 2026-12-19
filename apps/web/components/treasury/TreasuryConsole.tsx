"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Landmark, RefreshCw, ShieldCheck, Wallet } from "lucide-react";
import { TreasuryConsoleResponseSchema } from "@/lib/treasury-console/schema";
import type { TreasuryConsoleResponse } from "@/lib/treasury-console/schema";
import {
  formatStroopsExact,
  formatTimestamp,
  formatUsdcHeadline,
  formatXlmBalance,
} from "@/lib/design-system/format";

function extractError(payload: unknown, fallback: string): string {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof payload.error === "object" &&
    payload.error !== null &&
    "message" in payload.error &&
    typeof payload.error.message === "string"
  ) {
    return payload.error.message;
  }
  return fallback;
}

export default function TreasuryConsole() {
  const [data, setData] = useState<TreasuryConsoleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/dashboard/treasury");
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(extractError(payload, `Treasury console failed with HTTP ${response.status}`));
        return;
      }
      const parsed = TreasuryConsoleResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setError("Treasury console response failed schema validation");
        return;
      }
      setData(parsed.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading treasury console");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const handler = () => {
      setLoading(true);
      void load();
    };
    window.addEventListener("confide:org-switch", handler);
    return () => window.removeEventListener("confide:org-switch", handler);
  }, [load]);

  async function handleTreasuryAction(action: "provision" | "refresh") {
    setActionBusy(true);
    setError(null);
    setStatusMessage(null);
    try {
      const response = await fetch(`/api/treasury/${action}`, { method: "POST" });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(extractError(payload, `Treasury ${action} failed with HTTP ${response.status}`));
        return;
      }
      setStatusMessage(
        action === "provision"
          ? "Fystack MPC Treasury wallet provisioned on Stellar Testnet"
          : "Fystack MPC Treasury balances refreshed",
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error updating treasury wallet");
    } finally {
      setActionBusy(false);
    }
  }

  const wallet = data?.wallet ?? null;
  const transfers = data?.transfers ?? [];

  return (
    <main
      data-ready={!loading && data ? "true" : "false"}
      className="mx-auto max-w-[1320px] px-4 pb-16 pt-7 sm:px-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 font-mono text-[10.5px] uppercase tracking-[0.12em] text-acid">
            Corporate custody · Fystack Sandbox · Stellar Testnet
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[620] leading-[1.02] tracking-[-0.05em]">
            MPC Treasury Console
          </h1>
          <p className="m-0 max-w-[700px] text-[13.5px] text-muted">
            The Fystack MPC Treasury is the organization&apos;s upstream corporate XLM/USDC custody
            wallet. It enforces policy approvals, manages the USDC trustline, and funds each approved
            batch via one aggregate, idempotent lump-sum transfer — never individual salaries,
            contractor identities, Merkle leaves, or Private Claim Links.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/dashboard/batches"
            className="inline-flex items-center gap-2 rounded-[9px] border border-white/15 bg-white/[0.055] px-3.5 py-2.5 text-[13px] font-semibold text-ink hover:bg-white/[0.09]"
          >
            <ShieldCheck size={14} /> Batch Ledger
          </Link>
          <Link
            href="/dashboard/privacy"
            className="inline-flex items-center gap-2 rounded-[9px] bg-acid px-3.5 py-2.5 text-[13px] font-semibold text-black"
          >
            Privacy Explorer
          </Link>
        </div>
      </div>

      {error ? (
        <p role="alert" className="mb-4 rounded-[11px] border border-red-glow/25 bg-red-glow/[0.08] px-4 py-3 text-[12.5px] text-red-200">
          {error}
        </p>
      ) : null}
      {statusMessage ? (
        <p role="status" className="mb-4 rounded-[11px] border border-emerald-glow/25 bg-emerald-glow/[0.08] px-4 py-3 text-[12.5px] text-emerald-200">
          {statusMessage}
        </p>
      ) : null}

      <section
        className="rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.02),transparent_42%),#0e1014] p-4 sm:p-5"
        aria-label="Fystack MPC Treasury wallet"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-[10px] border border-white/12 bg-white/[0.04] text-acid">
              <Landmark size={17} aria-hidden="true" />
            </span>
            <div>
              <p className="m-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">
                Fystack MPC Treasury
              </p>
              <h2 className="mb-1 mt-1 text-[18px] font-semibold tracking-[-0.03em]">
                {data?.organization.name ?? "Organization"} corporate custody
              </h2>
              <p className="m-0 text-[12px] text-muted">
                Network: Stellar Testnet · Environment: Fystack Sandbox · {wallet?.adapter ?? "Not provisioned"}
              </p>
            </div>
          </div>
          {wallet ? (
            <button
              type="button"
              onClick={() => void handleTreasuryAction("refresh")}
              disabled={actionBusy}
              className="inline-flex items-center gap-2 rounded-[9px] border border-white/15 bg-white/[0.055] px-3.5 py-2 text-[12.5px] font-semibold text-ink hover:bg-white/[0.09] disabled:opacity-50"
            >
              <RefreshCw size={14} className={actionBusy ? "animate-spin" : ""} />
              {actionBusy ? "Refreshing…" : "Refresh MPC Treasury Balance"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleTreasuryAction("provision")}
              disabled={actionBusy}
              className="inline-flex items-center gap-2 rounded-[9px] bg-acid px-3.5 py-2 text-[12.5px] font-semibold text-black disabled:opacity-50"
            >
              <Wallet size={14} />
              {actionBusy ? "Provisioning…" : "Provision MPC Treasury Wallet"}
            </button>
          )}
        </div>

        {wallet ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-[12px] border border-white/[0.08] bg-white/[0.022] p-3.5">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">
                MPC Treasury Stellar Address
              </div>
              <div
                className="mt-1 break-all font-mono text-[11px] text-ink"
                data-testid="treasury-console-address"
              >
                {wallet.stellarAddress}
              </div>
            </div>
            <div className="rounded-[12px] border border-white/[0.08] bg-white/[0.022] p-3.5">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">
                XLM gas balance
              </div>
              <div className="mt-1 text-[15px] font-semibold tracking-[-0.02em] text-ink">
                {formatXlmBalance(wallet.xlmBalanceStroops)}
              </div>
              <div className="mt-1 font-mono text-[10px] text-dim">
                {wallet.xlmBalanceStroops} stroops
              </div>
            </div>
            <div className="rounded-[12px] border border-white/[0.08] bg-white/[0.022] p-3.5" data-testid="treasury-console-usdc">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">
                USDC treasury balance
              </div>
              <div className="mt-1 text-[15px] font-semibold tracking-[-0.02em] text-ink">
                {formatUsdcHeadline(wallet.usdcBalanceStroops)}
              </div>
              <div className="mt-1 font-mono text-[10px] text-dim">
                {formatStroopsExact(wallet.usdcBalanceStroops)} · {wallet.usdcBalanceStroops} stroops
              </div>
            </div>
            <div className="rounded-[12px] border border-white/[0.08] bg-white/[0.022] p-3.5">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">
                USDC trustline
              </div>
              <div className="mt-1.5">
                <span
                  className={`rounded-full border px-2.5 py-1 font-mono text-[10px] ${
                    wallet.usdcTrustlineActive
                      ? "border-emerald-glow/25 bg-emerald-glow/[0.08] text-emerald-200"
                      : "border-red-glow/25 bg-red-glow/[0.08] text-red-200"
                  }`}
                  role="status"
                >
                  {wallet.usdcTrustlineActive
                    ? "USDC trustline active"
                    : "USDC trustline inactive"}
                </span>
              </div>
              <div className="mt-1.5 font-mono text-[10px] text-dim">wallet {wallet.walletId}</div>
            </div>
          </div>
        ) : (
          <p className="m-0 mt-4 rounded-[11px] border border-dashed border-white/15 px-4 py-5 text-[12.5px] text-muted">
            No Fystack MPC Treasury wallet provisioned yet for this organization. Provision a
            deterministic Stellar Testnet MPC wallet to verify USDC reserves and USDC trustline status
            before locking escrow.
          </p>
        )}
      </section>

      <section
        className="mt-4 rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.02),transparent_42%),#0e1014] p-4 sm:p-5"
        aria-labelledby="transfer-ledger-heading"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="m-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">
              Corporate custody → Trustless Work escrow
            </p>
            <h2 id="transfer-ledger-heading" className="mb-1 mt-1 text-[18px] font-semibold tracking-[-0.03em]">
              Aggregate Lump-Sum Funding Transfer Ledger
            </h2>
            <p className="m-0 text-[12px] text-muted">
              Every Fystack MPC batch funding transfer with deterministic idempotency key, exact
              aggregate amount, lifecycle status, and Stellar Testnet Explorer proof.
            </p>
          </div>
          <span className="font-mono text-[10px] text-dim">{transfers.length} transfer(s)</span>
        </div>

        {transfers.length === 0 ? (
          <p className="m-0 mt-4 rounded-[11px] border border-dashed border-white/15 px-4 py-6 text-center text-[12.5px] text-muted">
            No aggregate funding transfers yet. Lock a batch in the Payroll Run to create the first
            idempotent Fystack MPC lump-sum funding transfer.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-[11px] border border-white/[0.08] bg-[#07080a]/45">
            <table className="w-full min-w-[980px] border-collapse" aria-label="Aggregate lump-sum funding transfer ledger">
              <thead>
                <tr>
                  <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Batch</th>
                  <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Fystack Transfer ID</th>
                  <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">X-Idempotency-Key</th>
                  <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Aggregate amount</th>
                  <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Status</th>
                  <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Explorer</th>
                </tr>
              </thead>
              <tbody>
                {transfers.map((transfer) => (
                  <tr key={transfer.transferId}>
                    <td className="border-b border-white/[0.08] px-3 py-2.5 align-top">
                      <div className="font-mono text-[11px] text-ink">{transfer.batchId}</div>
                      <div className="mt-0.5 text-[10px] text-dim">{formatTimestamp(transfer.createdAt)}</div>
                    </td>
                    <td className="border-b border-white/[0.08] px-3 py-2.5 align-top font-mono text-[10.5px] text-ink">
                      {transfer.transferId}
                    </td>
                    <td className="border-b border-white/[0.08] px-3 py-2.5 align-top break-all font-mono text-[10px] text-muted">
                      {transfer.idempotencyKey}
                    </td>
                    <td className="border-b border-white/[0.08] px-3 py-2.5 align-top">
                      <div className="font-medium text-ink">{formatUsdcHeadline(transfer.amountStroops)}</div>
                      <div className="font-mono text-[10px] text-dim">{transfer.amountStroops} stroops</div>
                    </td>
                    <td className="border-b border-white/[0.08] px-3 py-2.5 align-top">
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase ${
                          transfer.status === "EXECUTED"
                            ? "border-emerald-glow/25 bg-emerald-glow/[0.08] text-emerald-200"
                            : transfer.status === "FAILED" || transfer.status === "CANCELLED"
                              ? "border-red-glow/25 bg-red-glow/[0.08] text-red-200"
                              : "border-amber-glow/25 bg-amber-glow/[0.08] text-amber-100"
                        }`}
                      >
                        {transfer.status}
                      </span>
                    </td>
                    <td className="border-b border-white/[0.08] px-3 py-2.5 align-top">
                      {transfer.explorerUrl ? (
                        <a
                          href={transfer.explorerUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11.5px] text-acid hover:underline"
                        >
                          View transfer on Stellar Explorer <ExternalLink size={11} />
                        </a>
                      ) : (
                        <span className="text-[11px] text-dim">Awaiting execution</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
