"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  FileText,
  Mail,
  Plus,
  Printer,
  Sparkles,
  Trash2,
  Wallet,
} from "@/components/design-system/icon-compat";
import { Modal } from "@/components/design-system/modal";
import {
  PageSkeleton,
  StatsCardsSkeleton,
  TablePanelSkeleton,
} from "@/components/design-system/page-skeletons";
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
import { resolveInvoiceAccentColor } from "@/lib/invoices/templates";
import { toast } from "@/components/design-system/sonner";
import { ui } from "@/lib/ds-ui";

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
  const [mode, setMode] = useState<"ai" | "manual">("ai");
  const [prompt, setPrompt] = useState(PRESETS[0]?.prompt ?? "");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiAdapter, setAiAdapter] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sendingEmailId, setSendingEmailId] = useState<string | null>(null);
  const [draftBusyId, setDraftBusyId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewInvoiceId, setPreviewInvoiceId] = useState<string | null>(null);
  const [previewReturnToEditor, setPreviewReturnToEditor] = useState(false);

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
  const [accentColor, setAccentColor] = useState("#1D4ED8");
  const [legalHeader, setLegalHeader] = useState("");
  const [footer, setFooter] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/invoices");
      const payload: unknown = await response.json();
      if (!response.ok) {
        toast.error(extractError(payload, `Invoice list failed with HTTP ${response.status}`));
        return;
      }
      const parsed = InvoiceListResponseSchema.safeParse(payload);
      if (!parsed.success) {
        toast.error("Invoice list response failed schema validation");
        return;
      }
      setData(parsed.data);
      setTemplateId((current) => current || parsed.data.templates[0]?.id || "");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error loading invoices");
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
    try {
      const response = await fetch("/api/invoices/ai-draft", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        toast.error(extractError(payload, `AI draft failed with HTTP ${response.status}`));
        return;
      }
      const parsed = AiDraftResponseSchema.safeParse(payload);
      if (!parsed.success) {
        toast.error("AI draft response failed schema validation");
        return;
      }
      applyDraft(parsed.data.draft);
      setAiAdapter(parsed.data.adapter);
      toast.success(`AI draft generated via ${parsed.data.adapter}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error generating AI draft");
    } finally {
      setAiBusy(false);
    }
  }

  async function handleSaveInvoice() {
    setSaving(true);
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
      toast.error(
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
        toast.error(extractError(payload, `Invoice save failed with HTTP ${response.status}`));
        return;
      }
      const savedText =
        typeof payload === "object" &&
        payload !== null &&
        "id" in payload &&
        typeof payload.id === "string"
          ? payload.id
          : "invoice";
      toast.success(`Invoice ${savedText} saved to ${data?.organization.name ?? "organization"}`);
      setEditorOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error saving invoice");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateTemplate() {
    setTemplateBusy(true);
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
        toast.error(extractError(payload, `Template creation failed with HTTP ${response.status}`));
        return;
      }
      const parsed = InvoiceTemplateSchema.safeParse(payload);
      if (!parsed.success) {
        toast.error("Template response failed schema validation");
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
      toast.success(`Custom template ${parsed.data.name} created`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error creating template");
    } finally {
      setTemplateBusy(false);
    }
  }

  async function handleSendInvoiceEmail(invoice: StoredInvoice) {
    setSendingEmailId(invoice.id);
    try {
      const response = await fetch("/api/emails/invoice", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ invoiceId: invoice.id }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        toast.error(extractError(payload, `Email dispatch failed with HTTP ${response.status}`));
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
      toast.success(`Email ${status} to ${recipient} for invoice ${invoice.id}`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error sending invoice email");
    } finally {
      setSendingEmailId(null);
    }
  }

  async function handleCreateDraftFromInvoice(invoice: StoredInvoice) {
    setDraftBusyId(invoice.id);
    try {
      const response = await fetch("/api/drafts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ source: "invoice-import", invoiceIds: [invoice.id] }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        toast.error(extractError(payload, `Draft creation failed with HTTP ${response.status}`));
        return;
      }
      const draftId =
        typeof payload === "object" &&
        payload !== null &&
        "id" in payload &&
        typeof payload.id === "string"
          ? payload.id
          : "";
      toast.success(
        `Created payroll draft ${draftId} from invoice ${invoice.id}. Open Approval Queue to review and submit.`,
      );
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error creating payroll draft");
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
  const accent = resolveInvoiceAccentColor(previewTemplate?.accentColor);
  const formattedTotal = formatLocalAmount(currency, totalAmount);
  const savedInvoices = data?.invoices ?? [];
  const sentCount = savedInvoices.filter((invoice) => invoice.status === "sent").length;
  const emailedCount = savedInvoices.filter((invoice) => Boolean(invoice.lastEmailedAt)).length;
  const outstandingCount = savedInvoices.length - sentCount;
  const invoiceCurrencies = Array.from(new Set(savedInvoices.map((invoice) => invoice.currency))).sort();
  const templateCount = data?.templates.length ?? 0;
  const emailedRatio = savedInvoices.length > 0 ? Math.round((emailedCount / savedInvoices.length) * 100) : 0;

  function openDraftPreview(fromEditor: boolean) {
    setPreviewInvoiceId(null);
    setPreviewReturnToEditor(fromEditor);
    setEditorOpen(false);
    setPreviewOpen(true);
  }

  function openSavedInvoicePreview(invoiceId: string) {
    setPreviewInvoiceId(invoiceId);
    setPreviewReturnToEditor(false);
    setPreviewOpen(true);
  }

  function closePreview() {
    setPreviewOpen(false);
    if (previewReturnToEditor) {
      setPreviewReturnToEditor(false);
      setEditorOpen(true);
    }
  }

  const savedPreviewInvoice =
    previewInvoiceId && data
      ? data.invoices.find((invoice) => invoice.id === previewInvoiceId) ?? null
      : null;
  const previewModel = savedPreviewInvoice
    ? {
        id: savedPreviewInvoice.id,
        recipientName: savedPreviewInvoice.recipientName,
        recipientEmail: savedPreviewInvoice.recipientEmail,
        taxId: savedPreviewInvoice.taxId,
        kycVerified: savedPreviewInvoice.kycVerified,
        currency: savedPreviewInvoice.currency,
        lineItems: savedPreviewInvoice.lineItems.map((item, index) => ({
          key: `saved-${index}`,
          description: item.description,
          amount: item.amount,
        })),
        totalFormatted: formatLocalAmount(
          savedPreviewInvoice.currency,
          savedPreviewInvoice.totalAmount,
        ),
        milestone: savedPreviewInvoice.milestone,
        dueDate: savedPreviewInvoice.dueDate,
        notes: savedPreviewInvoice.notes,
        template:
          templates.find((template) => template.id === savedPreviewInvoice.templateId) ?? null,
      }
    : {
        id: null,
        recipientName,
        recipientEmail,
        taxId,
        kycVerified,
        currency,
        lineItems: lineItems.map((item) => ({
          key: item.key,
          description: item.description || "Line item",
          amount: Number(item.amount) || 0,
        })),
        totalFormatted: formattedTotal,
        milestone,
        dueDate,
        notes,
        template: previewTemplate,
      };
  const previewAccent = resolveInvoiceAccentColor(previewModel.template?.accentColor);

  if (loading) {
    return (
      <PageSkeleton label="Loading invoice studio" maxWidth="max-w-[1360px]">
        <StatsCardsSkeleton />
        <TablePanelSkeleton rows={4} className="mt-4" />
      </PageSkeleton>
    );
  }

  return (
    <main
      data-ready={!loading && data ? "true" : "false"}
      className="mx-auto max-w-[1360px] px-4 pb-16 pt-7 sm:px-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 text-[10.5px] text-ds-blue">
            Invoice &amp; Payslip Studio · {data?.organization.name ?? "Organization"}
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[560] leading-[1.02] tracking-[-0.05em]">
            Invoice &amp; Payslip Studio
          </h1>
          <p className="m-0 max-w-[760px] text-[13.5px] text-ds-muted">
            Draft branded contractor payslips or vendor invoices with AI or a manual line-item
            builder, customize reusable organization templates, preview live, print or export a clean
            PDF, and queue saved invoices into the Payroll Run workflow.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={ui.btnSecondary}
            onClick={() => openDraftPreview(false)}
          >
            <Eye size={14} /> Preview document
          </button>
          <button
            type="button"
            className={ui.btnAccent}
            onClick={() => {
              setEditorOpen(true);
            }}
          >
            <Plus size={14} /> New invoice
          </button>
          <Link href="/employer" className={ui.btnSecondary}>
            Open Payroll Run <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Invoice studio statistics">
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ds-muted">Saved invoices</span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-blue-soft text-ds-blue">
              <FileText size={16} />
            </span>
          </div>
          <div className="mt-3 text-[28px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">{savedInvoices.length}</div>
          <div className="mt-1.5 text-[11.5px] text-ds-faint">
            {outstandingCount} awaiting send · {sentCount} sent
          </div>
        </div>
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ds-muted">Emailed invoices</span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-green-soft text-ds-green">
              <Mail size={16} />
            </span>
          </div>
          <div className="mt-3 text-[28px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">{emailedCount}</div>
          <div className="mt-1.5 text-[11.5px] text-ds-faint">Dispatched to contractor inbox</div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ds-surface-muted">
            <div className="h-full rounded-full bg-ds-green" style={{ width: `${emailedRatio}%` }} />
          </div>
        </div>
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ds-muted">Templates available</span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-violet-soft text-ds-violet">
              <Sparkles size={16} />
            </span>
          </div>
          <div className="mt-3 text-[28px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">{templateCount}</div>
          <div className="mt-1.5 text-[11.5px] text-ds-faint">Reusable branded layouts</div>
        </div>
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ds-muted">Currencies billed</span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-teal-soft text-ds-teal-ink">
              <Wallet size={16} />
            </span>
          </div>
          <div className="mt-3 text-[28px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">{invoiceCurrencies.length}</div>
          <div className="mt-1.5 truncate text-[11.5px] text-ds-faint">
            {invoiceCurrencies.length > 0 ? invoiceCurrencies.join(" · ") : "No invoices saved yet"}
          </div>
        </div>
      </section>

      <section
        className="mt-4 rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card sm:p-5"
        aria-labelledby="saved-invoices-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="m-0 text-[11.5px] font-medium text-ds-faint">Organization invoices</p>
            <h2
              id="saved-invoices-heading"
              className="mb-0 mt-1 text-[17px] font-[560] tracking-[-0.03em]"
            >
              Saved Invoices
            </h2>
          </div>
          <span className="rounded-full border border-ds-line bg-ds-surface-soft px-2.5 py-1 text-[11px] font-medium text-ds-muted">
            {data?.invoices.length ?? 0} saved
          </span>
        </div>

        {data && data.invoices.length === 0 ? (
          <div className="mt-4 rounded-[12px] border border-dashed border-ds-line-strong/80 bg-ds-surface-soft px-4 py-8 text-center">
            <FileText size={24} className="mx-auto text-ds-faint" aria-hidden="true" />
            <p className="m-0 mt-2 text-[13px] font-medium text-ds-ink">No saved invoices yet</p>
            <p className="mx-auto mb-0 mt-1 max-w-[420px] text-[12px] text-ds-muted">
              Generate an AI draft or build manually, then save it to this organization.
            </p>
          </div>
        ) : null}

        {data && data.invoices.length > 0 ? (
          <div className="mt-4 overflow-x-auto rounded-[12px] border border-ds-line">
            <table className="w-full border-collapse" aria-label="Saved invoices">
              <thead>
                <tr>
                  <th className="whitespace-nowrap border-b border-ds-line bg-ds-surface-soft px-3.5 py-2.5 text-left text-[11.5px] font-medium text-ds-muted">
                    Invoice
                  </th>
                  <th className="whitespace-nowrap border-b border-ds-line bg-ds-surface-soft px-3.5 py-2.5 text-left text-[11.5px] font-medium text-ds-muted">
                    Recipient
                  </th>
                  <th className="whitespace-nowrap border-b border-ds-line bg-ds-surface-soft px-3.5 py-2.5 text-right text-[11.5px] font-medium text-ds-muted">
                    Total
                  </th>
                  <th className="whitespace-nowrap border-b border-ds-line bg-ds-surface-soft px-3.5 py-2.5 text-left text-[11.5px] font-medium text-ds-muted">
                    Status
                  </th>
                  <th className="whitespace-nowrap border-b border-ds-line bg-ds-surface-soft px-3.5 py-2.5 text-left text-[11.5px] font-medium text-ds-muted">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.invoices.map((invoice: StoredInvoice) => (
                  <tr key={invoice.id} className="align-top transition-colors hover:bg-ds-surface-soft/60">
                    <td className="border-b border-ds-line/70 px-3.5 py-3.5">
                      <div className="whitespace-nowrap text-[11.5px] font-medium tabular-nums text-ds-ink">
                        {invoice.id}
                      </div>
                      <div className="mt-1 text-[11px] tabular-nums text-ds-faint">
                        {formatTimestamp(invoice.createdAt)}
                      </div>
                    </td>
                    <td className="border-b border-ds-line/70 px-3.5 py-3.5">
                      <div className="text-[12.5px] font-medium text-ds-ink">
                        {invoice.recipientName}
                      </div>
                      <div
                        className="mt-0.5 max-w-[220px] truncate text-[11px] text-ds-faint"
                        title={invoice.recipientEmail}
                      >
                        {invoice.recipientEmail}
                      </div>
                    </td>
                    <td className="whitespace-nowrap border-b border-ds-line/70 px-3.5 py-3.5 text-right text-[12px] font-medium tabular-nums text-ds-ink">
                      {formatLocalAmount(invoice.currency, invoice.totalAmount)}
                    </td>
                    <td className="border-b border-ds-line/70 px-3.5 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                          invoice.status === "sent"
                            ? "border-ds-green/15 bg-ds-green-soft text-ds-green"
                            : invoice.status === "queued"
                              ? "border-ds-amber/15 bg-ds-amber-soft text-ds-amber"
                              : "border-ds-line bg-ds-surface-soft text-ds-muted"
                        }`}
                      >
                        {invoice.status}
                      </span>
                    </td>
                    <td className="border-b border-ds-line/70 px-3.5 py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openSavedInvoicePreview(invoice.id)}
                          aria-label={`Preview invoice ${invoice.id}`}
                          className={`${ui.btnSmallSecondary} px-2.5 py-1.5 text-[11.5px]`}
                        >
                          <Eye size={12} /> Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSendInvoiceEmail(invoice)}
                          disabled={sendingEmailId === invoice.id}
                          className="inline-flex items-center gap-1.5 rounded-[10px] border border-ds-blue/20 bg-ds-blue-soft px-2.5 py-1.5 text-[11.5px] font-medium text-ds-blue disabled:opacity-50"
                        >
                          <Mail size={12} />{" "}
                          {sendingEmailId === invoice.id
                            ? "Sending email…"
                            : "Send to Employee Email"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCreateDraftFromInvoice(invoice)}
                          disabled={draftBusyId === invoice.id}
                          className={`${ui.btnSmallSecondary} px-2.5 py-1.5 text-[11.5px]`}
                        >
                          <FileText size={12} />{" "}
                          {draftBusyId === invoice.id
                            ? "Creating draft…"
                            : "Create Payroll Draft"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>


      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title="New Invoice & Payslip"
        description="Draft with AI or manually, customize the reusable template and review line-item totals before saving."
        size="xl"
        footer={
          <>
            <button
              type="button"
              className={ui.btnSecondary}
              onClick={() => setEditorOpen(false)}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="button"
              className={ui.btnSecondary}
              onClick={() => openDraftPreview(true)}
            >
              <Eye size={14} /> Preview document
            </button>
            <button type="button" className={ui.btnSecondary} onClick={() => window.print()}>
              <Printer size={14} /> Print / Export PDF
            </button>
            <button type="submit" form="invoice-form" disabled={saving} className={ui.btnAccent}>
              <CheckCircle2 size={14} /> {saving ? "Saving invoice…" : "Save Invoice"}
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <form
            id="invoice-form"
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void handleSaveInvoice();
            }}
          >
            <section className="rounded-[16px] border border-ds-line bg-ds-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="m-0 text-[9.5px] text-ds-faint">
                  Creation mode
                </p>
                <h2 className="mb-0 mt-1 text-[17px] font-semibold tracking-[-0.03em]">
                  Draft a branded document
                </h2>
              </div>
              <div className="inline-flex rounded-[10px] border border-ds-line bg-ds-surface-soft p-1" role="group" aria-label="Invoice creation mode">
                <button
                  type="button"
                  aria-pressed={mode === "ai"}
                  onClick={() => setMode("ai")}
                  className={`rounded-[10px] px-3 py-1.5 text-[12px] font-medium transition-colors ${
 mode === "ai" ? "bg-ds-surface-muted text-ds-ink" : "text-ds-muted hover:text-ds-ink"
 }`}
                >
                  AI Draft Generator
                </button>
                <button
                  type="button"
                  aria-pressed={mode === "manual"}
                  onClick={() => setMode("manual")}
                  className={`rounded-[10px] px-3 py-1.5 text-[12px] font-medium transition-colors ${
 mode === "manual" ? "bg-ds-surface-muted text-ds-ink" : "text-ds-muted hover:text-ds-ink"
 }`}
                >
                  Manual Builder
                </button>
              </div>
            </div>

            {mode === "ai" ? (
              <div className="mt-4 rounded-[12px] border border-ds-blue/20 bg-ds-blue-soft p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ds-blue">
                    <Sparkles size={13} /> Natural-language AI Draft Generation
                  </span>
                  {aiAdapter ? (
                    <span className="text-[10px] text-ds-faint">adapter: {aiAdapter}</span>
                  ) : (
                    <span className="text-[10px] text-ds-faint">Zod-validated · read-only AI</span>
                  )}
                </div>
                <label className="mt-2.5 block text-[12px] text-ds-muted" htmlFor="ai-invoice-prompt">
                  Describe the invoice or payslip
                </label>
                <textarea
                  id="ai-invoice-prompt"
                  rows={3}
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  className="mt-1.5 w-full rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-3 py-2 text-[12.5px] leading-relaxed text-ds-ink focus:outline-none focus:ring-2 focus:ring-ds-blue/15"
                  placeholder="e.g. Create a payslip for Ana Rojas (ana@example.com) for 1,200,000 CLP, milestone: November payroll, KYC verified, due 2026-12-20"
                />
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setPrompt(preset.prompt)}
                      className="rounded-full border border-ds-line bg-ds-surface-soft px-2.5 py-1 text-[11px] text-ds-muted transition-colors hover:bg-ds-surface-muted hover:text-ds-ink"
                    >
                      {preset.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => void handleGenerateDraft()}
                    disabled={aiBusy || prompt.trim().length < 3}
                    className="ml-auto inline-flex items-center gap-1.5 rounded-[8px] bg-ds-blue px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-40"
                  >
                    <Sparkles size={13} /> {aiBusy ? "Generating draft…" : "Generate AI Draft"}
                  </button>
                </div>
              </div>
            ) : (
              <p className="m-0 mt-3 rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5 text-[12px] text-ds-muted">
                Manual Builder: edit recipient details, currency, milestone, due date, notes and
                dynamic line items below. Subtotal and total recalculate automatically.
              </p>
            )}
          </section>

          <section className="mt-4 rounded-[16px] border border-ds-line bg-ds-surface p-4 sm:p-5" aria-labelledby="invoice-form-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="m-0 text-[9.5px] text-ds-faint">
                  Recipient &amp; line items
                </p>
                <h2 id="invoice-form-heading" className="mb-0 mt-1 text-[17px] font-semibold tracking-[-0.03em]">
                  Document Details
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-[11.5px] text-ds-muted">
                  Invoice Template
                  <select
                    aria-label="Invoice Template"
                    value={templateId}
                    onChange={(event) => setTemplateId(event.target.value)}
                    className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-1.5 text-[12px] text-ds-ink"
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
                  className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface-soft px-2.5 py-1.5 text-[11.5px] text-ds-muted hover:text-ds-ink"
                >
                  New custom template
                </button>
              </div>
            </div>

            {showTemplateForm ? (
              <div className="mt-3 rounded-[12px] border border-ds-line bg-ds-surface-soft p-3.5" aria-label="Custom template creator">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1 text-[11.5px] text-ds-muted">
                    Template Name
                    <input
                      value={templateName}
                      onChange={(event) => setTemplateName(event.target.value)}
                      placeholder="e.g. LatAm Retainer Template"
                      className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12.5px] text-ds-ink"
                    />
                  </label>
                  <label className="grid gap-1 text-[11.5px] text-ds-muted">
                    Accent Color
                    <input
                      value={accentColor}
                      onChange={(event) => setAccentColor(event.target.value)}
                      placeholder="#1D4ED8"
                      className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12.5px] text-ds-ink"
                    />
                  </label>
                  <label className="grid gap-1 text-[11.5px] text-ds-muted">
                    Legal Header
                    <input
                      value={legalHeader}
                      onChange={(event) => setLegalHeader(event.target.value)}
                      placeholder="Legal entity billing header"
                      className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12.5px] text-ds-ink"
                    />
                  </label>
                  <label className="grid gap-1 text-[11.5px] text-ds-muted">
                    Footer
                    <input
                      value={footer}
                      onChange={(event) => setFooter(event.target.value)}
                      placeholder="Payment instructions / footer"
                      className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12.5px] text-ds-ink"
                    />
                  </label>
                </div>
                <div className="mt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowTemplateForm(false)}
                    className="rounded-[10px] border border-ds-line-strong/80 px-3 py-1.5 text-[12px] text-ds-muted hover:text-ds-ink"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCreateTemplate()}
                    disabled={templateBusy || templateName.trim().length === 0 || !/^#[0-9a-fA-F]{6}$/.test(accentColor)}
                    className="rounded-[10px] bg-ds-blue px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-40"
                  >
                    {templateBusy ? "Creating template…" : "Create Template"}
                  </button>
                </div>
              </div>
            ) : null}

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-[11.5px] text-ds-muted">
                Recipient Name
                <input
                  value={recipientName}
                  onChange={(event) => setRecipientName(event.target.value)}
                  placeholder="e.g. Ana Rojas"
                  className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12.5px] text-ds-ink"
                />
              </label>
              <label className="grid gap-1 text-[11.5px] text-ds-muted">
                Recipient Email
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(event) => setRecipientEmail(event.target.value)}
                  placeholder="recipient@example.com"
                  className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12.5px] text-ds-ink"
                />
              </label>
              <label className="grid gap-1 text-[11.5px] text-ds-muted">
                Tax ID
                <input
                  value={taxId}
                  onChange={(event) => setTaxId(event.target.value)}
                  placeholder="CL-771234"
                  className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12px] text-ds-ink"
                />
              </label>
              <label className="grid gap-1 text-[11.5px] text-ds-muted">
                Currency
                <select
                  aria-label="Currency"
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value as InvoiceCurrency)}
                  className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12.5px] text-ds-ink"
                >
                  <option value="CLP">CLP (Chilean peso)</option>
                  <option value="TRY">TRY (Turkish lira)</option>
                  <option value="IDR">IDR (Indonesian rupiah)</option>
                  <option value="USD">USD (US dollar)</option>
                </select>
              </label>
              <label className="grid gap-1 text-[11.5px] text-ds-muted">
                Milestone
                <input
                  value={milestone}
                  onChange={(event) => setMilestone(event.target.value)}
                  placeholder="November remote payroll"
                  className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12.5px] text-ds-ink"
                />
              </label>
              <label className="grid gap-1 text-[11.5px] text-ds-muted">
                Due Date
                <input
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  placeholder="2026-12-20"
                  className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12.5px] text-ds-ink"
                />
              </label>
              <label className="flex items-center gap-2 self-end pb-1 text-[12px] text-ds-muted">
                <input
                  type="checkbox"
                  checked={kycVerified}
                  onChange={(event) => setKycVerified(event.target.checked)}
                  aria-label="KYC Verified"
                  className="h-4 w-4 accent-ds-blue"
                />
                KYC Verified
              </label>
              <label className="grid gap-1 text-[11.5px] text-ds-muted sm:col-span-2">
                Notes
                <input
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Optional payment note"
                  className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12.5px] text-ds-ink"
                />
              </label>
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="m-0 text-[13px] font-semibold text-ds-muted">Line items</h3>
                <button
                  type="button"
                  onClick={() => setLineItems((current) => [...current, newLineItem()])}
                  className="inline-flex items-center gap-1 rounded-[10px] border border-ds-line-strong/80 bg-ds-surface-soft px-2.5 py-1.5 text-[11.5px] text-ds-muted hover:text-ds-ink"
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
                      className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12px] text-ds-ink"
                    />
                    <input
                      aria-label={`Line item amount ${index + 1}`}
                      value={item.amount}
                      onChange={(event) => updateLineItem(item.key, { amount: event.target.value })}
                      inputMode="decimal"
                      placeholder="0.00"
                      className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-right text-[12px] text-ds-ink"
                    />
                    <button
                      type="button"
                      aria-label={`Remove line item ${index + 1}`}
                      onClick={() =>
                        setLineItems((current) =>
                          current.length > 1 ? current.filter((candidate) => candidate.key !== item.key) : current,
                        )
                      }
                      className="grid h-8 w-8 place-items-center rounded-[10px] border border-ds-red/15 bg-ds-red-soft text-ds-red bg-ds-red-soft"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between gap-3 rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5">
                <span className="text-[12px] text-ds-muted">
                  Subtotal / Total ({lineItems.length} line item{lineItems.length === 1 ? "" : "s"})
                </span>
                <span className="text-[14px] font-semibold text-ds-ink" data-testid="invoice-total">
                  {formattedTotal}
                </span>
              </div>
            </div>
          </section>
          </form>
        </div>
      </Modal>

      <Modal
        open={previewOpen}
        onClose={closePreview}
        title="Document Preview"
        description={
          previewModel.id
            ? `Saved invoice ${previewModel.id} rendered with its organization template.`
            : "Live WYSIWYG preview of the current draft and selected organization template."
        }
        size="xl"
        footer={
          <>
            <button type="button" className={ui.btnSecondary} onClick={closePreview}>
              {previewReturnToEditor ? "Back to editor" : "Close preview"}
            </button>
            <button type="button" className={ui.btnSecondary} onClick={() => window.print()}>
              <Printer size={14} /> Print / Export PDF
            </button>
          </>
        }
      >
        <div className="rounded-[16px] border border-ds-line bg-ds-canvas p-3 sm:p-6">
          <div
            className="invoice-print-root mx-auto max-w-[760px] overflow-hidden rounded-[16px] border border-ds-line bg-white text-ds-ink shadow-ds-card"
            data-testid="invoice-preview"
            aria-label="Live invoice preview"
          >
            <div className="h-1.5 w-full" style={{ backgroundColor: previewAccent }} />
            <div className="p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4 border-b border-ds-line pb-5">
                <div>
                  <div className="flex items-center gap-2 text-[14px] font-[560] tracking-[-0.02em] text-ds-ink">
                    <Building2 size={17} style={{ color: previewAccent }} />
                    {data?.organization.name ?? "Organization"}
                  </div>
                  <div className="mt-1 text-[12px] text-ds-muted">
                    {previewModel.template?.legalHeader ||
                      data?.organization.legalName ||
                      "Confidential Payroll Statement"}
                  </div>
                </div>
                <div className="text-right">
                  <div
                    className="inline-block rounded-full px-2.5 py-1 text-[11px] font-medium"
                    style={{ backgroundColor: `${previewAccent}1a`, color: previewAccent }}
                  >
                    {previewModel.currency} · Confidential
                  </div>
                  <div className="mt-2 text-[11.5px] text-ds-faint">
                    Due {previewModel.dueDate || "Not set"}
                  </div>
                  {previewModel.id ? (
                    <div className="mt-1 break-all text-[11px] tabular-nums text-ds-muted">
                      {previewModel.id}
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="text-[11px] font-medium text-ds-muted">Billed to</div>
                  <div className="mt-1 text-[14px] font-medium text-ds-ink">
                    {previewModel.recipientName || "Recipient Name"}
                  </div>
                  <div className="text-[12px] text-ds-muted">
                    {previewModel.recipientEmail || "recipient@example.com"}
                  </div>
                  <div className="mt-1 text-[11.5px] text-ds-muted">
                    Tax ID: {previewModel.taxId || "Not provided"} · KYC{" "}
                    {previewModel.kycVerified ? "verified" : "pending"}
                  </div>
                </div>
                <div className="sm:text-right">
                  <div className="text-[11px] font-medium text-ds-muted">Milestone</div>
                  <div className="mt-1 text-[12.5px] text-ds-ink">
                    {previewModel.milestone || "Services milestone"}
                  </div>
                </div>
              </div>

              <div className="mt-6 overflow-hidden rounded-[12px] border border-ds-line">
                <table className="w-full border-collapse text-left text-[12px]">
                  <thead>
                    <tr className="bg-ds-surface-soft">
                      <th className="px-3 py-2 text-[11px] font-medium text-ds-muted">Description</th>
                      <th className="px-3 py-2 text-right text-[11px] font-medium text-ds-muted">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewModel.lineItems.map((item) => (
                      <tr key={item.key} className="border-t border-ds-line">
                        <td className="px-3 py-2.5 text-ds-ink">{item.description || "Line item"}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-ds-ink">
                          {formatLocalAmount(previewModel.currency, Number(item.amount) || 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-5 flex items-end justify-between gap-4 border-t border-ds-line pt-4">
                <div className="max-w-[55%] text-[11.5px] leading-relaxed text-ds-muted">
                  {previewModel.notes ||
                    "Confidential B2B payment obligation. Salary and identity data remain off-chain."}
                </div>
                <div className="text-right">
                  <div className="text-[11px] font-medium text-ds-muted">Total due</div>
                  <div className="mt-1 text-[24px] font-[560] tracking-[-0.04em] tabular-nums text-ds-ink">
                    {previewModel.totalFormatted}
                  </div>
                </div>
              </div>
              <div className="mt-5 border-t border-ds-line pt-3 text-[11px] text-ds-faint">
                {previewModel.template?.footer ||
                  "Generated by Confide · Stellar Testnet settlement in USDC"}
              </div>
            </div>
          </div>
        </div>
      </Modal>
    </main>
  );
}
