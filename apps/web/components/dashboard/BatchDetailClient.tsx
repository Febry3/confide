"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  RefreshCw,
  ShieldCheck,
} from "@/components/design-system/icon-compat";
import { ManagedBatchDetailSchema } from "@/lib/dashboard/schema";
import type { ManagedBatchDetail } from "@/lib/dashboard/schema";
import {
  formatStroopsExact,
  formatTimestamp,
  formatUsdcHeadline,
  stellarExpertContractUrl,
} from "@/lib/design-system/format";
import { toast } from "@/components/design-system/sonner";
import { ui } from "@/lib/ds-ui";
import {
  PageSkeleton,
  PanelRowsSkeleton,
  StatsCardsSkeleton,
} from "@/components/design-system/page-skeletons";

export default function BatchDetailClient({ batchId }: { batchId: string }) {
  const [detail, setDetail] = useState<ManagedBatchDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedInvoice, setCopiedInvoice] = useState<string | null>(null);
  const [claimEmails, setClaimEmails] = useState<Record<string, string>>({});
  const [emailBusy, setEmailBusy] = useState<string | null>(null);
  const [reminderBusy, setReminderBusy] = useState<string | null>(null);
  const [expiryInput, setExpiryInput] = useState("");
  const [expiryBusy, setExpiryBusy] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/dashboard/batches/${encodeURIComponent(batchId)}`);
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "object" &&
          payload.error !== null &&
          "message" in payload.error &&
          typeof payload.error.message === "string"
            ? payload.error.message
            : `Batch detail failed with HTTP ${response.status}`;
        toast.error(message);
        return;
      }
      const parsed = ManagedBatchDetailSchema.safeParse(payload);
      if (!parsed.success) {
        toast.error("Batch detail failed schema validation");
        return;
      }
      setDetail(parsed.data);
      setClaimEmails((current) => {
        const next = { ...current };
        for (const claim of parsed.data.claims) {
          if (!next[claim.invoiceId]) {
            next[claim.invoiceId] = claim.recipientEmail ?? "";
          }
        }
        return next;
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error loading batch detail");
    } finally {
      setLoading(false);
    }
  }, [batchId]);

  useEffect(() => {
    void load();
    const handler = () => {
      setLoading(true);
      void load();
    };
    window.addEventListener("confide:org-switch", handler);
    return () => window.removeEventListener("confide:org-switch", handler);
  }, [load]);

  async function handleRefreshFunding() {
    if (!detail || refreshing) return;
    setRefreshing(true);
    try {
      const response = await fetch(
        `/api/batches/${encodeURIComponent(detail.batchId)}/funding/refresh`,
        { method: "POST" },
      );
      const payload: unknown = await response.json();
      if (!response.ok && response.status !== 202) {
        const message =
          typeof payload === "object" &&
            payload !== null &&
            "error" in payload &&
            typeof payload.error === "object" &&
            payload.error !== null &&
            "message" in payload.error &&
            typeof payload.error.message === "string"
            ? payload.error.message
            : `Funding refresh failed with HTTP ${response.status}`;
        toast.error(message);
        await load();
        return;
      }
      await load();
      toast.success("Fystack transfer status refreshed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error refreshing Fystack transfer");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleCopy(invoiceId: string, link: string) {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // Clipboard may be unavailable in headless environments; still show feedback.
    }
    setCopiedInvoice(invoiceId);
  }

  async function handleSaveContacts() {
    if (!detail) return;
    setEmailBusy("save");
    try {
      const contacts = detail.claims
        .map((claim) => ({
          invoiceId: claim.invoiceId,
          email: (claimEmails[claim.invoiceId] ?? "").trim(),
        }))
        .filter((contact) => contact.email.length > 0);
      if (contacts.length === 0) {
        toast.error("Enter at least one contractor email address before saving");
        return;
      }
      const response = await fetch(`/api/batches/${encodeURIComponent(detail.batchId)}/contacts`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ contacts }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "object" &&
          payload.error !== null &&
          "message" in payload.error &&
          typeof payload.error.message === "string"
            ? payload.error.message
            : `Saving contractor emails failed with HTTP ${response.status}`;
        toast.error(message);
        return;
      }
      const parsed = ManagedBatchDetailSchema.safeParse(payload);
      if (parsed.success) {
        setDetail(parsed.data);
      } else {
        await load();
      }
      toast.success(`Saved ${contacts.length} contractor email address${contacts.length === 1 ? "" : "es"}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error saving contractor emails");
    } finally {
      setEmailBusy(null);
    }
  }

  async function handleSendClaimEmail(claim: ManagedBatchDetail["claims"][number]) {
    if (!detail) return;
    const email = (claimEmails[claim.invoiceId] ?? "").trim();
    if (email === "") {
      toast.error(`Enter a recipient email for ${claim.invoiceId} before sending`);
      return;
    }
    setEmailBusy(claim.invoiceId);
    try {
      const response = await fetch("/api/emails/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          batchId: detail.batchId,
          invoiceId: claim.invoiceId,
          recipientEmail: email,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "object" &&
          payload.error !== null &&
          "message" in payload.error &&
          typeof payload.error.message === "string"
            ? payload.error.message
            : `Claim email dispatch failed with HTTP ${response.status}`;
        toast.error(message);
        return;
      }
      const status =
        typeof payload === "object" &&
        payload !== null &&
        "status" in payload &&
        typeof payload.status === "string"
          ? payload.status
          : "sent";
      toast.success(`Claim email ${status} to ${email} for ${claim.invoiceId}`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error dispatching claim email");
    } finally {
      setEmailBusy(null);
    }
  }

  async function handleSendReminder(claim: ManagedBatchDetail["claims"][number]) {
    if (!detail) return;
    const email = (claimEmails[claim.invoiceId] ?? claim.recipientEmail ?? "").trim();
    if (email === "") {
      toast.error(`Enter a recipient email for ${claim.invoiceId} before sending a reminder`);
      return;
    }
    setReminderBusy(claim.invoiceId);
    try {
      const response = await fetch(
        `/api/batches/${encodeURIComponent(detail.batchId)}/reminders`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ invoiceId: claim.invoiceId, recipientEmail: email }),
        },
      );
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof payload === "object" &&
            payload !== null &&
            "error" in payload &&
            typeof payload.error === "object" &&
            payload.error !== null &&
            "message" in payload.error &&
            typeof payload.error.message === "string"
            ? payload.error.message
            : `Reminder failed with HTTP ${response.status}`;
        toast.error(message);
        return;
      }
      const count =
        typeof payload === "object" &&
        payload !== null &&
        "count" in payload &&
        typeof payload.count === "number"
          ? payload.count
          : 1;
      toast.success(`Sent ${count} reminder for ${claim.invoiceId} to ${email}`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error sending reminder");
    } finally {
      setReminderBusy(null);
    }
  }

  async function handleSendAllReminders() {
    if (!detail) return;
    const unclaimed = detail.claims.filter((claim) => !claim.claimed);
    if (unclaimed.length === 0) {
      toast.error("All claims in this batch are already claimed");
      return;
    }
    const contacts = unclaimed.map((claim) => ({
      invoiceId: claim.invoiceId,
      email: (claimEmails[claim.invoiceId] ?? claim.recipientEmail ?? "").trim(),
    }));
    if (contacts.some((contact) => contact.email === "")) {
      toast.error("Enter a recipient email for every unclaimed contractor before sending reminders");
      return;
    }
    setReminderBusy("all");
    try {
      const response = await fetch(
        `/api/batches/${encodeURIComponent(detail.batchId)}/reminders`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ all: true, contacts }),
        },
      );
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof payload === "object" &&
            payload !== null &&
            "error" in payload &&
            typeof payload.error === "object" &&
            payload.error !== null &&
            "message" in payload.error &&
            typeof payload.error.message === "string"
            ? payload.error.message
            : `Reminder dispatch failed with HTTP ${response.status}`;
        toast.error(message);
        return;
      }
      const count =
        typeof payload === "object" &&
        payload !== null &&
        "count" in payload &&
        typeof payload.count === "number"
          ? payload.count
          : 0;
      const skipped =
        typeof payload === "object" &&
        payload !== null &&
        "skipped" in payload &&
        typeof payload.skipped === "number"
          ? payload.skipped
          : 0;
      toast.success(
        `Sent ${count} reminder(s) to unclaimed contractors${skipped > 0 ? ` · ${skipped} skipped (cap reached or already claimed)` : ""}`,
      );
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error sending reminders");
    } finally {
      setReminderBusy(null);
    }
  }

  async function handleSaveExpiry(clear: boolean) {
    if (!detail) return;
    let expiresAt: string | null = null;
    if (!clear) {
      if (expiryInput.trim() === "") {
        toast.error("Choose an expiry date and time first");
        return;
      }
      const parsedDate = new Date(expiryInput);
      if (Number.isNaN(parsedDate.getTime())) {
        toast.error("Expiry date is invalid");
        return;
      }
      expiresAt = parsedDate.toISOString();
    }
    setExpiryBusy(true);
    try {
      const response = await fetch(
        `/api/batches/${encodeURIComponent(detail.batchId)}/expiry`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ expiresAt }),
        },
      );
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof payload === "object" &&
            payload !== null &&
            "error" in payload &&
            typeof payload.error === "object" &&
            payload.error !== null &&
            "message" in payload.error &&
            typeof payload.error.message === "string"
            ? payload.error.message
            : `Expiry update failed with HTTP ${response.status}`;
        toast.error(message);
        return;
      }
      const parsed = ManagedBatchDetailSchema.safeParse(payload);
      if (!parsed.success) {
        toast.error("Batch expiry response failed schema validation");
        return;
      }
      setDetail(parsed.data);
      toast.success(expiresAt ? `Batch expiry set to ${expiresAt}` : "Batch expiry cleared");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error updating batch expiry");
    } finally {
      setExpiryBusy(false);
    }
  }

  async function handleCancelExpiredBatch() {
    if (!detail) return;
    setCancelBusy(true);
    try {
      const response = await fetch(
        `/api/batches/${encodeURIComponent(detail.batchId)}/cancel`,
        { method: "POST" },
      );
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof payload === "object" &&
            payload !== null &&
            "error" in payload &&
            typeof payload.error === "object" &&
            payload.error !== null &&
            "message" in payload.error &&
            typeof payload.error.message === "string"
            ? payload.error.message
            : `Batch cancellation failed with HTTP ${response.status}`;
        toast.error(message);
        await load();
        return;
      }
      const parsed = ManagedBatchDetailSchema.safeParse(payload);
      if (!parsed.success) {
        toast.error("Batch cancellation response failed schema validation");
        return;
      }
      setDetail(parsed.data);
      toast.success(
        `Batch ${detail.batchId} cancelled on-chain; unclaimed escrow refund status: ${parsed.data.refundStatus}`,
      );
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error cancelling expired batch");
    } finally {
      setCancelBusy(false);
    }
  }

  async function handleDispatchAllClaimEmails() {
    if (!detail) return;
    const contacts = detail.claims.map((claim) => ({
      invoiceId: claim.invoiceId,
      email: (claimEmails[claim.invoiceId] ?? "").trim(),
    }));
    if (contacts.some((contact) => contact.email === "")) {
      toast.error("Enter a recipient email for every contractor before dispatching claim emails");
      return;
    }
    setEmailBusy("all");
    try {
      const response = await fetch("/api/emails/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          batchId: detail.batchId,
          dispatchAll: true,
          contacts,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "object" &&
          payload.error !== null &&
          "message" in payload.error &&
          typeof payload.error.message === "string"
            ? payload.error.message
            : `Bulk claim email dispatch failed with HTTP ${response.status}`;
        toast.error(message);
        return;
      }
      const count =
        typeof payload === "object" &&
        payload !== null &&
        "count" in payload &&
        typeof payload.count === "number"
          ? payload.count
          : detail.claims.length;
      toast.success(`Dispatched ${count} Confidential Payout Claim Emails`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error dispatching claim emails");
    } finally {
      setEmailBusy(null);
    }
  }

  if (loading && !detail) {
    return (
      <PageSkeleton label="Loading batch detail" maxWidth="max-w-[1280px]" backLink>
        <StatsCardsSkeleton />
        <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <PanelRowsSkeleton rows={3} />
          <PanelRowsSkeleton rows={3} />
        </div>
      </PageSkeleton>
    );
  }

  if (!detail) {
    return (
      <main data-ready="true" className="mx-auto max-w-[1280px] px-4 pb-14 pt-7 sm:px-7">
        <Link href="/dashboard/batches" className="inline-flex items-center gap-1.5 text-[12.5px] text-ds-blue">
          <ArrowLeft size={14} /> Back to Batches &amp; Escrows
        </Link>
        <h1 className="mt-4 text-[28px] font-semibold tracking-[-0.04em]">Batch not found</h1>
        <p role="alert" className="mt-3 rounded-[12px] border border-ds-red/15 bg-ds-red-soft p-4 text-[13px] text-ds-red">
          "This batch is not available in the active organization."
        </p>
      </main>
    );
  }

  const pending = detail.status === "pending";
  const cancelled = detail.status === "cancelled";
  const expired = detail.status === "expired";
  const hasUnclaimed = detail.progress.claimedCount < detail.progress.totalClaims;
  const funding = detail.fystack;
  const transferPending =
    funding !== null &&
    !["EXECUTED", "FAILED", "CANCELLED"].includes(funding.status);

  return (
    <main
      data-ready="true"
      data-testid="batch-detail-ready"
      className="mx-auto max-w-[1280px] px-4 pb-16 pt-7 sm:px-7"
    >
      <Link href="/dashboard/batches" className="inline-flex items-center gap-1.5 text-[12.5px] text-ds-blue hover:underline">
        <ArrowLeft size={14} /> Back to Batches &amp; Escrows
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4 pb-5">
        <div>
          <p className="m-0 text-[10.5px] text-ds-blue">
            Batch Detail · {detail.orgId}
          </p>
          <h1 className="mb-2 mt-2 break-all text-[clamp(24px,3vw,36px)] font-[560] leading-[1.05] tracking-[-0.045em]">
            {detail.batchId}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <span
              data-testid="batch-lifecycle-status"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] ${
 cancelled || expired
 ? "border-ds-red/15 bg-ds-red-soft text-ds-red"
 : pending
 ? "border-ds-amber/15 bg-ds-amber-soft text-ds-amber"
 : "border-ds-green/15 bg-ds-green-soft text-ds-green"
 }`}
            >
              {pending || cancelled || expired ? <Clock size={12} /> : <CheckCircle2 size={12} />}
              {cancelled
                ? "Cancelled · refund tracked"
                : expired
                  ? "Expired · unclaimed leaves remain"
                  : pending
                    ? "Pending MPC approval"
                    : "Escrow funded & root committed"}
            </span>
            <span className="text-[10.5px] text-ds-faint">
              Created {formatTimestamp(detail.createdAt)}
            </span>
            {detail.expiresAt ? (
              <span className="text-[10.5px] text-ds-faint">
                Expires {formatTimestamp(detail.expiresAt)}
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/privacy"
            className="inline-flex items-center gap-2 rounded-[8px] border border-ds-line-strong/80 bg-ds-surface px-3.5 py-2 text-[12.5px] font-semibold text-ds-ink hover:bg-ds-surface-muted"
          >
            <ShieldCheck size={14} /> Privacy Explorer
          </Link>
          {!pending ? (
            <a
              href={`/api/batches/${encodeURIComponent(detail.batchId)}/attestation`}
              download
              className="inline-flex items-center gap-2 rounded-[8px] bg-ds-blue px-3.5 py-2 text-[12.5px] font-semibold text-white hover:brightness-105"
            >
              <Download size={14} /> Download Compliance Attestation JSON
            </a>
          ) : null}
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Batch summary">
        <div className="rounded-[12px] border border-ds-line bg-ds-surface p-4">
          <div className="text-[9.5px] text-ds-faint">
            Confidential USDC committed
          </div>
          <div className="mt-1.5 text-[24px] font-semibold tracking-[-0.04em] tabular-nums">
            {formatUsdcHeadline(detail.totalUsdcStroops)}
          </div>
          <div className="mt-1 text-[10px] text-ds-faint">
            {formatStroopsExact(detail.totalUsdcStroops)} · {detail.totalUsdcStroops} stroops
          </div>
        </div>
        <div className="rounded-[12px] border border-ds-line bg-ds-surface p-4" data-testid="batch-claim-progress">
          <div className="text-[9.5px] text-ds-faint">
            Live contractor claim progress
          </div>
          <div className="mt-1.5 text-[24px] font-semibold tracking-[-0.04em] tabular-nums">
            {detail.progress.claimedCount} / {detail.progress.totalClaims}
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ds-surface-muted">
            <div
              className="h-full rounded-full bg-ds-green"
              style={{ width: `${Math.max(2, detail.progress.percent)}%` }}
            />
          </div>
          <div className="mt-1 text-[10.5px] text-ds-faint">{detail.progress.percent.toFixed(1)}% claimed</div>
        </div>
        <div className="rounded-[12px] border border-ds-line bg-ds-surface p-4">
          <div className="text-[9.5px] text-ds-faint">
            Trustless Work Escrow
          </div>
          <div className="mt-1.5 break-all text-[11px] text-ds-ink">{detail.escrowContractId}</div>
          <a
            href={detail.escrowExplorerUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex items-center gap-1 text-[11.5px] text-ds-blue hover:underline"
          >
            View escrow funding on Stellar Explorer <ExternalLink size={11} />
          </a>
        </div>
        <div className="rounded-[12px] border border-ds-line bg-ds-surface p-4">
          <div className="text-[9.5px] text-ds-faint">
            ZK Payroll Verifier Contract
          </div>
          <div className="mt-1.5 break-all text-[11px] text-ds-ink">
            {detail.verifierContractId ?? "Committed after MPC funding executes"}
          </div>
          {detail.verifierContractId ? (
            <a
              href={stellarExpertContractUrl(detail.verifierContractId)}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-[11.5px] text-ds-blue hover:underline"
            >
              View verifier contract on Stellar Expert <ExternalLink size={11} />
            </a>
          ) : null}
        </div>
      </section>

      <section className="mt-4 rounded-[16px] border border-ds-line bg-ds-surface p-4 sm:p-5" aria-labelledby="funding-heading">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="m-0 text-[9.5px] text-ds-faint">
              Fystack Transfer Lifecycle
            </p>
            <h2 id="funding-heading" className="mb-1 mt-1 text-[17px] font-semibold tracking-[-0.03em]">
              Fystack MPC Funding Transfer
            </h2>
            <p className="m-0 text-[12px] text-ds-muted">
              Corporate MPC treasury → Trustless Work escrow · single aggregate lump sum · zero salaries
              or identities.
            </p>
          </div>
          {funding && transferPending ? (
            <button
              type="button"
              onClick={() => void handleRefreshFunding()}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-[8px] bg-ds-blue px-3.5 py-2 text-[12.5px] font-semibold text-white disabled:opacity-50"
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              {refreshing ? "Refreshing Fystack Transfer…" : "Refresh Fystack Transfer Status"}
            </button>
          ) : null}
        </div>
        {funding ? (
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5">
              <div className="text-[9.5px] text-ds-faint">Lifecycle status</div>
              <div className="mt-1 text-[11.5px] text-ds-ink" data-testid="batch-fystack-status">
                {funding.status}
              </div>
            </div>
            <div className="rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5">
              <div className="text-[9.5px] text-ds-faint">Fystack transfer ID</div>
              <div className="mt-1 break-all text-[11px] text-ds-ink" data-testid="batch-fystack-transfer-id">
                {funding.transferId}
              </div>
            </div>
            <div className="rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5">
              <div className="text-[9.5px] text-ds-faint">X-Idempotency-Key</div>
              <div className="mt-1 break-all text-[11px] text-ds-ink" data-testid="batch-fystack-idempotency-key">
                {funding.idempotencyKey}
              </div>
            </div>
            <div className="rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5">
              <div className="text-[9.5px] text-ds-faint">Aggregate funding total</div>
              <div className="mt-1 text-[12px] text-ds-ink">
                {formatUsdcHeadline(funding.amountStroops)}
                <div className="text-[10px] text-ds-faint">{funding.amountStroops} stroops</div>
              </div>
            </div>
          </div>
        ) : (
          <p className="m-0 mt-3 text-[12.5px] text-ds-muted">No Fystack transfer record is attached yet.</p>
        )}
        {funding?.explorerUrl ? (
          <a
            href={funding.explorerUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1 text-[12.5px] text-ds-blue hover:underline"
          >
            View Fystack MPC funding on Stellar Explorer <ExternalLink size={12} />
          </a>
        ) : null}
      </section>

      <section className="mt-4 rounded-[16px] border border-ds-line bg-ds-surface p-4 sm:p-5" aria-labelledby="root-heading">
        <h2 id="root-heading" className="m-0 text-[17px] font-semibold tracking-[-0.03em]">
          On-Chain Commitment &amp; Private Claim Links
        </h2>
        <p className="m-0 mt-1 text-[12px] text-ds-muted">
          Only the aggregate total, 32-byte Merkle root, escrow linkage and spent nullifiers reach the
          public ledger. Private Claim Links stay off-chain.
        </p>
        <div className="mt-3 grid gap-2.5 md:grid-cols-2">
          <div className="rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5">
            <div className="text-[9.5px] text-ds-faint">Merkle Root (32 bytes)</div>
            <div className="mt-1 break-all text-[11px] text-ds-ink" data-testid="batch-merkle-root">
              {detail.merkleRootHex}
            </div>
          </div>
          <div className="rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5">
            <div className="text-[9.5px] text-ds-faint">Escrow fund transaction</div>
            <div className="mt-1 break-all text-[11px] text-ds-ink">{detail.escrowFundTxHash}</div>
            {detail.commitExplorerUrl ? (
              <a
                href={detail.commitExplorerUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 text-[11.5px] text-ds-blue hover:underline"
              >
                View Merkle root commitment on Stellar Explorer <ExternalLink size={11} />
              </a>
            ) : null}
          </div>
        </div>

        {pending ? (
          <div className="mt-4 rounded-[10px] border border-ds-amber/15 bg-ds-amber-soft p-4 text-[12.5px] text-ds-amber">
            This batch is awaiting Fystack MPC policy approval. Merkle roots are only committed and Private
            Claim Links are only issued after the aggregate transfer status reaches EXECUTED.
          </div>
        ) : detail.claims.length === 0 ? (
          <p className="m-0 mt-4 text-[12.5px] text-ds-muted">No claims were issued for this batch.</p>
        ) : (
          <div className="mt-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5">
              <div className="text-[12px] text-ds-muted">
                Attach contractor emails and dispatch Private Claim Links without writing them on-chain.
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleSaveContacts()}
                  disabled={emailBusy !== null}
                  className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-3 py-1.5 text-[11.5px] font-semibold text-ds-ink hover:bg-ds-surface-muted disabled:opacity-50"
                >
                  {emailBusy === "save" ? "Saving emails…" : "Save Contractor Emails"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDispatchAllClaimEmails()}
                  disabled={emailBusy !== null}
                  className="inline-flex items-center gap-1.5 rounded-[10px] bg-ds-blue px-3 py-1.5 text-[11.5px] font-semibold text-white disabled:opacity-50"
                >
                  <RefreshCw size={12} className={emailBusy === "all" ? "animate-spin" : ""} />
                  {emailBusy === "all" ? "Dispatching claim emails…" : "Dispatch Claim Emails"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSendAllReminders()}
                  disabled={reminderBusy !== null}
                  data-testid="remind-all-unclaimed"
                  className="inline-flex items-center gap-1.5 rounded-[10px] border border-ds-amber/20 bg-ds-amber-soft px-3 py-1.5 text-[11.5px] font-semibold text-ds-amber disabled:opacity-50"
                >
                  {reminderBusy === "all" ? "Sending reminders…" : "Remind All Unclaimed"}
                </button>
                <Link
                  href="/dashboard/emails"
                  className="text-[11.5px] text-ds-blue hover:underline"
                >
                  Open Email Inbox Preview →
                </Link>
              </div>
            </div>
          <div className="overflow-x-auto rounded-[10px] border border-ds-line bg-ds-surface">
            <table className="w-full min-w-[1080px] border-collapse" aria-label="Private claim links">
              <thead>
                <tr>
                  <th className="border-b border-ds-line bg-ds-surface-soft px-3 py-2.5 text-left text-[9.5px] text-ds-faint">Invoice ID</th>
                  <th className="border-b border-ds-line bg-ds-surface-soft px-3 py-2.5 text-left text-[9.5px] text-ds-faint">Recipient &amp; Email</th>
                  <th className="border-b border-ds-line bg-ds-surface-soft px-3 py-2.5 text-left text-[9.5px] text-ds-faint">USDC</th>
                  <th className="border-b border-ds-line bg-ds-surface-soft px-3 py-2.5 text-left text-[9.5px] text-ds-faint">Private Claim Link</th>
                  <th className="border-b border-ds-line bg-ds-surface-soft px-3 py-2.5 text-left text-[9.5px] text-ds-faint">Status</th>
                  <th className="border-b border-ds-line bg-ds-surface-soft px-3 py-2.5 text-left text-[9.5px] text-ds-faint">Actions</th>
                </tr>
              </thead>
              <tbody>
                {detail.claims.map((claim) => (
                  <tr key={claim.invoiceId}>
                    <td className="border-b border-ds-line px-3 py-2.5 align-top text-[11px] text-ds-ink">
                      {claim.invoiceId}
                    </td>
                    <td className="border-b border-ds-line px-3 py-2.5 align-top text-[12px] text-ds-ink">
                      <div>{claim.recipientLabel}</div>
                      <input
                        type="email"
                        aria-label={`Email for ${claim.invoiceId}`}
                        value={claimEmails[claim.invoiceId] ?? ""}
                        onChange={(event) =>
                          setClaimEmails((current) => ({
                            ...current,
                            [claim.invoiceId]: event.target.value,
                          }))
                        }
                        placeholder="contractor@example.com"
                        className="mt-1.5 w-full min-w-[180px] rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2 py-1.5 text-[10.5px] text-ds-ink placeholder:text-ds-faint"
                      />
                    </td>
                    <td className="border-b border-ds-line px-3 py-2.5 align-top">
                      <div className="text-[11px] text-ds-ink">{formatUsdcHeadline(claim.amountUsdcStroops)}</div>
                      <div className="text-[9.5px] text-ds-faint">{claim.amountUsdcStroops} stroops</div>
                    </td>
                    <td className="border-b border-ds-line px-3 py-2.5 align-top">
                      <input
                        aria-label={`Claim link for ${claim.invoiceId}`}
                        readOnly
                        value={claim.claimLink}
                        className="w-full min-w-[280px] rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-1.5 text-[10.5px] text-ds-ink"
                      />
                    </td>
                    <td className="border-b border-ds-line px-3 py-2.5 align-top">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[9.5px] ${
 claim.claimed
 ? "border-ds-green/15 bg-ds-green-soft text-ds-green"
 : "border-ds-line bg-ds-surface-soft text-ds-muted"
 }`}
                      >
                        {claim.claimed ? "Claimed" : "Unclaimed"}
                      </span>
                      <div
                        className="mt-1 text-[9.5px] text-ds-faint"
                        data-testid={`claim-reminder-count-${claim.invoiceId}`}
                      >
                        Reminders: {claim.reminderCount}
                        {claim.lastRemindedAt
                          ? ` · last ${formatTimestamp(claim.lastRemindedAt)}`
                          : ""}
                      </div>
                    </td>
                    <td className="border-b border-ds-line px-3 py-2.5 align-top">
                      <div className="flex flex-col items-start gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleCopy(claim.invoiceId, claim.claimLink)}
                          className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-1.5 text-[11.5px] font-semibold text-ds-ink hover:bg-ds-surface-muted"
                        >
                          {copiedInvoice === claim.invoiceId ? "Copied" : "Copy"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSendClaimEmail(claim)}
                          disabled={emailBusy !== null}
                          className="rounded-[10px] border border-ds-blue/20 bg-ds-blue-soft px-2.5 py-1.5 text-[11.5px] font-semibold text-ds-blue disabled:opacity-50"
                        >
                          {emailBusy === claim.invoiceId ? "Sending claim email…" : "Send Claim Email"}
                        </button>
                        {!claim.claimed ? (
                          <button
                            type="button"
                            onClick={() => void handleSendReminder(claim)}
                            disabled={reminderBusy !== null}
                            data-testid={`send-reminder-${claim.invoiceId}`}
                            className="rounded-[10px] border border-ds-amber/20 bg-ds-amber-soft px-2.5 py-1.5 text-[11.5px] font-semibold text-ds-amber disabled:opacity-50"
                          >
                            {reminderBusy === claim.invoiceId ? "Sending reminder…" : "Send Reminder"}
                          </button>
                        ) : null}
                        <Link
                          href={claim.claimLink}
                          className="inline-flex items-center gap-1 text-[11.5px] text-ds-blue hover:underline"
                        >
                          Open Contractor Portal <ExternalLink size={11} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </div>
        )}
      </section>

      {!pending ? (
        <section
          className="mt-4 rounded-[16px] border border-ds-line bg-ds-surface p-4 sm:p-5"
          aria-labelledby="batch-lifecycle-heading"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="m-0 text-[9.5px] text-ds-faint">
                Expiry, cancellation &amp; unclaimed escrow refund
              </p>
              <h2 id="batch-lifecycle-heading" className="mb-1 mt-1 text-[17px] font-semibold tracking-[-0.03em]">
                Batch Expiry &amp; Escrow Refund
              </h2>
              <p className="m-0 text-[12px] text-ds-muted">
                Expired batches with unclaimed leaves can be cancelled on-chain by an MPC Approver;
                the unclaimed Trustless Work escrow refund is requested only after cancellation
                succeeds.
              </p>
            </div>
            {expired && hasUnclaimed ? (
              <button
                type="button"
                onClick={() => void handleCancelExpiredBatch()}
                disabled={cancelBusy}
                data-testid="cancel-expired-batch"
                className="inline-flex items-center gap-2 rounded-[8px] bg-ds-red px-3.5 py-2 text-[12.5px] font-semibold text-white disabled:opacity-50"
              >
                {cancelBusy ? "Cancelling batch…" : "Cancel Expired Batch & Refund Unclaimed Escrow"}
              </button>
            ) : null}
            {cancelled && detail.refundStatus !== "refunded" ? (
              <button
                type="button"
                onClick={() => void handleCancelExpiredBatch()}
                disabled={cancelBusy}
                data-testid="retry-escrow-refund"
                className="inline-flex items-center gap-2 rounded-[8px] bg-ds-blue px-3.5 py-2 text-[12.5px] font-semibold text-white disabled:opacity-50"
              >
                {cancelBusy ? "Retrying refund…" : "Retry Escrow Refund"}
              </button>
            ) : null}
          </div>
          {!cancelled ? (
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <label className="grid gap-1 text-[11px] text-ds-muted">
                Batch expiry (ISO/local time)
                <input
                  type="datetime-local"
                  aria-label="Batch expiry"
                  value={expiryInput}
                  onChange={(event) => setExpiryInput(event.target.value)}
                  className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-1.5 text-[11px] text-ds-ink"
                />
              </label>
              <button
                type="button"
                onClick={() => void handleSaveExpiry(false)}
                disabled={expiryBusy}
                data-testid="set-batch-expiry"
                className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-3 py-1.5 text-[11.5px] font-semibold text-ds-ink hover:bg-ds-surface-muted disabled:opacity-50"
              >
                {expiryBusy ? "Saving expiry…" : "Set expiry"}
              </button>
              {detail.expiresAt ? (
                <button
                  type="button"
                  onClick={() => void handleSaveExpiry(true)}
                  disabled={expiryBusy}
                  className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface-soft px-3 py-1.5 text-[11.5px] font-semibold text-ds-muted hover:text-ds-ink disabled:opacity-50"
                >
                  Clear expiry
                </button>
              ) : null}
            </div>
          ) : null}
          {cancelled ? (
            <div
              data-testid="batch-cancellation-details"
              className="mt-3 grid gap-2 rounded-[10px] border border-ds-red/15 bg-ds-red-soft p-3 text-[11.5px] text-ds-red"
            >
              <div>
                Cancelled {detail.cancelledAt ? formatTimestamp(detail.cancelledAt) : "-"} · refund
                status: <span className="" data-testid="refund-status">{detail.refundStatus}</span>
                {detail.refundAmountStroops ? (
                  <>
                    {" "}· unclaimed escrow {formatUsdcHeadline(detail.refundAmountStroops)} (
                    <span className="">{detail.refundAmountStroops} stroops</span>)
                  </>
                ) : null}
              </div>
              {detail.refundFailureReason ? (
                <div className="text-ds-amber">
                  Refund failure (retryable): {detail.refundFailureReason}
                </div>
              ) : null}
              <div className="flex flex-wrap gap-3">
                {detail.cancelExplorerUrl ? (
                  <a
                    href={detail.cancelExplorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={`${ui.explorerLink} inline-flex items-center gap-1`}
                  >
                    On-chain cancellation tx <ExternalLink size={11} />
                  </a>
                ) : null}
                {detail.refundExplorerUrl ? (
                  <a
                    href={detail.refundExplorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={`${ui.explorerLink} inline-flex items-center gap-1`}
                  >
                    Escrow refund tx <ExternalLink size={11} />
                  </a>
                ) : null}
                <Link href={`/dashboard/privacy?batchId=${encodeURIComponent(detail.batchId)}`} className={ui.explorerLink}>
                  View in Privacy Explorer →
                </Link>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {!pending ? (
        <section className="mt-4 rounded-[16px] border border-ds-line bg-ds-surface-soft p-4" aria-label="Compliance attestation">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <FileText size={17} className="mt-0.5 text-ds-blue" aria-hidden="true" />
              <div>
                <h2 className="m-0 text-[15px] font-semibold tracking-[-0.02em]">
                  Zero-PII Compliance Attestation
                </h2>
                <p className="m-0 mt-0.5 text-[12px] text-ds-muted">
                  Downloadable JSON receipt proving KYC enforcement and zero on-chain salary exposure,
                  with no recipient names, invoice IDs or individual salaries.
                </p>
              </div>
            </div>
            <a
              href={`/api/batches/${encodeURIComponent(detail.batchId)}/attestation`}
              download
              className="inline-flex items-center gap-2 rounded-[8px] border border-ds-line-strong/80 bg-ds-surface px-3.5 py-2 text-[12.5px] font-semibold text-ds-ink hover:bg-ds-surface-muted"
            >
              <Download size={14} /> Export Compliance Attestation
            </a>
          </div>
        </section>
      ) : null}
    </main>
  );
}
