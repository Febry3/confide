"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Landmark, RefreshCw, ShieldCheck, Wallet } from "@/components/design-system/icon-compat";
import { toast } from "@/components/design-system/sonner";
import { TreasuryConsoleResponseSchema } from "@/lib/treasury-console/schema";
import type { TreasuryConsoleResponse } from "@/lib/treasury-console/schema";
import {
  formatStroopsExact,
  formatTimestamp,
  formatUsdcHeadline,
  formatXlmBalance,
} from "@/lib/design-system/format";
import {
  PageSkeleton,
  PanelRowsSkeleton,
  TablePanelSkeleton,
} from "@/components/design-system/page-skeletons";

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

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/dashboard/treasury");
      const payload: unknown = await response.json();
      if (!response.ok) {
        toast.error(extractError(payload, `Treasury console failed with HTTP ${response.status}`));
        return;
      }
      const parsed = TreasuryConsoleResponseSchema.safeParse(payload);
      if (!parsed.success) {
        toast.error("Treasury console response failed schema validation");
        return;
      }
      setData(parsed.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error loading treasury console");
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
    try {
      const response = await fetch(`/api/treasury/${action}`, { method: "POST" });
      const payload: unknown = await response.json();
      if (!response.ok) {
        toast.error(extractError(payload, `Treasury ${action} failed with HTTP ${response.status}`));
        return;
      }
      toast.success(
        action === "provision"
          ? "Fystack MPC Treasury wallet provisioned on Stellar Testnet"
          : "Fystack MPC Treasury balances refreshed",
      );
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error updating treasury wallet");
    } finally {
      setActionBusy(false);
    }
  }

  const wallet = data?.wallet ?? null;
  const transfers = data?.transfers ?? [];

  if (!data && loading) {
    return (
      <PageSkeleton label="Loading MPC treasury console">
        <PanelRowsSkeleton rows={2} />
        <TablePanelSkeleton rows={3} className="mt-4" />
      </PageSkeleton>
    );
  }

  return (
    <main
      data-ready={!loading && data ? "true" : "false"}
      className="mx-auto max-w-[1320px] px-4 pb-16 pt-7 sm:px-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 text-[10.5px] text-ds-blue">
            Corporate custody · Fystack Sandbox · Stellar Testnet
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[560] leading-[1.02] tracking-[-0.05em]">
            MPC Treasury Console
          </h1>
          <p className="m-0 max-w-[700px] text-[13.5px] text-ds-muted">
            The Fystack MPC Treasury is the organization&apos;s upstream corporate XLM/USDC custody
            wallet. It enforces policy approvals, manages the USDC trustline, and funds each approved
            batch via one aggregate, idempotent lump-sum transfer, never individual salaries,
            contractor identities, Merkle leaves, or Private Claim Links.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/dashboard/batches"
            className="inline-flex items-center gap-2 rounded-[8px] border border-ds-line-strong/80 bg-ds-surface px-3.5 py-2.5 text-[13px] font-semibold text-ds-ink hover:bg-ds-surface-muted"
          >
            <ShieldCheck size={14} /> Batch Ledger
          </Link>
          <Link
            href="/dashboard/privacy"
            className="inline-flex items-center gap-2 rounded-[8px] bg-ds-blue px-3.5 py-2.5 text-[13px] font-semibold text-white"
          >
            Privacy Explorer
          </Link>
        </div>
      </div>

      <section
        className="rounded-[16px] border border-ds-line bg-ds-surface p-4 sm:p-5"
        aria-label="Fystack MPC Treasury wallet"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-[10px] border border-ds-line bg-ds-surface-soft text-ds-blue">
              <Landmark size={17} aria-hidden="true" />
            </span>
            <div>
              <p className="m-0 text-[9.5px] text-ds-faint">
                Fystack MPC Treasury
              </p>
              <h2 className="mb-1 mt-1 text-[18px] font-semibold tracking-[-0.03em]">
                {data?.organization.name ?? "Organization"} corporate custody
              </h2>
              <p className="m-0 text-[12px] text-ds-muted">
                Network: Stellar Testnet · Environment: Fystack Sandbox · {wallet?.adapter ?? "Not provisioned"}
              </p>
            </div>
          </div>
          {wallet ? (
            <button
              type="button"
              onClick={() => void handleTreasuryAction("refresh")}
              disabled={actionBusy}
              className="inline-flex items-center gap-2 rounded-[8px] border border-ds-line-strong/80 bg-ds-surface px-3.5 py-2 text-[12.5px] font-semibold text-ds-ink hover:bg-ds-surface-muted disabled:opacity-50"
            >
              <RefreshCw size={14} className={actionBusy ? "animate-spin" : ""} />
              {actionBusy ? "Refreshing…" : "Refresh MPC Treasury Balance"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleTreasuryAction("provision")}
              disabled={actionBusy}
              className="inline-flex items-center gap-2 rounded-[8px] bg-ds-blue px-3.5 py-2 text-[12.5px] font-semibold text-white disabled:opacity-50"
            >
              <Wallet size={14} />
              {actionBusy ? "Provisioning…" : "Provision MPC Treasury Wallet"}
            </button>
          )}
        </div>

        {wallet ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-[12px] border border-ds-line bg-ds-surface-soft p-3.5">
              <div className="text-[9.5px] text-ds-faint">
                MPC Treasury Stellar Address
              </div>
              <div
                className="mt-1 break-all text-[11px] text-ds-ink"
                data-testid="treasury-console-address"
              >
                {wallet.stellarAddress}
              </div>
            </div>
            <div className="rounded-[12px] border border-ds-line bg-ds-surface-soft p-3.5">
              <div className="text-[9.5px] text-ds-faint">
                XLM gas balance
              </div>
              <div className="mt-1 text-[15px] font-semibold tracking-[-0.02em] text-ds-ink">
                {formatXlmBalance(wallet.xlmBalanceStroops)}
              </div>
              <div className="mt-1 text-[10px] text-ds-faint">
                {wallet.xlmBalanceStroops} stroops
              </div>
            </div>
            <div className="rounded-[12px] border border-ds-line bg-ds-surface-soft p-3.5" data-testid="treasury-console-usdc">
              <div className="text-[9.5px] text-ds-faint">
                USDC treasury balance
              </div>
              <div className="mt-1 text-[15px] font-semibold tracking-[-0.02em] text-ds-ink">
                {formatUsdcHeadline(wallet.usdcBalanceStroops)}
              </div>
              <div className="mt-1 text-[10px] text-ds-faint">
                {formatStroopsExact(wallet.usdcBalanceStroops)} · {wallet.usdcBalanceStroops} stroops
              </div>
            </div>
            <div className="rounded-[12px] border border-ds-line bg-ds-surface-soft p-3.5">
              <div className="text-[9.5px] text-ds-faint">
                USDC trustline
              </div>
              <div className="mt-1.5">
                <span
                  className={`rounded-full border px-2.5 py-1 text-[10px] ${
 wallet.usdcTrustlineActive
 ? "border-ds-green/15 bg-ds-green-soft text-ds-green"
 : "border-ds-red/15 bg-ds-red-soft text-ds-red"
 }`}
                  role="status"
                >
                  {wallet.usdcTrustlineActive
                    ? "USDC trustline active"
                    : "USDC trustline inactive"}
                </span>
              </div>
              <div className="mt-1.5 text-[10px] text-ds-faint">wallet {wallet.walletId}</div>
            </div>
          </div>
        ) : (
          <p className="m-0 mt-4 rounded-[10px] border border-dashed border-ds-line-strong/80 px-4 py-5 text-[12.5px] text-ds-muted">
            No Fystack MPC Treasury wallet provisioned yet for this organization. Provision a
            deterministic Stellar Testnet MPC wallet to verify USDC reserves and USDC trustline status
            before locking escrow.
          </p>
        )}
      </section>

      <section
        className="mt-4 rounded-[16px] border border-ds-line bg-ds-surface p-4 sm:p-5"
        aria-labelledby="transfer-ledger-heading"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="m-0 text-[9.5px] text-ds-faint">
              Corporate custody → Trustless Work escrow
            </p>
            <h2 id="transfer-ledger-heading" className="mb-1 mt-1 text-[18px] font-semibold tracking-[-0.03em]">
              Aggregate Lump-Sum Funding Transfer Ledger
            </h2>
            <p className="m-0 text-[12px] text-ds-muted">
              Every Fystack MPC batch funding transfer with deterministic idempotency key, exact
              aggregate amount, lifecycle status, and Stellar Testnet Explorer proof.
            </p>
          </div>
          <span className="text-[10px] text-ds-faint">{transfers.length} transfer(s)</span>
        </div>

        {transfers.length === 0 ? (
          <p className="m-0 mt-4 rounded-[10px] border border-dashed border-ds-line-strong/80 px-4 py-6 text-center text-[12.5px] text-ds-muted">
            No aggregate funding transfers yet. Lock a batch in the Payroll Run to create the first
            idempotent Fystack MPC lump-sum funding transfer.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-[10px] border border-ds-line bg-ds-surface">
            <table className="w-full min-w-[980px] border-collapse" aria-label="Aggregate lump-sum funding transfer ledger">
              <thead>
                <tr>
                  <th className="border-b border-ds-line bg-ds-surface-soft px-3 py-2.5 text-left text-[9.5px] text-ds-faint">Batch</th>
                  <th className="border-b border-ds-line bg-ds-surface-soft px-3 py-2.5 text-left text-[9.5px] text-ds-faint">Fystack Transfer ID</th>
                  <th className="border-b border-ds-line bg-ds-surface-soft px-3 py-2.5 text-left text-[9.5px] text-ds-faint">X-Idempotency-Key</th>
                  <th className="border-b border-ds-line bg-ds-surface-soft px-3 py-2.5 text-left text-[9.5px] text-ds-faint">Aggregate amount</th>
                  <th className="border-b border-ds-line bg-ds-surface-soft px-3 py-2.5 text-left text-[9.5px] text-ds-faint">Status</th>
                  <th className="border-b border-ds-line bg-ds-surface-soft px-3 py-2.5 text-left text-[9.5px] text-ds-faint">Explorer</th>
                </tr>
              </thead>
              <tbody>
                {transfers.map((transfer) => (
                  <tr key={transfer.transferId}>
                    <td className="border-b border-ds-line px-3 py-2.5 align-top">
                      <div className="text-[11px] text-ds-ink">{transfer.batchId}</div>
                      <div className="mt-0.5 text-[10px] text-ds-faint">{formatTimestamp(transfer.createdAt)}</div>
                    </td>
                    <td className="border-b border-ds-line px-3 py-2.5 align-top text-[10.5px] text-ds-ink">
                      {transfer.transferId}
                    </td>
                    <td className="border-b border-ds-line px-3 py-2.5 align-top break-all text-[10px] text-ds-muted">
                      {transfer.idempotencyKey}
                    </td>
                    <td className="border-b border-ds-line px-3 py-2.5 align-top">
                      <div className="font-medium text-ds-ink">{formatUsdcHeadline(transfer.amountStroops)}</div>
                      <div className="text-[10px] text-ds-faint">{transfer.amountStroops} stroops</div>
                    </td>
                    <td className="border-b border-ds-line px-3 py-2.5 align-top">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[9.5px] ${
 transfer.status === "EXECUTED"
 ? "border-ds-green/15 bg-ds-green-soft text-ds-green"
 : transfer.status === "FAILED" || transfer.status === "CANCELLED"
 ? "border-ds-red/15 bg-ds-red-soft text-ds-red"
 : "border-ds-amber/15 bg-ds-amber-soft text-ds-amber"
 }`}
                      >
                        {transfer.status}
                      </span>
                    </td>
                    <td className="border-b border-ds-line px-3 py-2.5 align-top">
                      {transfer.explorerUrl ? (
                        <a
                          href={transfer.explorerUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11.5px] text-ds-blue hover:underline"
                        >
                          View transfer on Stellar Explorer <ExternalLink size={11} />
                        </a>
                      ) : (
                        <span className="text-[11px] text-ds-faint">Awaiting execution</span>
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
