"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileText,
  Mail,
  Plus,
  Printer,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  AiDraftResponseSchema,
  InvoiceCreateRequestSchema,
  InvoiceListResponseSchema,
  InvoiceTemplateSchema,
} from "@/lib/invoices/schema";
import type {
  InvoiceCurrency,
  InvoiceListResponse,
  InvoiceTemplate,
  StoredInvoice,
} from "@/lib/invoices/schema";
import { computeLineItemTotal, formatLocalAmount } from "@/lib/invoices/math";
import { formatTimestamp } from "@/lib/design-system/format";

type EditorLineItem = { key: string; description: string; amount: string };

function newLineItem(description = "", amount = ""): EditorLineItem {
  return {
    key: `li-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    description,
    amount,
  };
}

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

const PRESETS = [
  {
    label: "CLP contractor",
    prompt:
      "Create a contractor payslip for Ana Rojas (ana.rojas@example.com) for 1,200,000 CLP, milestone: November remote payroll, due date: 2026-12-20, tax ID: CL-771234, KYC verified, line item: Monthly payroll 1,200,000.",
  },
  {
    label: "TRY contractor",
    prompt:
      "Create a contractor payslip for Emre Yilmaz (emre.yilmaz@example.com) for 42,000 TRY, milestone: Backend engineering retainer, due date: 2026-12-20, tax ID: TR-998812, KYC verified, line item: Engineering services 42,000.",
  },
  {
    label: "IDR contractor",
    prompt:
      "Create a contractor payslip for Siti Pratama (siti.pratama@example.com) for 18,500,000 IDR, milestone: Product design sprint, due date: 2026-12-20, tax ID: ID-554321, KYC verified, line item: Design sprint 18,500,000.",
  },
];

export default function InvoiceStudio() {
  const [data, setData] = useState<InvoiceListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [mode, setMode] = useState<"ai" | "manual">("ai");
  const [prompt, setPrompt] = useState(PRESETS[0]?.prompt ?? "");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiAdapter, setAiAdapter] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sendingEmailId, setSendingEmailId] = useState<string | null>(null);
  const [draftBusyId, setDraftBusyId] = useState<string | null>(null);

  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [taxId, setTaxId] = useState("");
  const [kycVerified, setKycVerified] = useState(true);
  const [currency, setCurrency] = useState<InvoiceCurrency>("CLP");
  const [milestone, setMilestone] = useState("");
  const [dueDate, setDueDate] = useState("2026-12-20");
  const [notes, setNotes] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [lineItems, setLineItems] = useState<EditorLineItem[]>([newLineItem("Monthly payroll", "1200000")]);

  const [showTemplateForm, setShowTemplateForm] = useState(false);
  const [templateBusy, setTemplateBusy] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [accentColor, setAccentColor] = useState("#C8F169");
  const [legalHeader, setLegalHeader] = useState("");
  const [footer, setFooter] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/invoices");
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(extractError(payload, `Invoice list failed with HTTP ${response.status}`));
        return;
      }
      const parsed = InvoiceListResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setError("Invoice list response failed schema validation");
        return;
      }
      setData(parsed.data);
      setTemplateId((current) => current || parsed.data.templates[0]?.id || "");
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading invoices");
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

  const templates = data?.templates ?? [];
  const selectedTemplate =
    templates.find((template) => template.id === templateId) ?? templates[0] ?? null;

  const parsedLineItems = useMemo(
    () =>
      lineItems.map((item) => ({
        description: item.description,
        amount: Number(item.amount),
      })),
    [lineItems],
  );
  const totalAmount = useMemo(() => {
    try {
      const valid = parsedLineItems.filter(
        (item) => item.description.trim() !== "" && Number.isFinite(item.amount) && item.amount > 0,
      );
      if (valid.length === 0) return 0;
      return computeLineItemTotal(valid);
    } catch {
      return 0;
    }
  }, [parsedLineItems]);

  function applyDraft(fields: {
    recipientName: string;
    recipientEmail: string;
    taxId: string;
    kycVerified: boolean;
    currency: InvoiceCurrency;
    milestone: string;
    dueDate: string;
    notes: string;
    lineItems: { description: string; amount: number }[];
  }) {
    setRecipientName(fields.recipientName);
    setRecipientEmail(fields.recipientEmail);
    setTaxId(fields.taxId);
    setKycVerified(fields.kycVerified);
    setCurrency(fields.currency);
    setMilestone(fields.milestone);
    setDueDate(fields.dueDate);
    setNotes(fields.notes);
    setLineItems(
      fields.lineItems.map((item) => newLineItem(item.description, String(item.amount))),
    );
  }

  async function handleGenerateDraft() {
    setAiBusy(true);
    setError(null);
    setStatusMessage(null);
    try {
      const response = await fetch("/api/invoices/ai-draft", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(extractError(payload, `AI draft failed with HTTP ${response.status}`));
        return;
      }
      const parsed = AiDraftResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setError("AI draft response failed schema validation");
        return;
      }
      applyDraft(parsed.data.draft);
      setAiAdapter(parsed.data.adapter);
      setStatusMessage(`AI draft generated via ${parsed.data.adapter}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error generating AI draft");
    } finally {
      setAiBusy(false);
    }
  }

  async function handleSaveInvoice() {
    setSaving(true);
    setError(null);
    setStatusMessage(null);
    const request = {
      recipientName,
      recipientEmail,
      taxId,
      kycVerified,
      currency,
      lineItems: parsedLineItems,
      milestone,
      dueDate,
      notes,
      templateId: templateId || undefined,
    };
    const parsedRequest = InvoiceCreateRequestSchema.safeParse(request);
    if (!parsedRequest.success) {
      setError(
        parsedRequest.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; "),
      );
      setSaving(false);
      return;
    }
    try {
      const response = await fetch("/api/invoices", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(parsedRequest.data),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(extractError(payload, `Invoice save failed with HTTP ${response.status}`));
        return;
      }
      const savedText =
        typeof payload === "object" &&
        payload !== null &&
        "id" in payload &&
        typeof payload.id === "string"
          ? payload.id
          : "invoice";
      setStatusMessage(`Invoice ${savedText} saved to ${data?.organization.name ?? "organization"}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error saving invoice");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateTemplate() {
    setTemplateBusy(true);
    setError(null);
    setStatusMessage(null);
    try {
      const response = await fetch("/api/invoices/templates", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: templateName,
          accentColor,
          legalHeader: legalHeader || undefined,
          footer: footer || undefined,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(extractError(payload, `Template creation failed with HTTP ${response.status}`));
        return;
      }
      const parsed = InvoiceTemplateSchema.safeParse(payload);
      if (!parsed.success) {
        setError("Template response failed schema validation");
        return;
      }
      setData((current) =>
        current
          ? { ...current, templates: [...current.templates, parsed.data] }
          : current,
      );
      setTemplateId(parsed.data.id);
      setShowTemplateForm(false);
      setTemplateName("");
      setStatusMessage(`Custom template ${parsed.data.name} created`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error creating template");
    } finally {
      setTemplateBusy(false);
    }
  }

  async function handleSendInvoiceEmail(invoice: StoredInvoice) {
    setSendingEmailId(invoice.id);
    setError(null);
    setStatusMessage(null);
    try {
      const response = await fetch("/api/emails/invoice", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ invoiceId: invoice.id }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(extractError(payload, `Email dispatch failed with HTTP ${response.status}`));
        return;
      }
      const status =
        typeof payload === "object" &&
        payload !== null &&
        "status" in payload &&
        typeof payload.status === "string"
          ? payload.status
          : "sent";
      const recipient =
        typeof payload === "object" &&
        payload !== null &&
        "recipientEmail" in payload &&
        typeof payload.recipientEmail === "string"
          ? payload.recipientEmail
          : invoice.recipientEmail;
      setStatusMessage(`Email ${status} to ${recipient} for invoice ${invoice.id}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error sending invoice email");
    } finally {
      setSendingEmailId(null);
    }
  }

  async function handleCreateDraftFromInvoice(invoice: StoredInvoice) {
    setDraftBusyId(invoice.id);
    setError(null);
    setStatusMessage(null);
    try {
      const response = await fetch("/api/drafts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ source: "invoice-import", invoiceIds: [invoice.id] }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(extractError(payload, `Draft creation failed with HTTP ${response.status}`));
        return;
      }
      const draftId =
        typeof payload === "object" &&
        payload !== null &&
        "id" in payload &&
        typeof payload.id === "string"
          ? payload.id
          : "";
      setStatusMessage(
        `Created payroll draft ${draftId} from invoice ${invoice.id}. Open Approval Queue to review and submit.`,
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error creating payroll draft");
    } finally {
      setDraftBusyId(null);
    }
  }

  function updateLineItem(key: string, patch: Partial<EditorLineItem>) {
    setLineItems((current) =>
      current.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  }

  const previewTemplate: InvoiceTemplate | null = selectedTemplate;
  const accent = previewTemplate?.accentColor ?? "#C8F169";
  const formattedTotal = formatLocalAmount(currency, totalAmount);

  return (
    <main
      data-ready={!loading && data ? "true" : "false"}
      className="mx-auto max-w-[1360px] px-4 pb-16 pt-7 sm:px-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 font-mono text-[10.5px] uppercase tracking-[0.12em] text-acid">
            Invoice &amp; Payslip Studio · {data?.organization.name ?? "Organization"}
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[620] leading-[1.02] tracking-[-0.05em]">
            Invoice &amp; Payslip Studio
          </h1>
          <p className="m-0 max-w-[680px] text-[13.5px] text-muted">
            Draft branded contractor payslips or vendor invoices with AI or a manual line-item
            builder, customize reusable organization templates, preview live, print or export a clean
            PDF, and queue saved invoices into the Payroll Run workflow.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/employer"
            className="inline-flex items-center gap-2 rounded-[9px] border border-white/15 bg-white/[0.055] px-3.5 py-2.5 text-[13px] font-semibold text-ink hover:bg-white/[0.09]"
          >
            Open Payroll Run <ArrowRight size={14} />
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

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div>
          <section className="rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.02),transparent_42%),#0e1014] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="m-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">
                  Creation mode
                </p>
                <h2 className="mb-0 mt-1 text-[17px] font-semibold tracking-[-0.03em]">
                  Draft a branded document
                </h2>
              </div>
              <div className="inline-flex rounded-[10px] border border-white/[0.08] bg-white/[0.02] p-1" role="group" aria-label="Invoice creation mode">
                <button
                  type="button"
                  aria-pressed={mode === "ai"}
                  onClick={() => setMode("ai")}
                  className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                    mode === "ai" ? "bg-white/[0.09] text-ink" : "text-muted hover:text-ink"
                  }`}
                >
                  AI Draft Generator
                </button>
                <button
                  type="button"
                  aria-pressed={mode === "manual"}
                  onClick={() => setMode("manual")}
                  className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                    mode === "manual" ? "bg-white/[0.09] text-ink" : "text-muted hover:text-ink"
                  }`}
                >
                  Manual Builder
                </button>
              </div>
            </div>

            {mode === "ai" ? (
              <div className="mt-4 rounded-[12px] border border-acid/20 bg-acid/[0.04] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-acid">
                    <Sparkles size={13} /> Natural-language AI Draft Generation
                  </span>
                  {aiAdapter ? (
                    <span className="font-mono text-[10px] text-dim">adapter: {aiAdapter}</span>
                  ) : (
                    <span className="font-mono text-[10px] text-dim">Zod-validated · read-only AI</span>
                  )}
                </div>
                <label className="mt-2.5 block text-[12px] text-muted" htmlFor="ai-invoice-prompt">
                  Describe the invoice or payslip
                </label>
                <textarea
                  id="ai-invoice-prompt"
                  rows={3}
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  className="mt-1.5 w-full rounded-[10px] border border-white/15 bg-elevated px-3 py-2 text-[12.5px] leading-relaxed text-ink focus:outline-none focus:ring-2 focus:ring-acid/35"
                  placeholder="e.g. Create a payslip for Ana Rojas (ana@example.com) for 1,200,000 CLP, milestone: November payroll, KYC verified, due 2026-12-20"
                />
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setPrompt(preset.prompt)}
                      className="rounded-full border border-white/12 bg-white/[0.035] px-2.5 py-1 text-[11px] text-muted transition-colors hover:bg-white/[0.08] hover:text-ink"
                    >
                      {preset.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => void handleGenerateDraft()}
                    disabled={aiBusy || prompt.trim().length < 3}
                    className="ml-auto inline-flex items-center gap-1.5 rounded-[9px] bg-acid px-3 py-2 text-[12px] font-semibold text-black disabled:opacity-40"
                  >
                    <Sparkles size={13} /> {aiBusy ? "Generating draft…" : "Generate AI Draft"}
                  </button>
                </div>
              </div>
            ) : (
              <p className="m-0 mt-3 rounded-[11px] border border-white/[0.08] bg-white/[0.02] px-3 py-2.5 text-[12px] text-muted">
                Manual Builder: edit recipient details, currency, milestone, due date, notes and
                dynamic line items below. Subtotal and total recalculate automatically.
              </p>
            )}
          </section>

          <section className="mt-4 rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.02),transparent_42%),#0e1014] p-4 sm:p-5" aria-labelledby="invoice-form-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="m-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">
                  Recipient &amp; line items
                </p>
                <h2 id="invoice-form-heading" className="mb-0 mt-1 text-[17px] font-semibold tracking-[-0.03em]">
                  Document Details
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-[11.5px] text-muted">
                  Invoice Template
                  <select
                    aria-label="Invoice Template"
                    value={templateId}
                    onChange={(event) => setTemplateId(event.target.value)}
                    className="rounded-lg border border-white/15 bg-elevated px-2.5 py-1.5 text-[12px] text-ink"
                  >
                    {templates.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => setShowTemplateForm((current) => !current)}
                  className="rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[11.5px] text-muted hover:text-ink"
                >
                  New custom template
                </button>
              </div>
            </div>

            {showTemplateForm ? (
              <div className="mt-3 rounded-[12px] border border-white/[0.1] bg-white/[0.025] p-3.5" aria-label="Custom template creator">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1 text-[11.5px] text-muted">
                    Template Name
                    <input
                      value={templateName}
                      onChange={(event) => setTemplateName(event.target.value)}
                      placeholder="e.g. LatAm Retainer Template"
                      className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-[12.5px] text-ink"
                    />
                  </label>
                  <label className="grid gap-1 text-[11.5px] text-muted">
                    Accent Color
                    <input
                      value={accentColor}
                      onChange={(event) => setAccentColor(event.target.value)}
                      placeholder="#C8F169"
                      className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 font-mono text-[12.5px] text-ink"
                    />
                  </label>
                  <label className="grid gap-1 text-[11.5px] text-muted">
                    Legal Header
                    <input
                      value={legalHeader}
                      onChange={(event) => setLegalHeader(event.target.value)}
                      placeholder="Legal entity billing header"
                      className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-[12.5px] text-ink"
                    />
                  </label>
                  <label className="grid gap-1 text-[11.5px] text-muted">
                    Footer
                    <input
                      value={footer}
                      onChange={(event) => setFooter(event.target.value)}
                      placeholder="Payment instructions / footer"
                      className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-[12.5px] text-ink"
                    />
                  </label>
                </div>
                <div className="mt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowTemplateForm(false)}
                    className="rounded-lg border border-white/15 px-3 py-1.5 text-[12px] text-muted hover:text-ink"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCreateTemplate()}
                    disabled={templateBusy || templateName.trim().length === 0 || !/^#[0-9a-fA-F]{6}$/.test(accentColor)}
                    className="rounded-lg bg-acid px-3 py-1.5 text-[12px] font-semibold text-black disabled:opacity-40"
                  >
                    {templateBusy ? "Creating template…" : "Create Template"}
                  </button>
                </div>
              </div>
            ) : null}

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-[11.5px] text-muted">
                Recipient Name
                <input
                  value={recipientName}
                  onChange={(event) => setRecipientName(event.target.value)}
                  placeholder="e.g. Ana Rojas"
                  className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-[12.5px] text-ink"
                />
              </label>
              <label className="grid gap-1 text-[11.5px] text-muted">
                Recipient Email
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(event) => setRecipientEmail(event.target.value)}
                  placeholder="recipient@example.com"
                  className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-[12.5px] text-ink"
                />
              </label>
              <label className="grid gap-1 text-[11.5px] text-muted">
                Tax ID
                <input
                  value={taxId}
                  onChange={(event) => setTaxId(event.target.value)}
                  placeholder="CL-771234"
                  className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 font-mono text-[12px] text-ink"
                />
              </label>
              <label className="grid gap-1 text-[11.5px] text-muted">
                Currency
                <select
                  aria-label="Currency"
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value as InvoiceCurrency)}
                  className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-[12.5px] text-ink"
                >
                  <option value="CLP">CLP — Chilean peso</option>
                  <option value="TRY">TRY — Turkish lira</option>
                  <option value="IDR">IDR — Indonesian rupiah</option>
                  <option value="USD">USD — US dollar</option>
                </select>
              </label>
              <label className="grid gap-1 text-[11.5px] text-muted">
                Milestone
                <input
                  value={milestone}
                  onChange={(event) => setMilestone(event.target.value)}
                  placeholder="November remote payroll"
                  className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-[12.5px] text-ink"
                />
              </label>
              <label className="grid gap-1 text-[11.5px] text-muted">
                Due Date
                <input
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  placeholder="2026-12-20"
                  className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-[12.5px] text-ink"
                />
              </label>
              <label className="flex items-center gap-2 self-end pb-1 text-[12px] text-muted">
                <input
                  type="checkbox"
                  checked={kycVerified}
                  onChange={(event) => setKycVerified(event.target.checked)}
                  aria-label="KYC Verified"
                  className="h-4 w-4 accent-[var(--color-acid)]"
                />
                KYC Verified
              </label>
              <label className="grid gap-1 text-[11.5px] text-muted sm:col-span-2">
                Notes
                <input
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Optional payment note"
                  className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-[12.5px] text-ink"
                />
              </label>
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="m-0 text-[13px] font-semibold text-muted">Line items</h3>
                <button
                  type="button"
                  onClick={() => setLineItems((current) => [...current, newLineItem()])}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[11.5px] text-muted hover:text-ink"
                >
                  <Plus size={12} /> Add line item
                </button>
              </div>
              <div className="mt-2 grid gap-2">
                {lineItems.map((item, index) => (
                  <div key={item.key} className="grid grid-cols-[minmax(0,1fr)_140px_36px] items-center gap-2">
                    <input
                      aria-label={`Line item description ${index + 1}`}
                      value={item.description}
                      onChange={(event) => updateLineItem(item.key, { description: event.target.value })}
                      placeholder="Description"
                      className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-[12px] text-ink"
                    />
                    <input
                      aria-label={`Line item amount ${index + 1}`}
                      value={item.amount}
                      onChange={(event) => updateLineItem(item.key, { amount: event.target.value })}
                      inputMode="decimal"
                      placeholder="0.00"
                      className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-right font-mono text-[12px] text-ink"
                    />
                    <button
                      type="button"
                      aria-label={`Remove line item ${index + 1}`}
                      onClick={() =>
                        setLineItems((current) =>
                          current.length > 1 ? current.filter((candidate) => candidate.key !== item.key) : current,
                        )
                      }
                      className="grid h-8 w-8 place-items-center rounded-lg border border-red-glow/20 bg-red-glow/[0.08] text-red-200 hover:bg-red-glow/[0.16]"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between gap-3 rounded-[10px] border border-white/[0.08] bg-white/[0.02] px-3 py-2.5">
                <span className="text-[12px] text-muted">
                  Subtotal / Total ({lineItems.length} line item{lineItems.length === 1 ? "" : "s"})
                </span>
                <span className="font-mono text-[14px] font-semibold text-ink" data-testid="invoice-total">
                  {formattedTotal}
                </span>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-white/[0.08] pt-4">
              <button
                type="button"
                onClick={() => void handleSaveInvoice()}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-[9px] bg-acid px-3.5 py-2.5 text-[13px] font-semibold text-black disabled:opacity-40"
              >
                <CheckCircle2 size={14} /> {saving ? "Saving invoice…" : "Save Invoice"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-[9px] border border-white/15 bg-white/[0.055] px-3.5 py-2.5 text-[13px] font-semibold text-ink hover:bg-white/[0.09]"
              >
                <Printer size={14} /> Print / Export PDF
              </button>
            </div>
          </section>
        </div>

        <div>
          <section className="rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.02),transparent_42%),#0e1014] p-4 sm:p-5" aria-labelledby="preview-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="m-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">
                  Live WYSIWYG preview
                </p>
                <h2 id="preview-heading" className="mb-0 mt-1 text-[17px] font-semibold tracking-[-0.03em]">
                  Branded Document Preview
                </h2>
              </div>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-muted">
                {previewTemplate?.name ?? "Executive Minimal"}
              </span>
            </div>
            <div
              className="invoice-print-root mt-4 overflow-hidden rounded-[16px] bg-white text-[#111827] shadow-[0_18px_50px_rgba(0,0,0,0.35)]"
              data-testid="invoice-preview"
              aria-label="Live invoice preview"
            >
              <div className="h-2 w-full" style={{ backgroundColor: accent }} />
              <div className="p-6 sm:p-7">
                <div className="flex items-start justify-between gap-4 border-b border-[#e5e7eb] pb-5">
                  <div>
                    <div className="flex items-center gap-2 text-[13px] font-semibold tracking-[-0.02em] text-[#111827]">
                      <Building2 size={16} style={{ color: accent }} />
                      {data?.organization.name ?? "Organization"}
                    </div>
                    <div className="mt-1 text-[11px] text-[#6b7280]">
                      {previewTemplate?.legalHeader || data?.organization.legalName || "Confidential Payroll Statement"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div
                      className="inline-block rounded-full px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.08em]"
                      style={{ backgroundColor: `${accent}22`, color: "#111827" }}
                    >
                      {currency} · Confidential
                    </div>
                    <div className="mt-2 font-mono text-[10px] text-[#6b7280]">
                      Due {dueDate || "—"}
                    </div>
                  </div>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <div className="font-mono text-[9px] uppercase tracking-[0.09em] text-[#6b7280]">
                      Billed to
                    </div>
                    <div className="mt-1 text-[14px] font-semibold text-[#111827]">
                      {recipientName || "Recipient Name"}
                    </div>
                    <div className="text-[11.5px] text-[#4b5563]">
                      {recipientEmail || "recipient@example.com"}
                    </div>
                    <div className="mt-1 font-mono text-[10.5px] text-[#4b5563]">
                      Tax ID: {taxId || "—"} · KYC {kycVerified ? "verified" : "pending"}
                    </div>
                  </div>
                  <div className="sm:text-right">
                    <div className="font-mono text-[9px] uppercase tracking-[0.09em] text-[#6b7280]">
                      Milestone
                    </div>
                    <div className="mt-1 text-[12.5px] font-medium text-[#111827]">
                      {milestone || "Services milestone"}
                    </div>
                  </div>
                </div>

                <div className="mt-6 overflow-hidden rounded-[10px] border border-[#e5e7eb]">
                  <table className="w-full border-collapse text-left text-[12px]">
                    <thead>
                      <tr className="bg-[#f9fafb]">
                        <th className="px-3 py-2 font-mono text-[9px] uppercase tracking-[0.08em] text-[#6b7280]">
                          Description
                        </th>
                        <th className="px-3 py-2 text-right font-mono text-[9px] uppercase tracking-[0.08em] text-[#6b7280]">
                          Amount
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {lineItems.map((item) => (
                        <tr key={item.key} className="border-t border-[#e5e7eb]">
                          <td className="px-3 py-2.5 text-[#111827]">{item.description || "Line item"}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#111827]">
                            {formatLocalAmount(currency, Number(item.amount) || 0)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-5 flex items-end justify-between gap-4 border-t border-[#e5e7eb] pt-4">
                  <div className="max-w-[55%] text-[11px] leading-relaxed text-[#6b7280]">
                    {notes || "Confidential B2B payment obligation. Salary and identity data remain off-chain."}
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-[9px] uppercase tracking-[0.09em] text-[#6b7280]">
                      Total due
                    </div>
                    <div className="mt-1 text-[24px] font-semibold tracking-[-0.04em] tabular-nums text-[#111827]">
                      {formattedTotal}
                    </div>
                  </div>
                </div>
                <div className="mt-5 border-t border-[#e5e7eb] pt-3 font-mono text-[9.5px] text-[#6b7280]">
                  {previewTemplate?.footer || "Generated by Confide · Stellar Testnet settlement in USDC"}
                </div>
              </div>
            </div>
          </section>

          <section className="mt-4 rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.02),transparent_42%),#0e1014] p-4 sm:p-5" aria-labelledby="saved-invoices-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="m-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">
                  Organization invoices
                </p>
                <h2 id="saved-invoices-heading" className="mb-0 mt-1 text-[17px] font-semibold tracking-[-0.03em]">
                  Saved Invoices
                </h2>
              </div>
              <span className="font-mono text-[10px] text-dim">
                {data?.invoices.length ?? 0} saved
              </span>
            </div>
            {data && data.invoices.length === 0 ? (
              <p className="m-0 mt-4 rounded-[11px] border border-dashed border-white/15 px-4 py-5 text-center text-[12.5px] text-muted">
                No saved invoices yet. Generate an AI draft or build manually, then save it to this
                organization.
              </p>
            ) : null}
            {data && data.invoices.length > 0 ? (
              <div className="mt-3 overflow-x-auto rounded-[11px] border border-white/[0.08] bg-[#07080a]/45">
                <table className="w-full min-w-[720px] border-collapse" aria-label="Saved invoices">
                  <thead>
                    <tr>
                      <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Invoice</th>
                      <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Recipient</th>
                      <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Total</th>
                      <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Status</th>
                      <th className="border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.invoices.map((invoice: StoredInvoice) => (
                      <tr key={invoice.id}>
                        <td className="border-b border-white/[0.08] px-3 py-2.5 align-top font-mono text-[10.5px] text-ink">
                          <div>{invoice.id}</div>
                          <div className="mt-0.5 text-[9.5px] text-dim">{formatTimestamp(invoice.createdAt)}</div>
                        </td>
                        <td className="border-b border-white/[0.08] px-3 py-2.5 align-top text-[12px] text-ink">
                          <div>{invoice.recipientName}</div>
                          <div className="mt-0.5 text-[10.5px] text-dim">{invoice.recipientEmail}</div>
                        </td>
                        <td className="border-b border-white/[0.08] px-3 py-2.5 align-top font-mono text-[11px] text-ink">
                          {formatLocalAmount(invoice.currency, invoice.totalAmount)}
                        </td>
                        <td className="border-b border-white/[0.08] px-3 py-2.5 align-top">
                          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[9.5px] uppercase text-muted">
                            {invoice.status}
                          </span>
                        </td>
                        <td className="border-b border-white/[0.08] px-3 py-2.5 align-top">
                          <div className="flex flex-col gap-1.5 text-[11.5px]">
                            <button
                              type="button"
                              onClick={() => void handleSendInvoiceEmail(invoice)}
                              disabled={sendingEmailId === invoice.id}
                              className="inline-flex w-fit items-center gap-1 rounded-lg border border-acid/30 bg-acid/[0.08] px-2.5 py-1.5 text-[11.5px] font-semibold text-acid disabled:opacity-50"
                            >
                              <Mail size={11} />{" "}
                              {sendingEmailId === invoice.id
                                ? "Sending email…"
                                : "Send to Employee Email"}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCreateDraftFromInvoice(invoice)}
                              disabled={draftBusyId === invoice.id}
                              className="inline-flex w-fit items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[11.5px] font-semibold text-ink disabled:opacity-50"
                            >
                              <FileText size={11} />{" "}
                              {draftBusyId === invoice.id
                                ? "Creating draft…"
                                : "Create Payroll Draft"}
                            </button>
                            <Link href="/employer" className="inline-flex items-center gap-1 text-muted hover:text-ink hover:underline">
                              <FileText size={11} /> Queue in Payroll Run
                            </Link>
                            <Link href="/dashboard/emails" className="inline-flex items-center gap-1 text-dim hover:text-ink hover:underline">
                              View Email Inbox Preview
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </main>
  );
}
