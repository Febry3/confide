"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, FileText, ShieldCheck } from "lucide-react";
import { BatchListResponseSchema } from "@/lib/dashboard/schema";
import type { BatchListResponse } from "@/lib/dashboard/schema";
import {
  formatStroopsExact,
  formatTimestamp,
  formatUsdcHeadline,
} from "@/lib/design-system/format";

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

  return (
    <main
      data-ready={!loading && data ? "true" : "false"}
      className="mx-auto max-w-[1280px] px-4 pb-16 pt-7 sm:px-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 font-mono text-[10.5px] uppercase tracking-[0.12em] text-acid">
            Persistent ledger · {data?.organization.name ?? "Organization"}
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[620] leading-[1.02] tracking-[-0.05em]">
            Batches &amp; Escrows
          </h1>
          <p className="m-0 max-w-[620px] text-[13.5px] text-muted">
            Every locked and pending-approval batch persists per organization across reloads, with live
            contractor claim completion and Fystack Transfer Lifecycle status.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/dashboard/privacy"
            className="inline-flex items-center gap-2 rounded-[9px] border border-white/15 bg-white/[0.055] px-3.5 py-2.5 text-[13px] font-semibold text-ink hover:bg-white/[0.09]"
          >
            <ShieldCheck size={14} /> Privacy Explorer
          </Link>
          <Link
            href="/employer"
            className="inline-flex items-center gap-2 rounded-[9px] bg-acid px-3.5 py-2.5 text-[13px] font-semibold text-black"
          >
            New Payroll Batch <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-[11px] border border-red-glow/25 bg-red-glow/[0.08] px-4 py-3 text-[12.5px] text-red-200">
          {error}
        </p>
      ) : null}

      {!data && loading ? (
        <p className="text-[13px] text-muted">Loading batch ledger…</p>
      ) : null}

      {data && data.batches.length === 0 ? (
        <section className="rounded-[15px] border border-dashed border-white/15 bg-white/[0.02] p-8 text-center">
          <FileText size={26} className="mx-auto text-dim" aria-hidden="true" />
          <h2 className="mb-1 mt-3 text-[18px] font-semibold tracking-[-0.03em]">
            No confidential batches yet
          </h2>
          <p className="mx-auto mb-4 mt-0 max-w-[480px] text-[13px] text-muted">
            Run the AI audit, Reflector FX pricing, Fystack MPC solvency check and Trustless Work Escrow
            lock to populate this organization&apos;s ledger.
          </p>
          <Link
            href="/employer"
            className="inline-flex items-center gap-2 rounded-lg bg-acid px-3.5 py-2 text-[13px] font-semibold text-black"
          >
            Start Payroll Run <ArrowRight size={14} />
          </Link>
        </section>
      ) : null}

      {data && data.batches.length > 0 ? (
        <section className="overflow-x-auto rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.02),transparent_42%),#0e1014]">
          <table className="w-full min-w-[900px] border-collapse" aria-label="Confidential batch ledger">
            <thead>
              <tr>
                <th className="border-b border-white/[0.08] bg-white/[0.025] px-4 py-3 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Batch</th>
                <th className="border-b border-white/[0.08] bg-white/[0.025] px-4 py-3 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Status</th>
                <th className="border-b border-white/[0.08] bg-white/[0.025] px-4 py-3 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Total USDC</th>
                <th className="border-b border-white/[0.08] bg-white/[0.025] px-4 py-3 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Claim progress</th>
                <th className="border-b border-white/[0.08] bg-white/[0.025] px-4 py-3 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Fystack lifecycle</th>
                <th className="border-b border-white/[0.08] bg-white/[0.025] px-4 py-3 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.batches.map((batch) => (
                <tr key={batch.batchId}>
                  <td className="border-b border-white/[0.08] px-4 py-3 align-top">
                    <div className="font-mono text-[11.5px] text-ink">{batch.batchId}</div>
                    <div className="mt-0.5 text-[10.5px] text-dim">{formatTimestamp(batch.createdAt)}</div>
                    <div className="mt-0.5 font-mono text-[9.5px] text-dim">
                      root {batch.merkleRootHex.slice(0, 12)}…{batch.merkleRootHex.slice(-6)}
                    </div>
                  </td>
                  <td className="border-b border-white/[0.08] px-4 py-3 align-top">
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase ${
                        batch.status === "locked"
                          ? "border-emerald-glow/25 bg-emerald-glow/[0.08] text-emerald-200"
                          : batch.status === "expired" || batch.status === "cancelled"
                            ? "border-red-glow/25 bg-red-glow/[0.08] text-red-200"
                            : "border-amber-glow/25 bg-amber-glow/[0.08] text-amber-100"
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
                  <td className="border-b border-white/[0.08] px-4 py-3 align-top">
                    <div className="font-medium text-ink">{formatUsdcHeadline(batch.totalUsdcStroops)}</div>
                    <div className="font-mono text-[10px] text-dim">{formatStroopsExact(batch.totalUsdcStroops)}</div>
                    <div className="font-mono text-[9.5px] text-dim">{batch.totalUsdcStroops} stroops</div>
                  </td>
                  <td className="border-b border-white/[0.08] px-4 py-3 align-top">
                    <div className="font-mono text-[11.5px] text-ink">
                      {batch.progress.claimedCount} / {batch.progress.totalClaims}
                    </div>
                    <div className="mt-1.5 h-1.5 w-[120px] overflow-hidden rounded-full bg-white/[0.07]">
                      <div
                        className="h-full rounded-full bg-[linear-gradient(90deg,#39e6a2,#9df3d4)]"
                        style={{ width: `${Math.max(2, batch.progress.percent)}%` }}
                      />
                    </div>
                    <div className="mt-0.5 text-[10px] text-dim">{batch.progress.percent.toFixed(1)}%</div>
                  </td>
                  <td className="border-b border-white/[0.08] px-4 py-3 align-top">
                    {batch.fystack ? (
                      <>
                        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[9.5px] uppercase text-muted">
                          {batch.fystack.status}
                        </span>
                        <div className="mt-1 font-mono text-[10px] text-dim">{batch.fystack.transferId}</div>
                      </>
                    ) : (
                      <span className="text-[11.5px] text-dim">—</span>
                    )}
                  </td>
                  <td className="border-b border-white/[0.08] px-4 py-3 align-top">
                    <div className="flex flex-col gap-1.5">
                      <Link
                        href={`/dashboard/batches/${batch.batchId}`}
                        className="text-[12px] text-acid hover:underline"
                      >
                        Open Batch Detail →
                      </Link>
                      {batch.status === "locked" ? (
                        <Link
                          href={`/dashboard/privacy?batchId=${encodeURIComponent(batch.batchId)}`}
                          className="text-[12px] text-muted hover:text-ink hover:underline"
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
