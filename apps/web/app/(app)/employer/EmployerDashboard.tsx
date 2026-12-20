"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import Link from "next/link";
import { AuditResponseSchema } from "@/lib/audit/schema";
import type { AuditedPayoutItem, AuditResponse, ExtractedPayoutItem } from "@/lib/audit/schema";
import { countAnomalies, validateAuditItems } from "@/lib/audit/validator";
import { FxErrorResponseSchema, FxQuoteResponseSchema } from "@/lib/fx/schema";
import type { FxQuoteResponse } from "@/lib/fx/schema";
import { formatStroops } from "@/lib/fx/math";
import {
  SolvencyCheckResponseSchema,
  TreasuryWalletSummarySchema,
  isTerminalTransferStatus,
} from "@/lib/fystack/schema";
import type { TreasuryWalletSummary } from "@/lib/fystack/schema";
import {
  BatchLockPendingResponseSchema,
  BatchLockResponseSchema,
} from "@/lib/batches/schema";
import type {
  BatchLockPendingResponse,
  BatchLockResponse,
} from "@/lib/batches/schema";
import { ActiveOrgResponseSchema } from "@/lib/auth/schema";
import { PayrollDraftSchema } from "@/lib/drafts/schema";
import { StartPayrollRunResponseSchema } from "@/lib/payees/schema";
import { InvoiceListResponseSchema } from "@/lib/invoices/schema";
import type { StoredInvoice } from "@/lib/invoices/schema";
import { invoiceToPayoutItem } from "@/lib/invoices/mapping";
import { ui } from "@/lib/ui";

type RowState = AuditedPayoutItem & { rowKey: string };

type TreasuryCheckState = {
  treasurySufficient: boolean;
  treasuryUsdcStroops: string;
  shortfallStroops: string;
  treasuryTrustlineActive: boolean;
};

function apiErrorMessage(payload: unknown, fallback: string): string {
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

function apiErrorCode(payload: unknown): string | null {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof payload.error === "object" &&
    payload.error !== null &&
    "code" in payload.error &&
    typeof payload.error.code === "string"
  ) {
    return payload.error.code;
  }
  return null;
}

function withKeys(items: AuditedPayoutItem[]): RowState[] {
  return items.map((item, index) => ({
    ...item,
    rowKey: `${item.id}-${index}-${Math.random().toString(36).slice(2, 7)}`,
  }));
}

export default function EmployerDashboard() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [auditResponse, setAuditResponse] = useState<AuditResponse | null>(null);
  const [rows, setRows] = useState<RowState[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [approved, setApproved] = useState(false);
  const [policyCapUsd, setPolicyCapUsd] = useState(10000);
  const [fx, setFx] = useState<FxQuoteResponse | null>(null);
  const [fxLoading, setFxLoading] = useState(false);
  const [fxError, setFxError] = useState<string | null>(null);
  const [locking, setLocking] = useState(false);
  const [lockError, setLockError] = useState<string | null>(null);
  const [lockedBatch, setLockedBatch] = useState<BatchLockResponse | null>(null);
  const [pendingBatch, setPendingBatch] = useState<BatchLockPendingResponse | null>(null);
  const [refreshingFunding, setRefreshingFunding] = useState(false);
  const [copiedInvoice, setCopiedInvoice] = useState<string | null>(null);
  const [treasury, setTreasury] = useState<TreasuryWalletSummary | null>(null);
  const [treasuryLoading, setTreasuryLoading] = useState(false);
  const [treasuryProvisioning, setTreasuryProvisioning] = useState(false);
  const [treasuryError, setTreasuryError] = useState<string | null>(null);
  const [treasuryCheck, setTreasuryCheck] = useState<TreasuryCheckState | null>(null);
  const [treasuryBlockError, setTreasuryBlockError] = useState<string | null>(null);
  const [showStudioImport, setShowStudioImport] = useState(false);
  const [studioInvoices, setStudioInvoices] = useState<StoredInvoice[]>([]);
  const [studioSelection, setStudioSelection] = useState<string[]>([]);
  const [studioImportLoading, setStudioImportLoading] = useState(false);
  const [studioImportError, setStudioImportError] = useState<string | null>(null);
  const [studioImportMessage, setStudioImportMessage] = useState<string | null>(null);
  const [intakeSource, setIntakeSource] = useState<
    "manual" | "payee-directory" | "invoice-import"
  >("manual");
  const [draftId, setDraftId] = useState<string | null>(null);
  const [draftBusy, setDraftBusy] = useState(false);
  const [draftFeedback, setDraftFeedback] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);

  const counts = useMemo(() => countAnomalies(rows), [rows]);
  const approveDisabled = rows.length === 0 || counts.hasBlockingErrors || loading;
  const treasuryReady =
    treasuryCheck?.treasurySufficient === true && treasuryCheck.treasuryTrustlineActive === true;

  useEffect(() => {
    void handleLoadTreasury();
    void handleLoadOrgPolicy();
    const handler = () => {
      void handleLoadTreasury();
      void handleLoadOrgPolicy();
    };
    window.addEventListener("confide:org-switch", handler);
    return () => window.removeEventListener("confide:org-switch", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleLoadOrgPolicy() {
    try {
      const response = await fetch("/api/orgs/active");
      if (!response.ok) return;
      const parsed = ActiveOrgResponseSchema.safeParse(await response.json());
      if (parsed.success) {
        setPolicyCapUsd(parsed.data.org.defaultPolicyCapUsd);
      }
    } catch {
      // Keep the configured fallback cap if the organization policy is unreachable.
    }
  }

  function toExtractedPayload(items: readonly RowState[]): ExtractedPayoutItem[] {
    return items.map(({ rowKey: _rowKey, anomalies: _anomalies, ...item }) => item);
  }

  function invalidateApproval() {
    setApproved(false);
    setFx(null);
    setFxError(null);
    setLockError(null);
    setLockedBatch(null);
    setPendingBatch(null);
    setTreasuryCheck(null);
    setTreasuryBlockError(null);
    setDraftId(null);
    setDraftFeedback(null);
    setDraftError(null);
  }

  async function handleLoadTreasury() {
    setTreasuryLoading(true);
    setTreasuryError(null);
    try {
      const response = await fetch("/api/treasury");
      const payload: unknown = await response.json();
      if (response.status === 404) {
        setTreasury(null);
        return;
      }
      if (!response.ok) {
        setTreasuryError(apiErrorMessage(payload, `Treasury read failed with HTTP ${response.status}`));
        return;
      }
      const parsed = TreasuryWalletSummarySchema.safeParse(payload);
      if (!parsed.success) {
        setTreasuryError("Treasury wallet response failed schema validation");
        return;
      }
      setTreasury(parsed.data);
    } catch (err) {
      setTreasuryError(err instanceof Error ? err.message : "Network error reading MPC treasury");
    } finally {
      setTreasuryLoading(false);
    }
  }

  async function handleProvisionTreasury() {
    setTreasuryProvisioning(true);
    setTreasuryError(null);
    try {
      const response = await fetch("/api/treasury/provision", { method: "POST" });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setTreasuryError(
          apiErrorMessage(payload, `Treasury provisioning failed with HTTP ${response.status}`),
        );
        return;
      }
      const parsed = TreasuryWalletSummarySchema.safeParse(payload);
      if (!parsed.success) {
        setTreasuryError("Treasury provisioning response failed schema validation");
        return;
      }
      setTreasury(parsed.data);
      if (approved && fx?.valid && fx.solvency.balanced) {
        await handleCheckTreasurySolvency(fx.totalUsdcStroops);
      }
    } catch (err) {
      setTreasuryError(err instanceof Error ? err.message : "Network error provisioning MPC treasury");
    } finally {
      setTreasuryProvisioning(false);
    }
  }

  async function handleRefreshTreasury() {
    setTreasuryLoading(true);
    setTreasuryError(null);
    try {
      const response = await fetch("/api/treasury/refresh", { method: "POST" });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setTreasuryError(
          apiErrorMessage(payload, `Treasury refresh failed with HTTP ${response.status}`),
        );
        return;
      }
      const parsed = TreasuryWalletSummarySchema.safeParse(payload);
      if (!parsed.success) {
        setTreasuryError("Treasury refresh response failed schema validation");
        return;
      }
      setTreasury(parsed.data);
      if (approved && fx?.valid && fx.solvency.balanced) {
        await handleCheckTreasurySolvency(fx.totalUsdcStroops);
      }
    } catch (err) {
      setTreasuryError(err instanceof Error ? err.message : "Network error refreshing MPC treasury");
    } finally {
      setTreasuryLoading(false);
    }
  }

  async function handleCheckTreasurySolvency(fundingTotalStroops: string) {
    try {
      const response = await fetch("/api/fx/solvency", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          items: toExtractedPayload(rows),
          fundingTotalStroops,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setTreasuryBlockError(
          apiErrorMessage(payload, `Treasury solvency check failed with HTTP ${response.status}`),
        );
        const parsedError = FxErrorResponseSchema.safeParse(payload);
        const solvency = parsedError.success ? parsedError.data.error.solvency : undefined;
        if (solvency) {
          setTreasuryCheck({
            treasurySufficient: solvency.treasurySufficient === true,
            treasuryUsdcStroops: solvency.treasuryUsdcStroops ?? "0",
            shortfallStroops: solvency.shortfallStroops ?? "0",
            treasuryTrustlineActive: solvency.treasuryTrustlineActive === true,
          });
        }
        if (parsedError.success && parsedError.data.error.code.startsWith("TREASURY_")) {
          await handleLoadTreasury();
        }
        return;
      }
      const parsed = SolvencyCheckResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setTreasuryBlockError("Treasury solvency response failed schema validation");
        return;
      }
      setTreasury(parsed.data.treasury);
      setTreasuryCheck({
        treasurySufficient: parsed.data.solvency.treasurySufficient === true,
        treasuryUsdcStroops: parsed.data.solvency.treasuryUsdcStroops ?? "0",
        shortfallStroops: parsed.data.solvency.shortfallStroops ?? "0",
        treasuryTrustlineActive: parsed.data.solvency.treasuryTrustlineActive === true,
      });
      setTreasuryBlockError(null);
    } catch (err) {
      setTreasuryBlockError(
        err instanceof Error ? err.message : "Network error checking MPC treasury reserves",
      );
    }
  }

  async function handleSaveDraft() {
    if (rows.length === 0) return;
    setDraftBusy(true);
    setDraftError(null);
    setDraftFeedback(null);
    try {
      const response = await fetch("/api/drafts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          source: intakeSource,
          items: toExtractedPayload(rows),
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setDraftError(apiErrorMessage(payload, `Saving payroll draft failed with HTTP ${response.status}`));
        return;
      }
      const parsed = PayrollDraftSchema.safeParse(payload);
      if (!parsed.success) {
        setDraftError("Payroll draft response failed schema validation");
        return;
      }
      setDraftId(parsed.data.id);
      setDraftFeedback(`Saved payroll draft ${parsed.data.id} (${parsed.data.auditSummary.errorCount} error(s))`);
    } catch (err) {
      setDraftError(err instanceof Error ? err.message : "Network error saving payroll draft");
    } finally {
      setDraftBusy(false);
    }
  }

  async function handleSubmitDraft() {
    if (!draftId) {
      setDraftError("Save the payroll draft before submitting it for approval");
      return;
    }
    setDraftBusy(true);
    setDraftError(null);
    setDraftFeedback(null);
    try {
      const response = await fetch(`/api/drafts/${encodeURIComponent(draftId)}/submit`, {
        method: "POST",
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setDraftError(apiErrorMessage(payload, `Submitting payroll draft failed with HTTP ${response.status}`));
        return;
      }
      const parsed = PayrollDraftSchema.safeParse(payload);
      if (!parsed.success) {
        setDraftError("Payroll draft submit response failed schema validation");
        return;
      }
      setDraftFeedback(`Payroll draft ${parsed.data.id} submitted for approval (${parsed.data.totalUsdc} USDC)`);
      setFx(parsed.data.quoteSnapshot);
    } catch (err) {
      setDraftError(err instanceof Error ? err.message : "Network error submitting payroll draft");
    } finally {
      setDraftBusy(false);
    }
  }

  async function handleLockBatch() {
    if (!fx || !fx.valid || !fx.solvency.balanced || !treasuryReady) return;
    setLocking(true);
    setLockError(null);
    try {
      const response = await fetch("/api/batches/lock", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          items: toExtractedPayload(rows),
          fundingTotalStroops: fx.totalUsdcStroops,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setLockError(apiErrorMessage(payload, `Batch lock failed with HTTP ${response.status}`));
        return;
      }
      if (response.status === 202) {
        const parsedPending = BatchLockPendingResponseSchema.safeParse(payload);
        if (!parsedPending.success) {
          setLockError("Batch funding pending response failed schema validation");
          return;
        }
        setPendingBatch(parsedPending.data);
        setLockedBatch(null);
        return;
      }
      const parsed = BatchLockResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setLockError("Batch lock response failed schema validation");
        return;
      }
      setLockedBatch(parsed.data);
      setPendingBatch(null);
      await handleLoadTreasury();
    } catch (err) {
      setLockError(err instanceof Error ? err.message : "Network error locking batch");
    } finally {
      setLocking(false);
    }
  }

  async function handleRefreshFunding() {
    if (!pendingBatch || refreshingFunding) return;
    setRefreshingFunding(true);
    setLockError(null);
    try {
      const response = await fetch(
        `/api/batches/${encodeURIComponent(pendingBatch.batchId)}/funding/refresh`,
        { method: "POST" },
      );
      const payload: unknown = await response.json();
      if (response.status === 202) {
        const parsedPending = BatchLockPendingResponseSchema.safeParse(payload);
        if (!parsedPending.success) {
          setLockError("Fystack funding refresh response failed schema validation");
          return;
        }
        setPendingBatch(parsedPending.data);
        return;
      }
      if (!response.ok) {
        const code = apiErrorCode(payload);
        setLockError(apiErrorMessage(payload, `Fystack funding refresh failed with HTTP ${response.status}`));
        if (code === "FSTACK_TRANSFER_FAILED" || code === "FSTACK_TRANSFER_CANCELLED") {
          setPendingBatch(null);
        }
        return;
      }
      const parsed = BatchLockResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setLockError("Fystack funding completion response failed schema validation");
        return;
      }
      setLockedBatch(parsed.data);
      setPendingBatch(null);
      await handleLoadTreasury();
    } catch (err) {
      setLockError(err instanceof Error ? err.message : "Network error refreshing Fystack funding");
    } finally {
      setRefreshingFunding(false);
    }
  }

  async function handleCopyClaimLink(invoiceId: string, link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedInvoice(invoiceId);
    } catch {
      setCopiedInvoice(invoiceId);
    }
  }

  function applyAuditedItems(nextItems: AuditedPayoutItem[]) {
    setRows(withKeys(nextItems));
  }

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("confide:payee-intake");
      if (!raw) return;
      window.localStorage.removeItem("confide:payee-intake");
      const parsed = StartPayrollRunResponseSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) return;
      setPolicyCapUsd(parsed.data.summary.policyCapUsd);
      setAuditResponse(null);
      setIntakeSource("payee-directory");
      invalidateApproval();
      applyAuditedItems(parsed.data.items);
      setStudioImportMessage(
        `Loaded ${parsed.data.items.length} payee row(s) from the Payee Directory`,
      );
    } catch {
      // Ignore malformed local intake handoff.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleOpenStudioImport() {
    setShowStudioImport(true);
    setStudioImportLoading(true);
    setStudioImportError(null);
    try {
      const response = await fetch("/api/invoices");
      const payload: unknown = await response.json();
      if (!response.ok) {
        setStudioImportError(apiErrorMessage(payload, `Could not load Studio invoices (HTTP ${response.status})`));
        setStudioInvoices([]);
        setStudioSelection([]);
        return;
      }
      const parsed = InvoiceListResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setStudioImportError("Studio invoice list failed schema validation");
        setStudioInvoices([]);
        setStudioSelection([]);
        return;
      }
      const saved = parsed.data.invoices.filter((invoice) => invoice.status !== "draft");
      setStudioInvoices(saved);
      setStudioSelection(saved.map((invoice) => invoice.id));
    } catch (err) {
      setStudioImportError(err instanceof Error ? err.message : "Network error loading Studio invoices");
    } finally {
      setStudioImportLoading(false);
    }
  }

  function handleImportStudioInvoices() {
    const selected = studioInvoices.filter((invoice) => studioSelection.includes(invoice.id));
    if (selected.length === 0) {
      setStudioImportError("Select at least one saved Studio invoice to import");
      return;
    }
    invalidateApproval();
    applyAuditedItems(
      validateAuditItems(
        selected.map((invoice) => invoiceToPayoutItem(invoice)),
        { policyCapUsd },
      ),
    );
    setAuditResponse(null);
    setStudioImportMessage(
      `Imported ${selected.length} invoice${selected.length === 1 ? "" : "s"} from Invoice Studio`,
    );
    setIntakeSource("invoice-import");
    setFiles([]);
    setShowStudioImport(false);
    for (const invoice of selected) {
      void fetch(`/api/invoices/${encodeURIComponent(invoice.id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "queued" }),
      }).catch(() => undefined);
    }
  }

  async function uploadFiles(selected: File[]) {
    setLoading(true);
    setError(null);
    invalidateApproval();
    try {
      const formData = new FormData();
      for (const item of selected) {
        formData.append("file", item);
      }
      const response = await fetch("/api/audit", { method: "POST", body: formData });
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
            : `Audit failed with HTTP ${response.status}`;
        setError(message);
        setRows([]);
        setAuditResponse(null);
        return;
      }
      const parsedAudit = AuditResponseSchema.safeParse(payload);
      if (!parsedAudit.success) {
        setError("Audit response failed schema validation");
        setRows([]);
        setAuditResponse(null);
        return;
      }
      const audit: AuditResponse = parsedAudit.data;
      setAuditResponse(audit);
      setPolicyCapUsd(audit.summary.policyCapUsd);
      setIntakeSource("manual");
      applyAuditedItems(audit.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error during audit");
    } finally {
      setLoading(false);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    setFiles(selected);
  }

  async function handleRunAudit() {
    if (files.length === 0) {
      setError("Choose a CSV payroll file or vendor invoice PDF/image first");
      return;
    }
    await uploadFiles(files);
  }

  async function handleLoadSample() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/sample_payroll_q4.csv");
      const blob = await response.blob();
      const sample = new File([blob], "sample_payroll_q4.csv", { type: "text/csv" });
      setFiles([sample]);
      await uploadFiles([sample]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load sample CSV");
      setLoading(false);
    }
  }

  function recompute(nextRows: RowState[]) {
    invalidateApproval();
    const validated = validateAuditItems(toExtractedPayload(nextRows), { policyCapUsd });
    setRows(
      validated.map((item, index) => ({
        ...item,
        rowKey: nextRows[index]?.rowKey ?? `${item.id}-${index}`,
      })),
    );
  }

  async function handleFetchFxQuotes() {
    setFxLoading(true);
    setFxError(null);
    try {
      const response = await fetch("/api/fx/quote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ items: toExtractedPayload(rows) }),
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
            : `FX pricing failed with HTTP ${response.status}`;
        setFxError(message);
        setFx(null);
        return;
      }
      const parsedFx = FxQuoteResponseSchema.safeParse(payload);
      if (!parsedFx.success) {
        setFxError("FX quote response failed schema validation");
        setFx(null);
        return;
      }
      setFx(parsedFx.data);
      setTreasuryCheck(null);
      setTreasuryBlockError(null);
      if (parsedFx.data.valid && parsedFx.data.solvency.balanced) {
        await handleCheckTreasurySolvency(parsedFx.data.totalUsdcStroops);
      }
    } catch (err) {
      setFxError(err instanceof Error ? err.message : "Network error fetching FX quotes");
    } finally {
      setFxLoading(false);
    }
  }

  function handleRemoveRow(rowKey: string) {
    recompute(rows.filter((row) => row.rowKey !== rowKey));
  }

  function handleVerifyKyc(rowKey: string) {
    recompute(
      rows.map((row) =>
        row.rowKey === rowKey
          ? {
              ...row,
              kycVerified: true,
              taxId: row.taxId && row.taxId.trim() !== "" ? row.taxId : "VERIFIED-ON-FILE",
            }
          : row,
      ),
    );
  }

  function handleAmountChange(rowKey: string, value: string) {
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount <= 0) return;
    recompute(rows.map((row) => (row.rowKey === rowKey ? { ...row, localAmount: amount } : row)));
  }

  function handleTaxIdChange(rowKey: string, value: string) {
    recompute(rows.map((row) => (row.rowKey === rowKey ? { ...row, taxId: value } : row)));
  }

  function handleToggleKyc(rowKey: string) {
    recompute(
      rows.map((row) => (row.rowKey === rowKey ? { ...row, kycVerified: !row.kycVerified } : row)),
    );
  }

  const maxQuoteAmount = useMemo(() => {
    if (!fx || fx.quotes.length === 0) return 1;
    return Math.max(...fx.quotes.map((quote) => Number(quote.amountUsdc) || 0), 1);
  }, [fx]);

  const escrowState = lockedBatch
    ? "Funded"
    : approved
      ? "Approved"
      : counts.hasBlockingErrors && rows.length > 0
        ? "Blocked"
        : "Draft";

  const workflowSteps = [
    { index: "01", label: "Intake & AI Audit" },
    { index: "02", label: "Review & Resolve" },
    { index: "03", label: "Reflector FX & Solvency" },
    { index: "04", label: "MPC Funding & Lock" },
  ] as const;
  const currentWorkflowStep = lockedBatch || pendingBatch
    ? 4
    : fx
      ? 4
      : approved
        ? 3
        : rows.length > 0
          ? 2
          : 1;

  const barColors = [
    "bg-[linear-gradient(90deg,#7c7cf8,#a6a6ff)]",
    "bg-[linear-gradient(90deg,#ffd166,#ffe6a1)]",
    "bg-[linear-gradient(90deg,#39e6a2,#9df3d4)]",
    "bg-[linear-gradient(90deg,#c8f169,#e3fca6)]",
  ];

  return (
    <main
      data-ready={hydrated ? "true" : "false"}
      className="mx-auto max-w-[1320px] px-4 pb-14 pt-[34px] sm:px-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-[18px] pb-[26px] pt-2.5">
        <div>
          <p className={ui.eyebrow}>Employer workspace · Stellar Testnet</p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[620] leading-[1.02] tracking-[-0.05em]">
            Confidential Payroll &amp; Vendor Escrow
          </h1>
          <p className="m-0 max-w-[620px] text-[13.5px] text-muted">
            Upload a payroll CSV or vendor invoice PDF/image. The AI auditor is strictly read-only and
            deterministic checks gate approval, FX pricing and on-chain commitment.
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-[7px]">
          <span className={ui.chip}>Read-only AI</span>
          <span className={ui.chip}>Groth16 · BN254</span>
          <span className={ui.chipAccent}>100% solvency gate</span>
        </div>
      </div>

      <ol
        className="mb-5 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-4"
        aria-label="Payroll workflow progress"
        data-testid="payroll-stepper"
      >
        {workflowSteps.map((step, index) => {
          const stepNumber = index + 1;
          const state =
            stepNumber < currentWorkflowStep || (lockedBatch && stepNumber === 4)
              ? "complete"
              : stepNumber === currentWorkflowStep
                ? "current"
                : "upcoming";
          return (
            <li
              key={step.index}
              data-state={state}
              className={`flex items-center gap-2.5 rounded-[11px] border px-3 py-2.5 ${
                state === "current"
                  ? "border-acid/35 bg-acid/[0.08]"
                  : state === "complete"
                    ? "border-emerald-glow/25 bg-emerald-glow/[0.06]"
                    : "border-white/[0.08] bg-white/[0.02]"
              }`}
            >
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-[7px] font-mono text-[10px] ${
                  state === "current"
                    ? "bg-acid text-black"
                    : state === "complete"
                      ? "bg-emerald-glow/20 text-emerald-200"
                      : "border border-white/12 text-dim"
                }`}
              >
                {step.index}
              </span>
              <span
                className={`text-[12px] font-medium ${
                  state === "upcoming" ? "text-muted" : "text-ink"
                }`}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>

      <section className="mb-5 grid grid-cols-1 gap-3 min-[1100px]:grid-cols-4" aria-label="Workflow summary">
        <div className={ui.metricCard}>
          <span className={ui.metricLabel}>Payroll rows</span>
          <span className={ui.metricValue}>{rows.length}</span>
          <span className={ui.metricSub}>{files[0]?.name ?? "No file selected"}</span>
        </div>
        <div className={ui.metricCard}>
          <span className={ui.metricLabel}>Unresolved errors</span>
          <span
            className={`${ui.metricValue} ${counts.errors > 0 ? "text-red-glow" : "text-emerald-glow"}`}
          >
            {counts.errors}
          </span>
          <span className={ui.metricSub}>{counts.warnings} warning(s) in batch</span>
        </div>
        <div className={ui.metricCard}>
          <span className={ui.metricLabel}>Oracle quotes</span>
          <span className={ui.metricValue}>{fx ? `${fx.quotes.length}/${rows.length}` : "—"}</span>
          <span className={ui.metricSub}>
            {fx ? (fx.valid ? "Fresh & solvent" : "Needs review") : "Awaiting FX fetch"}
          </span>
        </div>
        <div className={ui.metricCard}>
          <span className={ui.metricLabel}>Escrow state</span>
          <span className={`${ui.metricValue} text-[15px] leading-[1.5] tracking-[-0.02em]`}>
            {escrowState}
          </span>
          <span className={ui.metricSub}>{lockedBatch ? lockedBatch.batchId : "Not yet committed"}</span>
        </div>
      </section>

      <section className={ui.card} aria-labelledby="upload-heading">
        <div className={ui.sectionHead}>
          <div className={ui.sectionHeadLeft}>
            <span className={ui.stepIndex}>01</span>
            <div>
              <h2 id="upload-heading" className={ui.stepTitle}>
                Intake &amp; AI Audit
              </h2>
              <p className={ui.stepDesc}>
                Upload payroll CSVs or vendor invoice PDFs/PNGs. Structured extraction is followed by
                deterministic validation.
              </p>
            </div>
          </div>
        </div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3.5 rounded-[11px] border border-dashed border-white/[0.18] bg-white/[0.018] p-4">
          <div>
            <label htmlFor="audit-file" className="block text-[13px] font-medium text-ink">
              Payroll CSV or vendor invoice (PDF/PNG/JPEG)
              <span className="ml-1.5 font-mono text-[10px] text-dim">multi-file · read-only AI</span>
            </label>
            <p className={`${ui.muted} mt-1`}>
              The AI auditor never receives keys or signs transactions.
            </p>
          </div>
          <input
            id="audit-file"
            ref={fileInputRef}
            className="max-w-[260px] cursor-pointer rounded-lg border border-white/[0.08] bg-elevated p-[7px] text-[11.5px] text-muted"
            type="file"
            multiple
            accept=".csv,text/csv,.pdf,application/pdf,image/png,image/jpeg"
            onChange={handleFileChange}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button className={ui.btn} onClick={handleRunAudit} disabled={loading || files.length === 0}>
            {loading ? "Auditing…" : "Run AI Audit"}
          </button>
          <button className={ui.btnSecondary} onClick={handleLoadSample} disabled={loading}>
            Load sample Q4 payroll
          </button>
          <button className={ui.btnSecondary} onClick={() => void handleOpenStudioImport()} disabled={loading}>
            Import Invoices from Studio
          </button>
        </div>
        {studioImportMessage ? (
          <p className={`${ui.alertBase} ${ui.alertSuccess}`} role="status">
            {studioImportMessage}
          </p>
        ) : null}
        {files.length > 0 ? (
          <p className="mb-0 mt-2.5 font-mono text-[10.5px] text-muted">
            Selected: {files.map((selected) => selected.name).join(", ")}
          </p>
        ) : null}
        {error ? (
          <p className={`${ui.alertBase} ${ui.alertError} mt-3`} role="alert">
            {error}
          </p>
        ) : null}
        {auditResponse ? (
          <p className={`${ui.muted} mb-0 mt-3`} role="status">
            Extracted {auditResponse.summary.count} item(s) from {auditResponse.document.fileName} via{" "}
            {auditResponse.document.adapter}. Errors: {counts.errors} · Warnings: {counts.warnings}
          </p>
        ) : null}
      </section>

      <section className={ui.card} aria-labelledby="review-heading">
        <div className={ui.sectionHead}>
          <div className={ui.sectionHeadLeft}>
            <span className={ui.stepIndex}>02</span>
            <div>
              <h2 id="review-heading" className={ui.stepTitle}>
                Review Rows &amp; Resolve Anomalies
              </h2>
              <p className={ui.stepDesc}>
                Blocking errors must reach zero. Warnings stay visible for explicit finance review.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={ui.badgeError} aria-label="Unresolved errors">
              {counts.errors} error(s)
            </span>
            <span className={ui.badgeWarn} aria-label="Warnings">
              {counts.warnings} warning(s)
            </span>
            <button
              className={ui.btnAccent}
              disabled={approveDisabled}
              onClick={() => {
                setApproved(true);
                setFx(null);
                setFxError(null);
              }}
            >
              Approve batch
            </button>
          </div>
        </div>
        {counts.hasBlockingErrors && rows.length > 0 ? (
          <p className={`${ui.alertBase} ${ui.alertError} mt-3`} role="alert">
            Approval is blocked while unresolved blocking errors remain.
          </p>
        ) : null}
        {approved ? (
          <p className={`${ui.alertBase} ${ui.alertSuccess} mt-3`} role="status">
            Batch approved. Ready for Reflector FX pricing.
          </p>
        ) : null}
        {rows.length > 0 ? (
          <div className="mt-3 rounded-[11px] border border-white/[0.08] bg-white/[0.02] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={ui.btnSmallSecondary}
                disabled={draftBusy}
                onClick={() => void handleSaveDraft()}
                data-testid="save-payroll-draft"
              >
                Save as payroll draft
              </button>
              <button
                type="button"
                className={ui.btnSmallSecondary}
                disabled={draftBusy || !draftId}
                onClick={() => void handleSubmitDraft()}
                data-testid="submit-payroll-draft"
              >
                Submit draft for approval
              </button>
              <Link href="/dashboard/approvals" className="text-[11.5px] text-acid hover:underline">
                Open Approval Queue →
              </Link>
            </div>
            {draftFeedback ? (
              <p className="mb-0 mt-2 text-[11.5px] text-emerald-200" role="status">
                {draftFeedback}
              </p>
            ) : null}
            {draftError ? (
              <p className="mb-0 mt-2 text-[11.5px] text-red-200" role="alert">
                {draftError}
              </p>
            ) : null}
          </div>
        ) : null}
        {rows.length === 0 ? (
          <p className={`${ui.muted} mb-0`}>
            No audited rows yet. Upload a file or load the sample Q4 payroll.
          </p>
        ) : (
          <div className={`${ui.tableWrap} mt-3`}>
            <table className={ui.table} aria-label="Audited payout rows">
              <thead>
                <tr>
                  <th className={ui.th}>Invoice ID</th>
                  <th className={ui.th}>Recipient</th>
                  <th className={ui.th}>Currency</th>
                  <th className={ui.th}>Local amount</th>
                  <th className={ui.th}>KYC / Tax ID</th>
                  <th className={ui.th}>Milestone / Due</th>
                  <th className={ui.th}>Anomalies</th>
                  <th className={ui.th}>Resolve</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.rowKey}>
                    <td className={`${ui.td} font-mono`}>{row.id}</td>
                    <td className={`${ui.td} font-medium text-ink`}>{row.recipientLabel}</td>
                    <td className={ui.td}>
                      <span className="inline-flex rounded-[5px] border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10.5px] text-ink">
                        {row.localCurrency}
                      </span>
                    </td>
                    <td className={ui.td}>
                      <input
                        aria-label={`Amount for ${row.id}`}
                        className={ui.inputSmall}
                        type="number"
                        min="0"
                        step="0.01"
                        defaultValue={row.localAmount}
                        key={`${row.rowKey}-${row.localAmount}`}
                        onBlur={(event) => handleAmountChange(row.rowKey, event.target.value)}
                      />
                    </td>
                    <td className={ui.td}>
                      <label
                        className={`mb-1.5 flex items-center gap-1.5 text-[11.5px] ${
                          row.kycVerified ? "text-emerald-200" : "text-muted"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={row.kycVerified}
                          onChange={() => handleToggleKyc(row.rowKey)}
                          aria-label={`KYC verified for ${row.id}`}
                        />
                        {row.kycVerified ? "Verified" : "Unverified"}
                      </label>
                      <input
                        aria-label={`Tax ID for ${row.id}`}
                        className={ui.inputMono}
                        value={row.taxId ?? ""}
                        onChange={(event) => handleTaxIdChange(row.rowKey, event.target.value)}
                        placeholder="Tax ID"
                      />
                    </td>
                    <td className={ui.td}>
                      <div className="flex flex-col gap-[3px]">
                        <span>{row.milestone}</span>
                        <span className="text-[11px] text-dim">{row.dueDate ?? "No due date"}</span>
                      </div>
                    </td>
                    <td className={ui.td}>
                      {row.anomalies.length === 0 ? (
                        <span className={ui.badgeOk}>Clean</span>
                      ) : (
                        row.anomalies.map((anomaly, index) => (
                          <span
                            key={`${anomaly.code}-${index}`}
                            className={`${ui.anomalyBase} ${
                              anomaly.severity === "error" ? ui.anomalyError : ui.anomalyWarning
                            }`}
                            title={anomaly.message}
                          >
                            {anomaly.severity}: {anomaly.code} — {anomaly.message}
                          </span>
                        ))
                      )}
                    </td>
                    <td className={ui.td}>
                      <div className="flex flex-col items-start gap-1.5">
                        {(!row.kycVerified || !row.taxId) && (
                          <button
                            className={ui.btnSmallSecondary}
                            onClick={() => handleVerifyKyc(row.rowKey)}
                            aria-label={`Resolve missing KYC for ${row.id}`}
                          >
                            Verify KYC
                          </button>
                        )}
                        <button
                          className={ui.btnDanger}
                          onClick={() => handleRemoveRow(row.rowKey)}
                          aria-label={`Remove ${row.id}`}
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={ui.card} aria-labelledby="fx-heading">
        <div className={ui.sectionHead}>
          <div className={ui.sectionHeadLeft}>
            <span className={ui.stepIndex}>03</span>
            <div>
              <h2 id="fx-heading" className={ui.stepTitle}>
                Reflector Oracle FX Pricing &amp; 100% Solvency Check
              </h2>
              <p className={ui.stepDesc}>
                Price every approved row into exact USDC stroops with oracle freshness verification and a
                hard reserve invariant before escrow locking.
              </p>
            </div>
          </div>
          <button
            className={ui.btn}
            onClick={handleFetchFxQuotes}
            disabled={!approved || fxLoading || counts.hasBlockingErrors}
          >
            {fxLoading ? "Fetching quotes…" : "Fetch Reflector FX quotes"}
          </button>
        </div>
        <div
          className="mt-4 rounded-[11px] border border-white/[0.08] bg-white/[0.025] px-4 py-4"
          aria-label="Fystack MPC Treasury"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">
                Fystack MPC Treasury · Corporate custody · Stellar Testnet
              </div>
              <p className="mb-0 mt-1 text-[12px] text-muted">
                Upstream enterprise MPC wallet for XLM gas and USDC reserves. Only the single aggregate
                batch total is ever sent to Fystack — never individual salaries or identities.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {treasury ? (
                <button
                  className={ui.btnSecondary}
                  onClick={handleRefreshTreasury}
                  disabled={treasuryLoading}
                >
                  {treasuryLoading ? "Refreshing…" : "Refresh MPC Treasury Balance"}
                </button>
              ) : (
                <button
                  className={ui.btnSecondary}
                  onClick={handleProvisionTreasury}
                  disabled={treasuryProvisioning}
                >
                  {treasuryProvisioning ? "Provisioning…" : "Provision MPC Treasury Wallet"}
                </button>
              )}
            </div>
          </div>
          {treasuryError ? (
            <p className={`${ui.alertBase} ${ui.alertError} mt-3`} role="alert">
              {treasuryError}
            </p>
          ) : null}
          {treasury ? (
            <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-4">
              <div className={ui.batchField}>
                <div className={ui.batchFieldLabel}>MPC Treasury Stellar Address</div>
                <div
                  className={`${ui.batchFieldValue} break-all font-mono text-[11px]`}
                  data-testid="treasury-stellar-address"
                >
                  {treasury.stellarAddress}
                </div>
              </div>
              <div className={ui.batchField}>
                <div className={ui.batchFieldLabel}>XLM gas balance</div>
                <div className={ui.batchFieldValue}>
                  {formatStroops(BigInt(treasury.xlmBalanceStroops))} XLM{" "}
                  <span className="font-mono text-[11px] text-dim">
                    ({treasury.xlmBalanceStroops} stroops)
                  </span>
                </div>
              </div>
              <div className={ui.batchField}>
                <div className={ui.batchFieldLabel}>USDC treasury balance</div>
                <div className={ui.batchFieldValue} data-testid="treasury-usdc-balance">
                  {treasury.usdcBalance} USDC{" "}
                  <span className="font-mono text-[11px] text-dim">
                    ({treasury.usdcBalanceStroops} stroops)
                  </span>
                </div>
              </div>
              <div className={ui.batchField}>
                <div className={ui.batchFieldLabel}>USDC trustline &amp; adapter</div>
                <div className={`${ui.batchFieldValue} flex flex-wrap items-center gap-2`}>
                  <span
                    className={treasury.usdcTrustlineActive ? ui.badgeOk : ui.badgeError}
                    role="status"
                  >
                    {treasury.usdcTrustlineActive
                      ? "USDC trustline active"
                      : "USDC trustline inactive"}
                  </span>
                  <span className="font-mono text-[11px] text-dim">{treasury.adapter}</span>
                </div>
              </div>
            </div>
          ) : (
            <p className={`${ui.muted} mb-0 mt-3`} role="status">
              {treasuryLoading
                ? "Loading Fystack MPC Treasury wallet…"
                : "No Fystack MPC Treasury wallet provisioned yet. Provision a Stellar Testnet MPC wallet to verify reserves."}
            </p>
          )}
          {treasuryCheck && !treasuryCheck.treasuryTrustlineActive ? (
            <p className={`${ui.alertBase} ${ui.alertError} mt-3`} role="alert">
              Fystack MPC Treasury USDC trustline is inactive. Enable the Stellar Testnet USDC trustline
              before locking escrow.
            </p>
          ) : null}
          {treasuryCheck &&
          treasuryCheck.treasuryTrustlineActive &&
          !treasuryCheck.treasurySufficient ? (
            <p className={`${ui.alertBase} ${ui.alertError} mt-3`} role="alert">
              Fystack MPC Treasury USDC balance {treasuryCheck.treasuryUsdcStroops} stroops is below the
              batch total. Exact shortfall: {treasuryCheck.shortfallStroops} stroops. Fund the MPC wallet
              with Testnet USDC and refresh balances.
            </p>
          ) : null}
          {treasuryBlockError ? (
            <p className={`${ui.alertBase} ${ui.alertError} mt-3`} role="alert">
              {treasuryBlockError}
            </p>
          ) : null}
        </div>
        {!approved ? (
          <p className={`${ui.muted} m-0 mt-3`}>
            Approve the clean batch above to price every payout with live Reflector Oracle quotes.
          </p>
        ) : null}
        {fxError ? (
          <p className={`${ui.alertBase} ${ui.alertError} mt-3`} role="alert">
            {fxError}
          </p>
        ) : null}
        {fx ? (
          <div>
            {fx.errors.length > 0 ? (
              <div role="alert" className={`${ui.alertBase} ${ui.alertError} mt-3`}>
                {fx.errors.map((issue, index) => (
                  <p key={`${issue.code}-${index}`} className="my-1">
                    {issue.code}: {issue.message}
                  </p>
                ))}
              </div>
            ) : null}
            <div className="mt-4 grid gap-3.5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
              <div className="rounded-[11px] border border-white/[0.08] bg-white/[0.025] px-4 py-4">
                <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">
                  Total batch USDC
                </div>
                <div className="mt-1 text-[26px] font-semibold tracking-[-0.045em] tabular-nums">
                  {fx.totalUsdc}{" "}
                  <span className="text-sm font-normal text-muted">USDC</span>
                </div>
                <div className="mt-1 font-mono text-[10.5px] text-dim">
                  {fx.totalUsdcStroops} stroops · integer accounting
                </div>
              </div>
              <div className="flex flex-col justify-between gap-2.5 rounded-[11px] border border-white/[0.08] bg-white/[0.025] px-4 py-4">
                <div>
                  <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">
                    Solvency / reserve check
                  </div>
                  <div className="mt-2">
                    {fx.valid && fx.solvency.balanced && treasuryReady ? (
                      <span className={ui.badgeOk} role="status">
                        100% Solvent / Reserve Check passed
                      </span>
                    ) : fx.valid && fx.solvency.balanced && treasuryCheck ? (
                      <span className={ui.badgeError} role="alert">
                        Treasury reserve check blocked
                      </span>
                    ) : (
                      <span className={ui.badgeError} role="alert">
                        Solvency / FX check blocked
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-[11px] text-muted">
                  Oracle: {fx.oracle.adapter} · max age {fx.oracle.maxAgeSeconds}s · fetched{" "}
                  {new Date(fx.oracle.fetchedAt * 1000).toISOString()}
                </div>
              </div>
            </div>
            <div className={`${ui.tableWrap} mt-3.5`}>
              <table className={ui.table} aria-label="FX quotes">
                <thead>
                  <tr>
                    <th className={ui.th}>Invoice ID</th>
                    <th className={ui.th}>Recipient</th>
                    <th className={ui.th}>Local</th>
                    <th className={ui.th}>Rate (USDC)</th>
                    <th className={ui.th}>USDC payout</th>
                    <th className={ui.th}>Stroops</th>
                    <th className={ui.th}>Oracle timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {fx.quotes.map((quote) => (
                    <tr key={quote.id}>
                      <td className={`${ui.td} font-mono`}>{quote.id}</td>
                      <td className={`${ui.td} font-medium text-ink`}>{quote.recipientLabel}</td>
                      <td className={ui.td}>
                        {quote.localAmount} {quote.localCurrency}
                      </td>
                      <td className={`${ui.td} font-mono`}>{quote.rate}</td>
                      <td className={`${ui.td} font-medium text-ink`}>{quote.amountUsdc}</td>
                      <td className={`${ui.td} font-mono`}>{quote.amountUsdcStroops}</td>
                      <td className={ui.td}>
                        <div className="flex flex-col gap-[3px]">
                          <span>{new Date(quote.timestamp * 1000).toISOString()}</span>
                          {quote.stale ? (
                            <span className={ui.badgeError}>stale ({quote.ageSeconds}s)</span>
                          ) : (
                            <span className={ui.badgeOk}>fresh ({quote.ageSeconds}s)</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {fx.quotes.length > 0 ? (
              <div
                className="mt-3.5 grid gap-[7px] rounded-[11px] border border-white/[0.08] bg-[#07080a]/45 p-3.5"
                aria-label="USDC payout distribution"
              >
                {fx.quotes.map((quote, index) => (
                  <div
                    className="grid grid-cols-[84px_minmax(0,1fr)_92px] items-center gap-2.5 text-[11px] sm:grid-cols-[110px_minmax(0,1fr)_120px]"
                    key={`bar-${quote.id}`}
                  >
                    <span className="truncate font-mono text-[10px] text-muted">{quote.id}</span>
                    <div className="h-[7px] overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className={`h-full rounded-full ${barColors[index % barColors.length] ?? barColors[0]}`}
                        style={{
                          width: `${Math.max(
                            8,
                            Math.round(((Number(quote.amountUsdc) || 0) / maxQuoteAmount) * 100),
                          )}%`,
                        }}
                      />
                    </div>
                    <span className="whitespace-nowrap text-right font-mono text-[10px] text-muted">
                      {quote.amountUsdc} USDC
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-3.5">
              <span className={ui.muted}>
                Every approver leaf is priced in stroops; total must match leaf sum exactly.
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  className={ui.btnAccent}
                  disabled={
                    !fx.valid ||
                    !fx.solvency.balanced ||
                    !treasuryReady ||
                    locking ||
                    pendingBatch !== null
                  }
                  onClick={handleLockBatch}
                >
                  {locking ? "Locking escrow…" : "Lock Batch Escrow"}
                </button>
              </div>
            </div>
          </div>
        ) : null}
        {lockError ? (
          <p className={`${ui.alertBase} ${ui.alertError} mt-3`} role="alert">
            {lockError}
          </p>
        ) : null}
      </section>

      {pendingBatch ? (
        <section className={ui.card} aria-labelledby="pending-funding-heading">
          <div className={ui.sectionHead}>
            <div className={ui.sectionHeadLeft}>
              <span className={ui.stepIndex}>04</span>
              <div>
                <h2 id="pending-funding-heading" className={ui.stepTitle}>
                  Fystack MPC Funding Pending Approval
                </h2>
                <p className={ui.stepDesc}>
                  The aggregate batch USDC transfer is awaiting Fystack MPC policy approval. The Merkle
                  root is not committed on Soroban and no claim links are issued until the transfer
                  executes.
                </p>
              </div>
            </div>
            <span className={ui.badgeWarn} role="status">
              {pendingBatch.fystack.status}
            </span>
          </div>
          <div
            className="mb-3.5 mt-1 grid grid-cols-1 gap-2.5 md:grid-cols-2"
            aria-label="Fystack MPC Funding Pending"
          >
            <div className={ui.batchField}>
              <div className={ui.batchFieldLabel}>Batch ID</div>
              <div className={`${ui.batchFieldValue} font-mono`}>{pendingBatch.batchId}</div>
            </div>
            <div className={ui.batchField}>
              <div className={ui.batchFieldLabel}>Escrow · {pendingBatch.escrow.status}</div>
              <div className={`${ui.batchFieldValue} font-mono`}>{pendingBatch.escrow.contractId}</div>
            </div>
            <div className={ui.batchField}>
              <div className={ui.batchFieldLabel}>Aggregate funding total</div>
              <div className={ui.batchFieldValue}>
                {pendingBatch.totalUsdc} USDC{" "}
                <span className="font-mono text-[11px] text-dim">
                  ({pendingBatch.totalUsdcStroops} stroops)
                </span>
              </div>
            </div>
            <div className={ui.batchField}>
              <div className={ui.batchFieldLabel}>Fystack transfer ID</div>
              <div className={`${ui.batchFieldValue} font-mono`} data-testid="fystack-pending-transfer-id">
                {pendingBatch.fystack.transferId}
              </div>
            </div>
            <div className={ui.batchField}>
              <div className={ui.batchFieldLabel}>Idempotency key</div>
              <div
                className={`${ui.batchFieldValue} break-all font-mono text-[11px]`}
                data-testid="fystack-pending-idempotency-key"
              >
                {pendingBatch.fystack.idempotencyKey}
              </div>
            </div>
            <div className={ui.batchField}>
              <div className={ui.batchFieldLabel}>Lifecycle status</div>
              <div className={ui.batchFieldValue} data-testid="fystack-pending-status">
                <span className={ui.badgeWarn} role="status">
                  {pendingBatch.fystack.status}
                </span>
              </div>
            </div>
          </div>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <Link href={`/dashboard/batches/${pendingBatch.batchId}`} className={ui.explorerLink}>
              Open Batch Detail →
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              className={ui.btnAccent}
              onClick={handleRefreshFunding}
              disabled={refreshingFunding || isTerminalTransferStatus(pendingBatch.fystack.status)}
            >
              {refreshingFunding ? "Refreshing Fystack Transfer…" : "Refresh Fystack Transfer Status"}
            </button>
            {pendingBatch.fystack.explorerUrl ? (
              <a
                className={ui.explorerLink}
                href={pendingBatch.fystack.explorerUrl}
                target="_blank"
                rel="noreferrer"
              >
                View Fystack MPC funding on Stellar Explorer ↗
              </a>
            ) : (
              <span className={ui.muted}>Explorer link appears once Fystack executes the transfer.</span>
            )}
          </div>
        </section>
      ) : null}

      {showStudioImport ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="studio-import-heading"
        >
          <div className="w-full max-w-[620px] rounded-[16px] border border-white/15 bg-panel p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="m-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-acid">
                  Invoice &amp; Payslip Studio bridge
                </p>
                <h2 id="studio-import-heading" className="mb-1 mt-1 text-[19px] font-semibold tracking-[-0.03em]">
                  Import Invoices from Studio
                </h2>
                <p className="m-0 text-[12px] text-muted">
                  Selected invoices load into the deterministic audit table and continue through
                  Reflector FX, Fystack MPC solvency and Trustless Work Escrow lock.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close invoice import"
                onClick={() => setShowStudioImport(false)}
                className="rounded-lg border border-white/10 px-2 py-1 text-[12px] text-muted hover:text-ink"
              >
                Close
              </button>
            </div>
            {studioImportError ? (
              <p role="alert" className="mt-3 rounded-lg border border-red-glow/25 bg-red-glow/[0.08] px-3 py-2 text-[12px] text-red-200">
                {studioImportError}
              </p>
            ) : null}
            {studioImportLoading ? (
              <p className="mt-4 text-[12.5px] text-muted">Loading saved Studio invoices…</p>
            ) : studioInvoices.length === 0 ? (
              <div className="mt-4 rounded-[11px] border border-dashed border-white/15 p-5 text-center">
                <p className="m-0 text-[12.5px] text-muted">
                  No saved Studio invoices yet for this organization.
                </p>
                <Link href="/dashboard/invoices" className="mt-2 inline-block text-[12px] text-acid hover:underline">
                  Open Invoice Studio →
                </Link>
              </div>
            ) : (
              <div className="mt-4 max-h-[320px] overflow-y-auto rounded-[11px] border border-white/[0.08]">
                {studioInvoices.map((invoice) => {
                  const checked = studioSelection.includes(invoice.id);
                  return (
                    <label
                      key={invoice.id}
                      className="flex cursor-pointer items-start gap-3 border-b border-white/[0.07] px-3 py-2.5 last:border-b-0 hover:bg-white/[0.02]"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        aria-label={`Select invoice ${invoice.id}`}
                        onChange={(event) =>
                          setStudioSelection((current) =>
                            event.target.checked
                              ? [...current, invoice.id]
                              : current.filter((id) => id !== invoice.id),
                          )
                        }
                        className="mt-0.5 h-4 w-4"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-ink">{invoice.id}</span>
                          <span className="font-mono text-[11px] text-acid">
                            {invoice.currency} {invoice.totalAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                          </span>
                        </span>
                        <span className="mt-0.5 block text-[12px] text-ink">{invoice.recipientName}</span>
                        <span className="mt-0.5 block text-[10.5px] text-dim">
                          {invoice.milestone} · {invoice.recipientEmail} · KYC{" "}
                          {invoice.kycVerified ? "verified" : "pending"}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowStudioImport(false)}
                className="rounded-lg border border-white/15 px-3 py-2 text-[12px] text-muted hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={studioImportLoading || studioSelection.length === 0}
                onClick={handleImportStudioInvoices}
                className="rounded-lg bg-acid px-3 py-2 text-[12px] font-semibold text-black disabled:opacity-40"
              >
                Import Selected Invoices
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {lockedBatch ? (
        <section className={ui.card} aria-labelledby="escrow-heading">
          <div className={ui.sectionHead}>
            <div className={ui.sectionHeadLeft}>
              <span className={ui.stepIndex}>04</span>
              <div>
                <h2 id="escrow-heading" className={ui.stepTitle}>
                  Trustless Work Escrow, Merkle Commitment &amp; Private Claim Links
                </h2>
                <p className={ui.stepDesc}>
                  Only non-sensitive batch metadata reaches the chain. Each contractor gets an off-chain
                  private claim link.
                </p>
              </div>
            </div>
            <span className={ui.badgeOk} role="status">
              Escrow funded &amp; root committed
            </span>
          </div>
          <div className="mb-3.5 flex flex-wrap items-center gap-3">
            <Link href={`/dashboard/batches/${lockedBatch.batchId}`} className={ui.explorerLink}>
              Open Batch Detail →
            </Link>
            <Link
              href={`/dashboard/privacy?batchId=${encodeURIComponent(lockedBatch.batchId)}`}
              className={ui.explorerLink}
            >
              Open Privacy Explorer →
            </Link>
          </div>
          <div className="mb-3.5 mt-1 grid grid-cols-1 gap-2.5 md:grid-cols-2">
            <div className={ui.batchField}>
              <div className={ui.batchFieldLabel}>Batch ID</div>
              <div className={`${ui.batchFieldValue} font-mono`}>{lockedBatch.batchId}</div>
            </div>
            <div className={ui.batchField}>
              <div className={ui.batchFieldLabel}>Escrow · {lockedBatch.escrow.status}</div>
              <div className={`${ui.batchFieldValue} font-mono`}>{lockedBatch.escrow.contractId}</div>
            </div>
            <div className={ui.batchField}>
              <div className={ui.batchFieldLabel}>Funded total</div>
              <div className={ui.batchFieldValue}>
                Funded total: {lockedBatch.totalUsdc} USDC{" "}
                <span className="font-mono text-[11px] text-dim">
                  ({lockedBatch.totalUsdcStroops} stroops)
                </span>
              </div>
            </div>
            <div className={ui.batchField}>
              <div className={ui.batchFieldLabel}>Merkle Root</div>
              <div className={`${ui.batchFieldValue} font-mono`}>{lockedBatch.merkleRootHex}</div>
            </div>
          </div>
          <div
            className="mb-3.5 rounded-[11px] border border-white/[0.08] bg-white/[0.025] px-4 py-4"
            aria-label="Fystack MPC Funding"
            data-testid="fystack-funding-card"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">
                Fystack MPC Funding Transfer · Corporate Treasury → Trustless Work Escrow
              </div>
              <span className={ui.badgeOk} role="status" data-testid="fystack-funding-status">
                {lockedBatch.fystack.status}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              <div className={ui.batchField}>
                <div className={ui.batchFieldLabel}>Fystack transfer ID</div>
                <div
                  className={`${ui.batchFieldValue} font-mono`}
                  data-testid="fystack-transfer-id"
                >
                  {lockedBatch.fystack.transferId}
                </div>
              </div>
              <div className={ui.batchField}>
                <div className={ui.batchFieldLabel}>Idempotency key</div>
                <div
                  className={`${ui.batchFieldValue} break-all font-mono text-[11px]`}
                  data-testid="fystack-idempotency-key"
                >
                  {lockedBatch.fystack.idempotencyKey}
                </div>
              </div>
              <div className={ui.batchField}>
                <div className={ui.batchFieldLabel}>Aggregate USDC transfer</div>
                <div className={ui.batchFieldValue}>
                  {formatStroops(BigInt(lockedBatch.fystack.amountStroops))} USDC{" "}
                  <span className="font-mono text-[11px] text-dim">
                    ({lockedBatch.fystack.amountStroops} stroops)
                  </span>
                </div>
              </div>
              <div className={ui.batchField}>
                <div className={ui.batchFieldLabel}>MPC Treasury wallet source</div>
                <div className={`${ui.batchFieldValue} break-all font-mono text-[11px]`}>
                  {lockedBatch.fystack.walletId} · {lockedBatch.fystack.adapter}
                </div>
              </div>
            </div>
            <p className={`${ui.muted} mb-0 mt-3 text-[11.5px]`}>
              Fystack received only the aggregate batch total, escrow destination, asset identifier, and
              opaque batch reference — zero salaries, identities, Merkle leaves, or claim secrets.
            </p>
            {lockedBatch.fystack.explorerUrl ? (
              <div className="mt-2.5 flex flex-wrap items-center gap-3.5 text-[12.5px]">
                <a
                  className={ui.explorerLink}
                  href={lockedBatch.fystack.explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  View Fystack MPC funding on Stellar Explorer ↗
                </a>
              </div>
            ) : null}
          </div>
          <p className={`${ui.muted} my-0 mt-1`}>
            On-chain commitment contains only batch ID, Merkle root, escrow linkage, and total amount — no
            individual salaries, recipient labels, or claim secrets.
          </p>
          <div className="mb-[18px] mt-2.5 flex flex-wrap gap-3.5 text-[12.5px]">
            <a className={ui.explorerLink} href={lockedBatch.escrow.explorerUrl} target="_blank" rel="noreferrer">
              View escrow funding on Stellar Explorer ↗
            </a>
            <a className={ui.explorerLink} href={lockedBatch.verifier.explorerUrl} target="_blank" rel="noreferrer">
              View Merkle root commitment on Stellar Explorer ↗
            </a>
          </div>
          <h3 className="mb-2 mt-0 text-[13px] font-semibold text-muted">Private Claim Links</h3>
          <div className={ui.tableWrap}>
            <table className={ui.table} aria-label="Private claim links">
              <thead>
                <tr>
                  <th className={ui.th}>Invoice ID</th>
                  <th className={ui.th}>Recipient</th>
                  <th className={ui.th}>USDC</th>
                  <th className={ui.th}>Claim link</th>
                  <th className={ui.th}>Copy</th>
                </tr>
              </thead>
              <tbody>
                {lockedBatch.claims.map((claim) => (
                  <tr key={claim.invoiceId}>
                    <td className={`${ui.td} font-mono`}>{claim.invoiceId}</td>
                    <td className={`${ui.td} font-medium text-ink`}>{claim.recipientLabel}</td>
                    <td className={ui.td}>{claim.amountUsdc}</td>
                    <td className={ui.td}>
                      <input
                        aria-label={`Claim link for ${claim.invoiceId}`}
                        className={`${ui.inputMono} min-w-[300px]`}
                        readOnly
                        value={claim.claimLink}
                      />
                    </td>
                    <td className={ui.td}>
                      <button
                        className={ui.btnSmallSecondary}
                        onClick={() => handleCopyClaimLink(claim.invoiceId, claim.claimLink)}
                      >
                        {copiedInvoice === claim.invoiceId ? "Copied" : "Copy"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </main>
  );
}
