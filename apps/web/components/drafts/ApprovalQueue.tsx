"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { PayrollDraftSchema, PayrollDraftListResponseSchema } from "@/lib/drafts/schema";
import type { PayrollDraft } from "@/lib/drafts/schema";
import { SessionResponseSchema } from "@/lib/auth/schema";
import { isApproverRole, isMakerRole, roleLabel } from "@/lib/auth/roles";
import type { UserRole } from "@/lib/auth/roles";
import { formatStroopsExact, formatTimestamp, formatUsdcHeadline } from "@/lib/design-system/format";
import { ui } from "@/lib/ui";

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

function statusClass(status: PayrollDraft["status"]): string {
  switch (status) {
    case "approved":
    case "locked":
      return ui.badgeOk;
    case "rejected":
      return ui.badgeError;
    case "submitted":
      return ui.badgeWarn;
    default:
      return ui.badge;
  }
}

export default function ApprovalQueue() {
  const [drafts, setDrafts] = useState<PayrollDraft[]>([]);
  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [lockedBatch, setLockedBatch] = useState<{ batchId: string; draftId: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const [draftsResponse, sessionResponse] = await Promise.all([
        fetch("/api/drafts"),
        fetch("/api/auth/session"),
      ]);
      const draftsPayload: unknown = await draftsResponse.json();
      if (!draftsResponse.ok) {
        setError(extractError(draftsPayload, `Draft list failed with HTTP ${draftsResponse.status}`));
        return;
      }
      const parsedDrafts = PayrollDraftListResponseSchema.safeParse(draftsPayload);
      if (!parsedDrafts.success) {
        setError("Payroll draft list failed schema validation");
        return;
      }
      setDrafts(parsedDrafts.data.drafts);
      if (sessionResponse.ok) {
        const parsedSession = SessionResponseSchema.safeParse(await sessionResponse.json());
        if (parsedSession.success) {
          setRole(parsedSession.data.activeOrgRole ?? null);
        }
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading approval queue");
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

  const canApprove = role ? isApproverRole(role) : false;
  const canDraft = role ? isMakerRole(role) : false;
  const submitted = useMemo(
    () => drafts.filter((draft) => draft.status === "submitted"),
    [drafts],
  );
  const approved = useMemo(
    () => drafts.filter((draft) => draft.status === "approved"),
    [drafts],
  );
  const history = useMemo(
    () =>
      drafts.filter(
        (draft) =>
          draft.status === "draft" ||
          draft.status === "rejected" ||
          draft.status === "locked" ||
          (draft.status === "approved" && draft.approvalValid === false),
      ),
    [drafts],
  );

  async function handleSubmit(draftId: string) {
    setBusyId(draftId);
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch(`/api/drafts/${encodeURIComponent(draftId)}/submit`, {
        method: "POST",
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(extractError(payload, `Submit failed with HTTP ${response.status}`));
        return;
      }
      const parsed = PayrollDraftSchema.safeParse(payload);
      setFeedback(
        parsed.success
          ? `Submitted draft ${draftId} for approval (${parsed.data.totalUsdc} USDC)`
          : `Submitted draft ${draftId}`,
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error submitting draft");
    } finally {
      setBusyId(null);
    }
  }

  async function handleApprove(draftId: string) {
    setBusyId(draftId);
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch(`/api/drafts/${encodeURIComponent(draftId)}/approve`, {
        method: "POST",
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(extractError(payload, `Approval failed with HTTP ${response.status}`));
        return;
      }
      setFeedback(`Approved draft ${draftId}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error approving draft");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(draftId: string) {
    const reason = (rejectReasons[draftId] ?? "").trim();
    if (reason === "") {
      setError("A rejection reason is required");
      return;
    }
    setBusyId(draftId);
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch(`/api/drafts/${encodeURIComponent(draftId)}/reject`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(extractError(payload, `Rejection failed with HTTP ${response.status}`));
        return;
      }
      setFeedback(`Rejected draft ${draftId}`);
      setRejectReasons((current) => ({ ...current, [draftId]: "" }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error rejecting draft");
    } finally {
      setBusyId(null);
    }
  }

  async function handleLock(draftId: string) {
    setBusyId(draftId);
    setError(null);
    setFeedback(null);
    setLockedBatch(null);
    try {
      const response = await fetch(`/api/drafts/${encodeURIComponent(draftId)}/lock`, {
        method: "POST",
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(extractError(payload, `Lock failed with HTTP ${response.status}`));
        await load();
        return;
      }
      let batchId = "";
      if (
        typeof payload === "object" &&
        payload !== null &&
        "batch" in payload &&
        typeof payload.batch === "object" &&
        payload.batch !== null &&
        "batchId" in payload.batch &&
        typeof payload.batch.batchId === "string"
      ) {
        batchId = payload.batch.batchId;
      }
      setLockedBatch({ batchId, draftId });
      setFeedback(`Locked draft ${draftId} as batch ${batchId}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error locking draft");
    } finally {
      setBusyId(null);
    }
  }

  function renderDraftCard(draft: PayrollDraft, mode: "submitted" | "approved" | "history") {
    return (
      <article
        key={draft.id}
        data-testid={`draft-card-${draft.id}`}
        className="rounded-[13px] border border-white/[0.08] bg-white/[0.02] p-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11.5px] text-ink">{draft.id}</span>
              <span className={statusClass(draft.status)}>{draft.status}</span>
              <span className={ui.chip}>{draft.source}</span>
              {!draft.approvalValid && draft.approvedContentHash ? (
                <span className={ui.badgeError}>Approval invalidated</span>
              ) : null}
            </div>
            <div className="mt-1 text-[11px] text-dim">
              Drafted by {draft.draftedBy.name} ({draft.draftedBy.email}) ·{" "}
              {formatTimestamp(draft.createdAt)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[20px] font-semibold tracking-[-0.04em] tabular-nums text-ink">
              {formatUsdcHeadline(draft.totalUsdcStroops)}
            </div>
            <div className="font-mono text-[10px] text-dim">
              {formatStroopsExact(draft.totalUsdcStroops)} · {draft.totalUsdcStroops} stroops
            </div>
          </div>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.02] px-3 py-2">
            <div className="font-mono text-[9px] uppercase tracking-[0.07em] text-dim">Currencies</div>
            <div className="mt-0.5 font-mono text-[11.5px] text-ink" data-testid="draft-currencies">
              {draft.currencies.length > 0 ? draft.currencies.join(", ") : "—"}
            </div>
          </div>
          <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.02] px-3 py-2">
            <div className="font-mono text-[9px] uppercase tracking-[0.07em] text-dim">FX quote age</div>
            <div className="mt-0.5 font-mono text-[11.5px] text-ink" data-testid="draft-fx-age">
              {draft.fxQuoteAgeSeconds === null ? "Not priced" : `${draft.fxQuoteAgeSeconds}s old`}
            </div>
          </div>
          <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.02] px-3 py-2">
            <div className="font-mono text-[9px] uppercase tracking-[0.07em] text-dim">Solvency result</div>
            <div className="mt-0.5 font-mono text-[11.5px] text-ink" data-testid="draft-solvency">
              {draft.solvencyBalanced === null
                ? "Not priced"
                : draft.solvencyBalanced
                  ? "100% balanced"
                  : "Mismatch"}
            </div>
          </div>
          <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.02] px-3 py-2">
            <div className="font-mono text-[9px] uppercase tracking-[0.07em] text-dim">Audit anomalies</div>
            <div className="mt-0.5 font-mono text-[11.5px] text-ink" data-testid="draft-anomalies">
              {draft.auditSummary.errorCount} errors · {draft.auditSummary.warningCount} warnings
            </div>
          </div>
        </div>

        {draft.taxSummary ? (
          <div
            data-testid="draft-tax-summary"
            className="mt-3 rounded-[11px] border border-amber-glow/25 bg-amber-glow/[0.06] px-3 py-2.5 text-[11.5px] text-amber-100"
          >
            <div className="font-mono text-[9.5px] uppercase tracking-[0.07em]">
              PPh 21 estimate only · off-chain tax liability · not filed or remitted
            </div>
            <div className="mt-1.5 grid gap-2 sm:grid-cols-3">
              <div>
                <span className="text-dim">Gross (local): </span>
                <span className="font-mono">{draft.taxSummary.totalGrossLocalAmount}</span>
              </div>
              <div>
                <span className="text-dim">Estimated PPh 21 withheld: </span>
                <span className="font-mono">{draft.taxSummary.totalWithheldLocalAmount}</span>
              </div>
              <div>
                <span className="text-dim">Net → Payout Leaves: </span>
                <span className="font-mono">{draft.taxSummary.totalNetLocalAmount}</span>
              </div>
            </div>
            <div className="mt-1.5 text-[10.5px] text-muted">
              Basis: {draft.taxSummary.basis} · Source: {draft.taxSummary.source}
            </div>
          </div>
        ) : null}

        <div className="mt-3 overflow-x-auto rounded-[10px] border border-white/[0.07]">
          <table className="w-full min-w-[560px] border-collapse text-[11.5px]">
            <thead>
              <tr>
                <th className="border-b border-white/[0.07] bg-white/[0.02] px-2.5 py-1.5 text-left font-mono text-[9px] uppercase tracking-[0.06em] text-dim">Item</th>
                <th className="border-b border-white/[0.07] bg-white/[0.02] px-2.5 py-1.5 text-left font-mono text-[9px] uppercase tracking-[0.06em] text-dim">Recipient</th>
                <th className="border-b border-white/[0.07] bg-white/[0.02] px-2.5 py-1.5 text-left font-mono text-[9px] uppercase tracking-[0.06em] text-dim">
                  {draft.taxSummary ? "Gross" : "Local"}
                </th>
                {draft.taxSummary ? (
                  <>
                    <th className="border-b border-white/[0.07] bg-white/[0.02] px-2.5 py-1.5 text-left font-mono text-[9px] uppercase tracking-[0.06em] text-dim">
                      Est. PPh 21
                    </th>
                    <th className="border-b border-white/[0.07] bg-white/[0.02] px-2.5 py-1.5 text-left font-mono text-[9px] uppercase tracking-[0.06em] text-dim">
                      Net → Leaf
                    </th>
                  </>
                ) : null}
                <th className="border-b border-white/[0.07] bg-white/[0.02] px-2.5 py-1.5 text-left font-mono text-[9px] uppercase tracking-[0.06em] text-dim">KYC</th>
              </tr>
            </thead>
            <tbody>
              {draft.items.map((item) => {
                const taxEntry = draft.taxSummary?.payees.find(
                  (entry) => entry.itemId === item.id,
                );
                return (
                  <tr key={`${draft.id}-${item.id}`}>
                    <td className="border-b border-white/[0.06] px-2.5 py-1.5 font-mono text-ink">{item.id}</td>
                    <td className="border-b border-white/[0.06] px-2.5 py-1.5 text-ink">
                      {item.recipientLabel}
                      {taxEntry ? (
                        <div className="mt-0.5 font-mono text-[9px] text-dim">
                          {taxEntry.category} · estimate only
                        </div>
                      ) : null}
                    </td>
                    {draft.taxSummary ? (
                      <>
                        <td className="border-b border-white/[0.06] px-2.5 py-1.5 font-mono text-ink">
                          {taxEntry?.grossLocalAmount ?? item.grossLocalAmount ?? item.localAmount}{" "}
                          {item.localCurrency}
                        </td>
                        <td className="border-b border-white/[0.06] px-2.5 py-1.5 font-mono text-amber-100">
                          {taxEntry?.withheldLocalAmount ?? item.taxWithheldLocalAmount ?? "0.00"}
                        </td>
                        <td className="border-b border-white/[0.06] px-2.5 py-1.5 font-mono text-emerald-200">
                          {taxEntry?.netLocalAmount ?? item.localAmount} {item.localCurrency}
                        </td>
                      </>
                    ) : (
                      <td className="border-b border-white/[0.06] px-2.5 py-1.5 font-mono text-ink">
                        {item.localAmount} {item.localCurrency}
                      </td>
                    )}
                    <td className="border-b border-white/[0.06] px-2.5 py-1.5">
                      <span className={item.kycVerified ? ui.badgeOk : ui.badgeError}>
                        {item.kycVerified ? "verified" : "missing"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {draft.rejectionReason ? (
          <p className="mb-0 mt-2 text-[11.5px] text-red-200">Rejection reason: {draft.rejectionReason}</p>
        ) : null}
        {draft.approver ? (
          <p className="mb-0 mt-2 font-mono text-[10.5px] text-dim">
            Approver: {draft.approver.email} · approved {draft.approvedAt ? formatTimestamp(draft.approvedAt) : "—"}
          </p>
        ) : null}
        {draft.batchId ? (
          <p className="mb-0 mt-2 text-[11.5px] text-emerald-200">
            Locked batch:{" "}
            <Link href={`/dashboard/batches/${encodeURIComponent(draft.batchId)}`} className={ui.explorerLink}>
              {draft.batchId}
            </Link>
          </p>
        ) : null}

        {mode === "submitted" ? (
          <div className="mt-3 flex flex-wrap items-end gap-2">
            {canApprove ? (
              <>
                <button
                  type="button"
                  className={ui.btnAccent}
                  disabled={busyId === draft.id}
                  onClick={() => void handleApprove(draft.id)}
                  data-testid={`approve-${draft.id}`}
                >
                  <CheckCircle2 size={14} /> Approve draft
                </button>
                <input
                  aria-label={`Rejection reason for ${draft.id}`}
                  className={`${ui.input} max-w-[260px]`}
                  value={rejectReasons[draft.id] ?? ""}
                  onChange={(event) =>
                    setRejectReasons((current) => ({
                      ...current,
                      [draft.id]: event.target.value,
                    }))
                  }
                  placeholder="Rejection reason (required)"
                />
                <button
                  type="button"
                  className={ui.btnDanger}
                  disabled={busyId === draft.id}
                  onClick={() => void handleReject(draft.id)}
                  data-testid={`reject-${draft.id}`}
                >
                  <XCircle size={14} /> Reject
                </button>
              </>
            ) : (
              <span className="text-[11.5px] text-dim">
                {role === "compliance_auditor"
                  ? "Read-only auditor view — approval actions are restricted."
                  : "Waiting for an MPC Approver (checker) to review."}
              </span>
            )}
          </div>
        ) : null}

        {mode === "approved" ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {canApprove ? (
              <button
                type="button"
                className={ui.btnAccent}
                disabled={busyId === draft.id}
                onClick={() => void handleLock(draft.id)}
                data-testid={`lock-${draft.id}`}
              >
                <LockKeyhole size={14} /> Lock Batch Escrow
              </button>
            ) : (
              <span className="text-[11.5px] text-dim">
                Only an MPC Approver (checker) can lock this approved draft.
              </span>
            )}
          </div>
        ) : null}

        {mode === "history" && canDraft && draft.status === "draft" ? (
          <div className="mt-3">
            <button
              type="button"
              className={ui.btnSecondary}
              disabled={busyId === draft.id}
              onClick={() => void handleSubmit(draft.id)}
              data-testid={`submit-${draft.id}`}
            >
              <ArrowRight size={14} /> Submit for approval
            </button>
          </div>
        ) : null}
        {mode === "history" && canDraft && draft.status === "rejected" ? (
          <div className="mt-3">
            <button
              type="button"
              className={ui.btnSecondary}
              disabled={busyId === draft.id}
              onClick={() => void handleSubmit(draft.id)}
              data-testid={`resubmit-${draft.id}`}
            >
              <RefreshCw size={14} /> Resubmit for approval
            </button>
          </div>
        ) : null}
      </article>
    );
  }

  return (
    <main
      data-ready={!loading ? "true" : "false"}
      className="mx-auto max-w-[1320px] px-4 pb-16 pt-7 sm:px-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 font-mono text-[10.5px] uppercase tracking-[0.12em] text-acid">
            Maker/Checker approval queue · Payroll Draft lifecycle
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[620] leading-[1.02] tracking-[-0.05em]">
            Approvals &amp; Payroll Drafts
          </h1>
          <p className="m-0 max-w-[720px] text-[13.5px] text-muted">
            Finance Admin (maker) drafts and submits; a different MPC Approver (checker) approves or
            rejects; only a checker can lock an approved draft whose content hash still matches.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {role ? <span className={ui.chipAccent}>{roleLabel(role)}</span> : null}
          <span className={ui.chip}>{submitted.length} awaiting approval</span>
          <span className={ui.chip}>{approved.length} ready to lock</span>
        </div>
      </div>

      {error ? (
        <p role="alert" className={`${ui.alertBase} ${ui.alertError} mb-4 mt-0`}>
          {error}
        </p>
      ) : null}
      {feedback ? (
        <p role="status" className={`${ui.alertBase} ${ui.alertSuccess} mb-4 mt-0`}>
          {feedback}
        </p>
      ) : null}
      {lockedBatch ? (
        <div className="mb-4 rounded-[12px] border border-emerald-glow/25 bg-emerald-glow/[0.08] px-4 py-3 text-[12.5px] text-emerald-100">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck size={15} /> Draft <span className="font-mono">{lockedBatch.draftId}</span> locked as
            batch <span className="font-mono">{lockedBatch.batchId}</span>
          </div>
          <Link
            href={`/dashboard/batches/${encodeURIComponent(lockedBatch.batchId)}`}
            className="mt-1 inline-flex items-center gap-1 text-acid hover:underline"
          >
            Open batch detail <ExternalLink size={12} />
          </Link>
        </div>
      ) : null}

      <section className={ui.card} aria-labelledby="submitted-heading">
        <div className={ui.sectionHead}>
          <div className={ui.sectionHeadLeft}>
            <span className={ui.stepIndex}>
              <Clock size={14} />
            </span>
            <div>
              <h2 id="submitted-heading" className={ui.stepTitle}>
                Submitted Drafts Awaiting Approval
              </h2>
              <p className={ui.stepDesc}>
                Totals, currencies, FX quote age, solvency result and anomaly counts are shown per draft.
              </p>
            </div>
          </div>
        </div>
        {loading ? <p className="text-[12.5px] text-muted">Loading approval queue…</p> : null}
        {!loading && submitted.length === 0 ? (
          <p className="m-0 rounded-[12px] border border-dashed border-white/15 p-5 text-center text-[12.5px] text-muted">
            No submitted drafts waiting for approval.
          </p>
        ) : (
          <div className="grid gap-3">{submitted.map((draft) => renderDraftCard(draft, "submitted"))}</div>
        )}
      </section>

      <section className={`${ui.card} mt-4`} aria-labelledby="approved-heading">
        <div className={ui.sectionHead}>
          <div className={ui.sectionHeadLeft}>
            <span className={ui.stepIndex}>
              <LockKeyhole size={14} />
            </span>
            <div>
              <h2 id="approved-heading" className={ui.stepTitle}>
                Approved Drafts Ready to Lock
              </h2>
              <p className={ui.stepDesc}>
                Locking re-prices through Reflector and fails if contents changed after approval.
              </p>
            </div>
          </div>
        </div>
        {approved.length === 0 ? (
          <p className="m-0 rounded-[12px] border border-dashed border-white/15 p-5 text-center text-[12.5px] text-muted">
            No approved drafts ready to lock.
          </p>
        ) : (
          <div className="grid gap-3">{approved.map((draft) => renderDraftCard(draft, "approved"))}</div>
        )}
      </section>

      <section className={`${ui.card} mt-4`} aria-labelledby="history-heading">
        <div className={ui.sectionHead}>
          <div className={ui.sectionHeadLeft}>
            <span className={ui.stepIndex}>≡</span>
            <div>
              <h2 id="history-heading" className={ui.stepTitle}>
                Drafts &amp; State History
              </h2>
              <p className={ui.stepDesc}>
                Draft, rejected, locked and invalidated approval records for this organization.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard/payees" className={ui.btnSmallSecondary}>
              Payee Directory
            </Link>
            <Link href="/employer" className={ui.btnSmallSecondary}>
              New payroll draft
            </Link>
          </div>
        </div>
        {history.length === 0 ? (
          <p className="m-0 rounded-[12px] border border-dashed border-white/15 p-5 text-center text-[12.5px] text-muted">
            No other payroll drafts yet.
          </p>
        ) : (
          <div className="grid gap-3">{history.map((draft) => renderDraftCard(draft, "history"))}</div>
        )}
      </section>
    </main>
  );
}
