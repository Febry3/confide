"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Eye, Inbox, Mail, ShieldCheck } from "lucide-react";
import { EmailListResponseSchema } from "@/lib/email/schema";
import type { StoredEmail } from "@/lib/email/schema";
import { extractEmailBodyHtml } from "@/lib/email/templates";
import { formatTimestamp } from "@/lib/design-system/format";

export default function EmailInbox() {
  const [data, setData] = useState<import("@/lib/email/schema").EmailListResponse | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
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

  return (
    <main
      data-ready={!loading && data ? "true" : "false"}
      className="mx-auto max-w-[1360px] px-4 pb-16 pt-7 sm:px-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 font-mono text-[10.5px] uppercase tracking-[0.12em] text-acid">
            Private email delivery · {data?.organization.name ?? "Organization"}
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[620] leading-[1.02] tracking-[-0.05em]">
            Email Dispatch &amp; Contractor Inbox Preview
          </h1>
          <p className="m-0 max-w-[680px] text-[13.5px] text-muted">
            Every branded Invoice / Payslip Notification and Confidential Payout Claim Email dispatched
            by this organization is logged here. Open any message to inspect the exact rendered HTML
            and follow the Passkey claim CTA straight into the Contractor Claim Portal.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/invoices"
            className="inline-flex items-center gap-2 rounded-[9px] border border-white/15 bg-white/[0.055] px-3.5 py-2.5 text-[13px] font-semibold text-ink hover:bg-white/[0.09]"
          >
            <Mail size={14} /> Invoice Studio
          </Link>
          <Link
            href="/dashboard/batches"
            className="inline-flex items-center gap-2 rounded-[9px] bg-acid px-3.5 py-2.5 text-[13px] font-semibold text-black"
          >
            <ShieldCheck size={14} /> Batch Claim Emails
          </Link>
        </div>
      </div>

      {error ? (
        <p role="alert" className="mb-4 rounded-[11px] border border-red-glow/25 bg-red-glow/[0.08] px-4 py-3 text-[12.5px] text-red-200">
          {error}
        </p>
      ) : null}

      {!data && loading ? (
        <p className="text-[13px] text-muted">Loading email dispatch log…</p>
      ) : null}

      {data && emails.length === 0 ? (
        <section className="rounded-[15px] border border-dashed border-white/15 bg-white/[0.02] p-8 text-center">
          <Inbox size={26} className="mx-auto text-dim" aria-hidden="true" />
          <h2 className="mb-1 mt-3 text-[18px] font-semibold tracking-[-0.03em]">
            No emails dispatched yet
          </h2>
          <p className="mx-auto mb-4 mt-0 max-w-[500px] text-[13px] text-muted">
            Send a branded invoice email from the Invoice Studio or dispatch Confidential Payout Claim
            Emails from a locked batch detail page to populate this Sandbox Inbox.
          </p>
          <div className="flex justify-center gap-2">
            <Link href="/dashboard/invoices" className="rounded-lg border border-white/15 px-3 py-2 text-[12.5px] font-semibold text-ink">
              Open Invoice Studio
            </Link>
            <Link href="/dashboard/batches" className="rounded-lg bg-acid px-3 py-2 text-[12.5px] font-semibold text-black">
              Open Batches
            </Link>
          </div>
        </section>
      ) : null}

      {data && emails.length > 0 ? (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <section className="rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.02),transparent_42%),#0e1014] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="m-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">
                  Persisted delivery receipts
                </p>
                <h2 className="mb-0 mt-1 text-[17px] font-semibold tracking-[-0.03em]">
                  Email Dispatch Log
                </h2>
              </div>
              <span className="font-mono text-[10px] text-dim">{emails.length} messages</span>
            </div>
            <div className="mt-3 overflow-x-auto rounded-[11px] border border-white/[0.08] bg-[#07080a]/45">
              <table className="w-full min-w-[680px] border-collapse" aria-label="Email dispatch log">
                <thead>
                  <tr>
                    <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Recipient</th>
                    <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Type</th>
                    <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Subject</th>
                    <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Delivery</th>
                    <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Timestamp</th>
                    <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim" />
                  </tr>
                </thead>
                <tbody>
                  {emails.map((email) => {
                    const active = email.id === selectedId;
                    return (
                      <tr
                        key={email.id}
                        className={active ? "bg-acid/[0.045]" : undefined}
                        data-testid={`email-row-${email.id}`}
                      >
                        <td className="border-b border-white/[0.08] px-3 py-2.5 align-top text-[12px] text-ink">
                          <div>{email.recipientName}</div>
                          <div className="mt-0.5 font-mono text-[10px] text-dim">{email.recipientEmail}</div>
                        </td>
                        <td className="border-b border-white/[0.08] px-3 py-2.5 align-top">
                          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[9.5px] uppercase text-muted">
                            {email.type}
                          </span>
                        </td>
                        <td className="border-b border-white/[0.08] px-3 py-2.5 align-top text-[11.5px] text-ink">
                          {email.subject}
                        </td>
                        <td className="border-b border-white/[0.08] px-3 py-2.5 align-top">
                          <div className="font-mono text-[10px] text-ink">{email.deliveryMode}</div>
                          <div className="mt-0.5 font-mono text-[9.5px] text-dim">{email.status}</div>
                        </td>
                        <td className="border-b border-white/[0.08] px-3 py-2.5 align-top font-mono text-[10px] text-dim">
                          {formatTimestamp(email.createdAt)}
                        </td>
                        <td className="border-b border-white/[0.08] px-3 py-2.5 align-top">
                          <button
                            type="button"
                            onClick={() => setSelectedId(email.id)}
                            aria-label={`Preview email to ${email.recipientEmail}`}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                              active
                                ? "border-acid/35 bg-acid/[0.1] text-acid"
                                : "border-white/15 bg-white/[0.04] text-muted hover:text-ink"
                            }`}
                          >
                            <Eye size={12} /> Preview
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.02),transparent_42%),#0e1014] p-4 sm:p-5" aria-labelledby="inbox-preview-heading">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="m-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">
                  Rendered HTML email viewer
                </p>
                <h2 id="inbox-preview-heading" className="mb-0 mt-1 text-[17px] font-semibold tracking-[-0.03em]">
                  Contractor Inbox Preview
                </h2>
              </div>
              {selected ? (
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-muted">
                  {selected.deliveryMode} · {selected.status}
                </span>
              ) : null}
            </div>

            {selected ? (
              <>
                <div className="mt-3 rounded-[11px] border border-white/[0.08] bg-white/[0.02] px-3 py-2.5">
                  <div className="text-[12px] font-medium text-ink">{selected.subject}</div>
                  <div className="mt-0.5 font-mono text-[10px] text-dim">
                    To {selected.recipientName} &lt;{selected.recipientEmail}&gt; ·{" "}
                    {selected.providerMessageId ?? selected.id}
                  </div>
                </div>
                <div
                  className="mt-3 max-h-[720px] overflow-y-auto rounded-[12px] border border-white/[0.1] bg-[#07080a]"
                  data-testid="email-preview"
                  aria-label="Rendered email preview"
                >
                  <div dangerouslySetInnerHTML={{ __html: previewHtml }} />
                </div>
                {selected.claimLink ? (
                  <p className="m-0 mt-2 font-mono text-[10px] text-dim">
                    Private Claim Link delivered off-chain; never written to Soroban or Fystack MPC.
                  </p>
                ) : null}
              </>
            ) : (
              <p className="m-0 mt-4 text-[12.5px] text-muted">
                Select an email in the dispatch log to preview its rendered HTML.
              </p>
            )}
          </section>
        </div>
      ) : null}
    </main>
  );
}
