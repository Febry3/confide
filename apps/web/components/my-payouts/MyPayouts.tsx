"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Download, ExternalLink, Trash2, Wallet } from "@/components/design-system/icon-compat";
import type { LocalPayout } from "@/lib/my-payouts/schema";
import {
  clearLocalPayouts,
  exportLocalPayoutsCsv,
  readLocalPayouts,
} from "@/lib/my-payouts/storage";
import { formatStroopsExact, formatTimestamp, formatUsdcHeadline } from "@/lib/design-system/format";
import { ui } from "@/lib/ds-ui";
import { PageSkeleton, TablePanelSkeleton } from "@/components/design-system/page-skeletons";

export default function MyPayouts() {
  const [hydrated, setHydrated] = useState(false);
  const [payouts, setPayouts] = useState<LocalPayout[]>([]);

  const refresh = useCallback(() => {
    setPayouts(readLocalPayouts());
  }, []);

  useEffect(() => {
    setHydrated(true);
    refresh();
  }, [refresh]);

  function handleExport() {
    if (payouts.length === 0) return;
    const csv = exportLocalPayoutsCsv(payouts);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `confide-my-payouts-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  function handleClear() {
    clearLocalPayouts();
    refresh();
  }

  if (!hydrated) {
    return (
      <PageSkeleton label="Loading local payout history" maxWidth="max-w-[1040px]">
        <TablePanelSkeleton rows={3} />
      </PageSkeleton>
    );
  }

  return (
    <main
      data-ready="true"
      className="mx-auto max-w-[1040px] px-4 pb-16 pt-10 sm:px-7"
      aria-label="My payouts"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className={ui.eyebrow}>Private contractor history · stored only on this device</p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[560] leading-[1.02] tracking-[-0.05em] text-ds-ink">
            My Payouts
          </h1>
          <p className="m-0 max-w-[640px] text-[13.5px] text-ds-muted">
            Your claimed payouts are stored only in this browser&apos;s local storage. Confide never
            stores or returns a contractor payout history on its servers, and nothing here is linked
            to your employer or wallet by the server.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={ui.btnSecondary}
            onClick={handleExport}
            disabled={payouts.length === 0}
            data-testid="export-my-payouts"
          >
            <Download size={14} /> Export local history
          </button>
          <button
            type="button"
            className={ui.btnDanger}
            onClick={handleClear}
            disabled={payouts.length === 0}
            data-testid="clear-my-payouts"
          >
            <Trash2 size={14} /> Clear local history
          </button>
        </div>
      </div>

      {payouts.length === 0 ? (
        <section
          data-testid="my-payouts-empty"
          className="rounded-[16px] border border-dashed border-ds-line-strong/70 bg-ds-surface p-8 text-center shadow-ds-card"
        >
          <Wallet size={26} className="mx-auto text-ds-faint" aria-hidden="true" />
          <h2 className="mb-1 mt-3 text-[18px] font-[560] tracking-[-0.03em] text-ds-ink">
            No payouts claimed on this device yet
          </h2>
          <p className="mx-auto mb-4 mt-0 max-w-[480px] text-[13px] text-ds-muted">
            When you complete a private claim with your Passkey Smart Wallet, the payout receipt is
            saved locally here only.
          </p>
          <Link href="/" className={ui.btnSecondary}>
            Back to Confide
          </Link>
        </section>
      ) : (
        <section className={ui.card} aria-labelledby="my-payouts-list-heading">
          <div className={ui.sectionHead}>
            <div className={ui.sectionHeadLeft}>
              <span className={ui.stepIndex}>{payouts.length}</span>
              <div>
                <h2 id="my-payouts-list-heading" className={ui.stepTitle}>
                  Payouts Claimed on This Device
                </h2>
                <p className={ui.stepDesc}>
                  Amount, date, batch reference and Stellar Testnet explorer link, all stored locally.
                </p>
              </div>
            </div>
          </div>
          <div className={ui.tableWrap}>
            <table className={ui.table} aria-label="My local payout history">
              <thead>
                <tr>
                  <th className={ui.th}>Amount</th>
                  <th className={ui.th}>Claimed</th>
                  <th className={ui.th}>Batch reference</th>
                  <th className={ui.th}>Invoice / Recipient</th>
                  <th className={ui.th}>Explorer</th>
                </tr>
              </thead>
              <tbody>
                {payouts.map((payout) => (
                  <tr key={payout.id} data-testid={`my-payout-${payout.batchId}`}>
                    <td className={ui.td}>
                      <div className="font-medium text-ds-ink">
                        {formatUsdcHeadline(payout.amountUsdcStroops)}
                      </div>
                      <div className="text-[10px] text-ds-faint">
                        {formatStroopsExact(payout.amountUsdcStroops)}
                      </div>
                    </td>
                    <td className={ui.td}>{formatTimestamp(payout.claimedAt)}</td>
                    <td className={`${ui.td} text-[11px]`}>{payout.batchId}</td>
                    <td className={ui.td}>
                      <div className="text-[11px]">{payout.invoiceId}</div>
                      <div className="text-[11px] text-ds-muted">{payout.recipientLabel}</div>
                    </td>
                    <td className={ui.td}>
                      <a
                        href={payout.payoutExplorerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={`${ui.explorerLink} inline-flex items-center gap-1`}
                      >
                        Stellar Explorer <ExternalLink size={11} />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
