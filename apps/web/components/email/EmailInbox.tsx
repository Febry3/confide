"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Clock,
  Eye,
  FileText,
  Inbox,
  Mail,
  ShieldCheck,
} from "@/components/design-system/icon-compat";
import { Skeleton } from "@/components/design-system/primitives";
import { Modal } from "@/components/design-system/modal";
import { EmailListResponseSchema } from "@/lib/email/schema";
import type { EmailType, StoredEmail } from "@/lib/email/schema";
import { extractEmailBodyHtml } from "@/lib/email/templates";
import { formatTimestamp } from "@/lib/design-system/format";
import { ui } from "@/lib/ds-ui";

const TYPE_CHIP: Record<EmailType, string> = {
  invoice: "border-ds-teal/15 bg-ds-teal-soft text-ds-teal-ink",
  claim: "border-ds-green/15 bg-ds-green-soft text-ds-green",
  approval: "border-ds-amber/15 bg-ds-amber-soft text-ds-amber",
  reminder: "border-ds-violet/15 bg-ds-violet-soft text-ds-violet",
};

export default function EmailInbox() {
  const [data, setData] = useState<import("@/lib/email/schema").EmailListResponse | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/emails");
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError("Could not load email dispatch log");
        return;
      }
      const parsed = EmailListResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setError("Email dispatch log failed schema validation");
        return;
      }
      setError(null);
      setData(parsed.data);
      setSelectedId((current) => {
        if (current && parsed.data.emails.some((email) => email.id === current)) return current;
        return parsed.data.emails[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading emails");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const handler = () => {
      setLoading(true);
      setPreviewOpen(false);
      void load();
    };
    window.addEventListener("confide:org-switch", handler);
    return () => window.removeEventListener("confide:org-switch", handler);
  }, [load]);

  const emails = data?.emails ?? [];
  const selected = useMemo<StoredEmail | null>(
    () => emails.find((email) => email.id === selectedId) ?? null,
    [emails, selectedId],
  );
  const previewHtml = useMemo(
    () => (selected ? extractEmailBodyHtml(selected.html) : ""),
    [selected],
  );

  const invoiceCount = emails.filter((email) => email.type === "invoice").length;
  const claimCount = emails.filter((email) => email.type === "claim").length;
  const workflowCount = emails.filter(
    (email) => email.type === "approval" || email.type === "reminder",
  ).length;
  const deliveredCount = emails.filter((email) => email.status !== "failed").length;

  function openPreview(emailId: string) {
    setSelectedId(emailId);
    setPreviewOpen(true);
  }

  return (
    <main
      data-ready={!loading && data ? "true" : "false"}
      className="mx-auto max-w-[1360px] px-4 pb-16 pt-7 sm:px-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 text-xs font-medium text-ds-blue">
            Private email delivery · {data?.organization.name ?? "Organization"}
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[560] leading-[1.02] tracking-[-0.05em]">
            Email Dispatch &amp; Contractor Inbox Preview
          </h1>
          <p className="m-0 max-w-[720px] text-[13.5px] text-ds-muted">
            Every branded invoice / payslip notification and confidential payout claim email dispatched
            by this organization is logged here. Open any message to inspect the rendered HTML and
            follow the passkey claim CTA straight into the contractor claim portal.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/invoices" className={ui.btnSecondary}>
            <Mail size={14} /> Invoice Studio
          </Link>
          <Link href="/dashboard/batches" className={ui.btnAccent}>
            <ShieldCheck size={14} /> Batch Claim Emails
          </Link>
        </div>
      </div>

      {error ? (
        <p role="alert" className={`${ui.alertBase} ${ui.alertError} mb-4 mt-0`}>
          {error}
        </p>
      ) : null}

      {!data && loading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Loading email dispatch statistics">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-8 w-8 rounded-[8px]" />
              </div>
              <Skeleton className="mt-4 h-7 w-14" />
              <Skeleton className="mt-2.5 h-3 w-36" />
            </div>
          ))}
        </div>
      ) : null}

      {!data && loading ? (
        <div className="mt-4 rounded-[16px] border border-ds-line bg-ds-surface p-5 shadow-ds-card">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="mt-2 h-5 w-52" />
          <div className="mt-5 space-y-2.5">
            <Skeleton className="h-16 w-full rounded-[12px]" />
            <Skeleton className="h-16 w-full rounded-[12px]" />
            <Skeleton className="h-16 w-full rounded-[12px]" />
          </div>
        </div>
      ) : null}

      {data && emails.length === 0 ? (
        <section className="rounded-[16px] border border-dashed border-ds-line-strong/80 bg-ds-surface p-10 text-center shadow-ds-card">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-[12px] bg-ds-blue-soft text-ds-blue">
            <Inbox size={24} aria-hidden="true" />
          </span>
          <h2 className="mb-1 mt-4 text-[18px] font-[560] tracking-[-0.03em] text-ds-ink">
            No emails dispatched yet
          </h2>
          <p className="mx-auto mb-5 mt-0 max-w-[500px] text-[13px] leading-relaxed text-ds-muted">
            Send a branded invoice email from the Invoice Studio or dispatch confidential payout claim
            emails from a locked batch detail page to populate this sandbox inbox.
          </p>
          <div className="flex justify-center gap-2">
            <Link href="/dashboard/invoices" className={ui.btnSecondary}>
              Open Invoice Studio
            </Link>
            <Link href="/dashboard/batches" className={ui.btnAccent}>
              Open Batches
            </Link>
          </div>
        </section>
      ) : null}

      {data && emails.length > 0 ? (
        <>
          <section
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
            aria-label="Email delivery statistics"
          >
            <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[12.5px] font-medium text-ds-muted">Total dispatched</span>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-blue-soft text-ds-blue">
                  <Mail size={16} />
                </span>
              </div>
              <div className="mt-3 text-[28px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">
                {emails.length}
              </div>
              <div className="mt-1.5 text-[11.5px] text-ds-faint">
                {deliveredCount} delivered · {emails.length - deliveredCount} failed
              </div>
            </div>
            <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[12.5px] font-medium text-ds-muted">Invoice emails</span>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-teal-soft text-ds-teal-ink">
                  <FileText size={16} />
                </span>
              </div>
              <div className="mt-3 text-[28px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">
                {invoiceCount}
              </div>
              <div className="mt-1.5 text-[11.5px] text-ds-faint">Payslip notifications sent</div>
            </div>
            <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[12.5px] font-medium text-ds-muted">Claim emails</span>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-green-soft text-ds-green">
                  <ShieldCheck size={16} />
                </span>
              </div>
              <div className="mt-3 text-[28px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">
                {claimCount}
              </div>
              <div className="mt-1.5 text-[11.5px] text-ds-faint">Private claim links delivered</div>
            </div>
            <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[12.5px] font-medium text-ds-muted">Approvals &amp; reminders</span>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-violet-soft text-ds-violet">
                  <Clock size={16} />
                </span>
              </div>
              <div className="mt-3 text-[28px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">
                {workflowCount}
              </div>
              <div className="mt-1.5 text-[11.5px] text-ds-faint">Workflow notifications</div>
            </div>
          </section>

          <section
            className="mt-4 rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card sm:p-5"
            aria-labelledby="dispatch-log-heading"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="m-0 text-[11.5px] font-medium text-ds-faint">
                  Persisted delivery receipts
                </p>
                <h2
                  id="dispatch-log-heading"
                  className="mb-0 mt-1 text-[17px] font-[560] tracking-[-0.03em]"
                >
                  Email Dispatch Log
                </h2>
              </div>
              <span className="rounded-full border border-ds-line bg-ds-surface-soft px-2.5 py-1 text-[11px] font-medium text-ds-muted">
                {emails.length} {emails.length === 1 ? "message" : "messages"}
              </span>
            </div>

            <div className="mt-4 overflow-x-auto rounded-[12px] border border-ds-line bg-ds-surface">
              <table
                className="w-full min-w-[760px] table-fixed border-collapse"
                aria-label="Email dispatch log"
              >
                <colgroup>
                  <col className="w-[24%]" />
                  <col className="w-[42%]" />
                  <col className="w-[20%]" />
                  <col className="w-[14%]" />
                </colgroup>
                <thead>
                  <tr>
                    <th className="border-b border-ds-line bg-ds-surface-soft px-3.5 py-2.5 text-left text-[11.5px] font-medium text-ds-muted">
                      Recipient
                    </th>
                    <th className="border-b border-ds-line bg-ds-surface-soft px-3.5 py-2.5 text-left text-[11.5px] font-medium text-ds-muted">
                      Message
                    </th>
                    <th className="border-b border-ds-line bg-ds-surface-soft px-3.5 py-2.5 text-left text-[11.5px] font-medium text-ds-muted">
                      Delivery
                    </th>
                    <th className="border-b border-ds-line bg-ds-surface-soft px-3.5 py-2.5 text-right text-[11.5px] font-medium text-ds-muted">
                      Preview
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {emails.map((email) => (
                    <tr
                      key={email.id}
                      className="align-top transition-colors hover:bg-ds-surface-soft/70"
                      data-testid={`email-row-${email.id}`}
                    >
                      <td className="border-b border-ds-line px-3.5 py-3.5">
                        <div
                          className="truncate text-[12.5px] font-medium text-ds-ink"
                          title={email.recipientName}
                        >
                          {email.recipientName}
                        </div>
                        <div
                          className="mt-0.5 truncate text-[11px] text-ds-faint"
                          title={email.recipientEmail}
                        >
                          {email.recipientEmail}
                        </div>
                      </td>
                      <td className="border-b border-ds-line px-3.5 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-medium leading-none ${TYPE_CHIP[email.type]}`}
                          >
                            {email.type}
                          </span>
                          <span className="text-[11px] tabular-nums text-ds-faint">
                            {formatTimestamp(email.createdAt)}
                          </span>
                        </div>
                        <div className="mt-1.5 text-[12.5px] leading-snug text-ds-ink-soft">
                          {email.subject}
                        </div>
                      </td>
                      <td className="border-b border-ds-line px-3.5 py-3.5">
                        <div
                          className={`truncate text-[11.5px] font-medium ${
                            email.status === "failed" ? "text-ds-red" : "text-ds-green"
                          }`}
                        >
                          {email.status}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-ds-faint">
                          {email.deliveryMode}
                        </div>
                      </td>
                      <td className="border-b border-ds-line px-3.5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openPreview(email.id)}
                          aria-label={`Preview email to ${email.recipientEmail}`}
                          className="inline-flex items-center gap-1.5 rounded-[8px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-1.5 text-[11px] font-medium text-ds-ink transition-colors hover:border-ds-blue/35 hover:bg-ds-blue-soft hover:text-ds-blue focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20"
                        >
                          <Eye size={12} /> Preview
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}

      <Modal
        open={previewOpen && selected !== null}
        onClose={() => setPreviewOpen(false)}
        title="Contractor Inbox Preview"
        description={
          selected
            ? `${selected.type} · ${selected.status} · ${formatTimestamp(selected.createdAt)}`
            : undefined
        }
        size="lg"
        footer={
          <button type="button" onClick={() => setPreviewOpen(false)} className={ui.btnSecondary}>
            Close
          </button>
        }
      >
        {selected ? (
          <>
            <div className="rounded-[12px] border border-ds-line bg-ds-surface-soft px-3.5 py-3">
              <div className="text-[13px] font-medium text-ds-ink">{selected.subject}</div>
              <div className="mt-1 break-all text-[11.5px] text-ds-muted">
                To {selected.recipientName} &lt;{selected.recipientEmail}&gt;
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ds-faint">
                <span>{formatTimestamp(selected.createdAt)}</span>
                <span aria-hidden="true">·</span>
                <span>{selected.deliveryMode}</span>
                <span aria-hidden="true">·</span>
                <span className="break-all tabular-nums">
                  {selected.providerMessageId ?? selected.id}
                </span>
              </div>
            </div>
            <div
              className="mt-3 overflow-hidden rounded-[12px] border border-ds-line bg-ds-canvas"
              data-testid="email-preview"
              aria-label="Rendered email preview"
            >
              <div dangerouslySetInnerHTML={{ __html: previewHtml }} />
            </div>
            {selected.claimLink ? (
              <p className="m-0 mt-2.5 text-[11.5px] leading-relaxed text-ds-faint">
                Private claim link delivered off-chain; never written to Soroban or Fystack MPC.
              </p>
            ) : null}
          </>
        ) : null}
      </Modal>
    </main>
  );
}
