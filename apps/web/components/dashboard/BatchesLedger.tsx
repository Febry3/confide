"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, FileText, ShieldCheck } from "@/components/design-system/icon-compat";
import { BatchListResponseSchema } from "@/lib/dashboard/schema";
import type { BatchListResponse } from "@/lib/dashboard/schema";
import {
  formatStroopsExact,
  formatTimestamp,
  formatUsdcHeadline,
} from "@/lib/design-system/format";
import { PageSkeleton, TablePanelSkeleton } from "@/components/design-system/page-skeletons";

export default function BatchesLedger() {
  const [data, setData] = useState<BatchListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/dashboard/batches");
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError("Could not load organization batches");
        return;
      }
      const parsed = BatchListResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setError("Batch ledger failed schema validation");
        return;
      }
      setError(null);
      setData(parsed.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading batches");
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

  if (!data && loading) {
    return (
      <PageSkeleton label="Loading batch ledger" maxWidth="max-w-[1280px]">
        <TablePanelSkeleton rows={5} columns={6} />
      </PageSkeleton>
    );
  }

  return (
    <main
      data-ready={!loading && data ? "true" : "false"}
      className="mx-auto max-w-[1280px] px-4 pb-16 pt-7 sm:px-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 text-[10.5px] text-ds-blue">
            Persistent ledger · {data?.organization.name ?? "Organization"}
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[560] leading-[1.02] tracking-[-0.05em]">
            Batches &amp; Escrows
          </h1>
          <p className="m-0 max-w-[620px] text-[13.5px] text-ds-muted">
            Every locked and pending-approval batch persists per organization across reloads, with live
            contractor claim completion and Fystack Transfer Lifecycle status.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/dashboard/privacy"
            className="inline-flex items-center gap-2 rounded-[8px] border border-ds-line-strong/80 bg-ds-surface px-3.5 py-2.5 text-[13px] font-semibold text-ds-ink hover:bg-ds-surface-muted"
          >
            <ShieldCheck size={14} /> Privacy Explorer
          </Link>
          <Link
            href="/employer"
            className="inline-flex items-center gap-2 rounded-[8px] bg-ds-blue px-3.5 py-2.5 text-[13px] font-semibold text-white"
          >
            New Payroll Batch <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-[10px] border border-ds-red/15 bg-ds-red-soft px-4 py-3 text-[12.5px] text-ds-red">
          {error}
        </p>
      ) : null}

      {data && data.batches.length === 0 ? (
        <section className="rounded-[16px] border border-dashed border-ds-line-strong/80 bg-ds-surface-soft p-8 text-center">
          <FileText size={26} className="mx-auto text-ds-faint" aria-hidden="true" />
          <h2 className="mb-1 mt-3 text-[18px] font-semibold tracking-[-0.03em]">
            No confidential batches yet
          </h2>
          <p className="mx-auto mb-4 mt-0 max-w-[480px] text-[13px] text-ds-muted">
            Run the AI audit, Reflector FX pricing, Fystack MPC solvency check and Trustless Work Escrow
            lock to populate this organization&apos;s ledger.
          </p>
          <Link
            href="/employer"
            className="inline-flex items-center gap-2 rounded-[10px] bg-ds-blue px-3.5 py-2 text-[13px] font-semibold text-white"
          >
            Start Payroll Run <ArrowRight size={14} />
          </Link>
        </section>
      ) : null}

      {data && data.batches.length > 0 ? (
        <section className="overflow-x-auto rounded-[16px] border border-ds-line bg-ds-surface">
          <table className="w-full min-w-[900px] border-collapse" aria-label="Confidential batch ledger">
            <thead>
              <tr>
                <th className="border-b border-ds-line bg-ds-surface-soft px-4 py-3 text-left text-[9.5px] text-ds-faint">Batch</th>
                <th className="border-b border-ds-line bg-ds-surface-soft px-4 py-3 text-left text-[9.5px] text-ds-faint">Status</th>
                <th className="border-b border-ds-line bg-ds-surface-soft px-4 py-3 text-left text-[9.5px] text-ds-faint">Total USDC</th>
                <th className="border-b border-ds-line bg-ds-surface-soft px-4 py-3 text-left text-[9.5px] text-ds-faint">Claim progress</th>
                <th className="border-b border-ds-line bg-ds-surface-soft px-4 py-3 text-left text-[9.5px] text-ds-faint">Fystack lifecycle</th>
                <th className="border-b border-ds-line bg-ds-surface-soft px-4 py-3 text-left text-[9.5px] text-ds-faint">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.batches.map((batch) => (
                <tr key={batch.batchId}>
                  <td className="border-b border-ds-line px-4 py-3 align-top">
                    <div className="text-[11.5px] text-ds-ink">{batch.batchId}</div>
                    <div className="mt-0.5 text-[10.5px] text-ds-faint">{formatTimestamp(batch.createdAt)}</div>
                    <div className="mt-0.5 text-[9.5px] text-ds-faint">
                      root {batch.merkleRootHex.slice(0, 12)}…{batch.merkleRootHex.slice(-6)}
                    </div>
                  </td>
                  <td className="border-b border-ds-line px-4 py-3 align-top">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[9.5px] ${
 batch.status === "locked"
 ? "border-ds-green/15 bg-ds-green-soft text-ds-green"
 : batch.status === "expired" || batch.status === "cancelled"
 ? "border-ds-red/15 bg-ds-red-soft text-ds-red"
 : "border-ds-amber/15 bg-ds-amber-soft text-ds-amber"
 }`}
                    >
                      {batch.status === "locked"
                        ? "Locked"
                        : batch.status === "expired"
                          ? "Expired"
                          : batch.status === "cancelled"
                            ? "Cancelled"
                            : "Pending approval"}
                    </span>
                  </td>
                  <td className="border-b border-ds-line px-4 py-3 align-top">
                    <div className="font-medium text-ds-ink">{formatUsdcHeadline(batch.totalUsdcStroops)}</div>
                    <div className="text-[10px] text-ds-faint">{formatStroopsExact(batch.totalUsdcStroops)}</div>
                    <div className="text-[9.5px] text-ds-faint">{batch.totalUsdcStroops} stroops</div>
                  </td>
                  <td className="border-b border-ds-line px-4 py-3 align-top">
                    <div className="text-[11.5px] text-ds-ink">
                      {batch.progress.claimedCount} / {batch.progress.totalClaims}
                    </div>
                    <div className="mt-1.5 h-1.5 w-[120px] overflow-hidden rounded-full bg-ds-surface-muted">
                      <div
                        className="h-full rounded-full bg-ds-green"
                        style={{ width: `${Math.max(2, batch.progress.percent)}%` }}
                      />
                    </div>
                    <div className="mt-0.5 text-[10px] text-ds-faint">{batch.progress.percent.toFixed(1)}%</div>
                  </td>
                  <td className="border-b border-ds-line px-4 py-3 align-top">
                    {batch.fystack ? (
                      <>
                        <span className="rounded-full border border-ds-line bg-ds-surface-soft px-2 py-0.5 text-[9.5px] text-ds-muted">
                          {batch.fystack.status}
                        </span>
                        <div className="mt-1 text-[10px] text-ds-faint">{batch.fystack.transferId}</div>
                      </>
                    ) : (
                      <span className="text-[11.5px] text-ds-faint">-</span>
                    )}
                  </td>
                  <td className="border-b border-ds-line px-4 py-3 align-top">
                    <div className="flex flex-col gap-1.5">
                      <Link
                        href={`/dashboard/batches/${batch.batchId}`}
                        className="text-[12px] text-ds-blue hover:underline"
                      >
                        Open Batch Detail →
                      </Link>
                      {batch.status === "locked" ? (
                        <Link
                          href={`/dashboard/privacy?batchId=${encodeURIComponent(batch.batchId)}`}
                          className="text-[12px] text-ds-muted hover:text-ds-ink hover:underline"
                        >
                          View Privacy Explorer
                        </Link>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
    </main>
  );
}
