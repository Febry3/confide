"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { AuditResponseSchema } from "@/lib/audit/schema";
import type { AuditedPayoutItem, AuditResponse, ExtractedPayoutItem } from "@/lib/audit/schema";
import { countAnomalies, validateAuditItems } from "@/lib/audit/validator";
import { FxQuoteResponseSchema } from "@/lib/fx/schema";
import type { FxQuoteResponse } from "@/lib/fx/schema";
import { BatchLockResponseSchema } from "@/lib/batches/schema";
import type { BatchLockResponse } from "@/lib/batches/schema";

type RowState = AuditedPayoutItem & { rowKey: string };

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
  const [copiedInvoice, setCopiedInvoice] = useState<string | null>(null);

  const counts = useMemo(() => countAnomalies(rows), [rows]);
  const approveDisabled = rows.length === 0 || counts.hasBlockingErrors || loading;

  function toExtractedPayload(items: readonly RowState[]): ExtractedPayoutItem[] {
    return items.map(({ rowKey: _rowKey, anomalies: _anomalies, ...item }) => item);
  }

  function invalidateApproval() {
    setApproved(false);
    setFx(null);
    setFxError(null);
    setLockError(null);
    setLockedBatch(null);
  }

  async function handleLockBatch() {
    if (!fx || !fx.valid || !fx.solvency.balanced) return;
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
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "object" &&
          payload.error !== null &&
          "message" in payload.error &&
          typeof payload.error.message === "string"
            ? payload.error.message
            : `Batch lock failed with HTTP ${response.status}`;
        setLockError(message);
        return;
      }
      const parsed = BatchLockResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setLockError("Batch lock response failed schema validation");
        return;
      }
      setLockedBatch(parsed.data);
    } catch (err) {
      setLockError(err instanceof Error ? err.message : "Network error locking batch");
    } finally {
      setLocking(false);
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

  return (
    <main
      data-ready={hydrated ? "true" : "false"}
      className="dashboard-shell"
    >
      <div className="dashboard-top">
        <div>
          <p className="eyebrow">Employer workspace · Stellar Testnet</p>
          <h1 className="dashboard-title">Confidential Payroll &amp; Vendor Escrow</h1>
          <p className="dashboard-sub">
            Upload a payroll CSV or vendor invoice PDF/image. The AI auditor is strictly read-only and
            deterministic checks gate approval, FX pricing and on-chain commitment.
          </p>
        </div>
        <div className="dashboard-chips">
          <span className="chip">Read-only AI</span>
          <span className="chip">Groth16 · BN254</span>
          <span className="chip chip-accent">100% solvency gate</span>
        </div>
      </div>

      <section className="metric-grid" aria-label="Workflow summary">
        <div className="metric-card">
          <span className="metric-label">Payroll rows</span>
          <span className="metric-value">{rows.length}</span>
          <span className="metric-sub">{files[0]?.name ?? "No file selected"}</span>
        </div>
        <div className="metric-card">
          <span className="metric-label">Unresolved errors</span>
          <span className="metric-value" style={{ color: counts.errors > 0 ? "var(--red)" : "var(--emerald)" }}>
            {counts.errors}
          </span>
          <span className="metric-sub">{counts.warnings} warning(s) in batch</span>
        </div>
        <div className="metric-card">
          <span className="metric-label">Oracle quotes</span>
          <span className="metric-value">{fx ? `${fx.quotes.length}/${rows.length}` : "—"}</span>
          <span className="metric-sub">{fx ? (fx.valid ? "Fresh & solvent" : "Needs review") : "Awaiting FX fetch"}</span>
        </div>
        <div className="metric-card">
          <span className="metric-label">Escrow state</span>
          <span className="metric-value metric-value-small">{escrowState}</span>
          <span className="metric-sub">{lockedBatch ? lockedBatch.batchId : "Not yet committed"}</span>
        </div>
      </section>

      <section className="card step-card" aria-labelledby="upload-heading">
        <div className="section-head">
          <div className="section-head-left">
            <span className="step-index">01</span>
            <div>
              <h2 id="upload-heading">Intake &amp; AI Audit</h2>
              <p className="step-desc">
                Upload payroll CSVs or vendor invoice PDFs/PNGs. Structured extraction is followed by
                deterministic validation.
              </p>
            </div>
          </div>
        </div>
        <div className="upload-zone">
          <div>
            <label htmlFor="audit-file" className="upload-label">
              Payroll CSV or vendor invoice (PDF/PNG/JPEG)
              <span>multi-file · read-only AI</span>
            </label>
            <p className="muted" style={{ margin: "5px 0 0" }}>
              The AI auditor never receives keys or signs transactions.
            </p>
          </div>
          <input
            id="audit-file"
            ref={fileInputRef}
            className="file-input"
            type="file"
            multiple
            accept=".csv,text/csv,.pdf,application/pdf,image/png,image/jpeg"
            onChange={handleFileChange}
          />
        </div>
        <div className="row action-row">
          <button className="btn" onClick={handleRunAudit} disabled={loading || files.length === 0}>
            {loading ? "Auditing…" : "Run AI Audit"}
          </button>
          <button className="btn btn-secondary" onClick={handleLoadSample} disabled={loading}>
            Load sample Q4 payroll
          </button>
        </div>
        {files.length > 0 ? (
          <p className="selected-files">
            Selected: {files.map((selected) => selected.name).join(", ")}
          </p>
        ) : null}
        {error ? (
          <p className="error-text alert alert-error" role="alert">
            {error}
          </p>
        ) : null}
        {auditResponse ? (
          <p className="muted status-line" role="status" style={{ marginTop: 12 }}>
            Extracted {auditResponse.summary.count} item(s) from {auditResponse.document.fileName} via{" "}
            {auditResponse.document.adapter}. Errors: {counts.errors} · Warnings: {counts.warnings}
          </p>
        ) : null}
      </section>

      <section className="card step-card" aria-labelledby="review-heading">
        <div className="section-head">
          <div className="section-head-left">
            <span className="step-index">02</span>
            <div>
              <h2 id="review-heading">Review Rows &amp; Resolve Anomalies</h2>
              <p className="step-desc">
                Blocking errors must reach zero. Warnings stay visible for explicit finance review.
              </p>
            </div>
          </div>
          <div className="toolbar-badges">
            <span className="badge badge-error" aria-label="Unresolved errors">
              {counts.errors} error(s)
            </span>
            <span className="badge badge-warning" aria-label="Warnings">
              {counts.warnings} warning(s)
            </span>
            <button
              className="btn btn-accent"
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
          <p className="error-text alert alert-error" role="alert">
            Approval is blocked while unresolved blocking errors remain.
          </p>
        ) : null}
        {approved ? (
          <p className="ok-text alert alert-success" role="status">
            Batch approved. Ready for Reflector FX pricing.
          </p>
        ) : null}
        {rows.length === 0 ? (
          <p className="muted" style={{ marginBottom: 0 }}>
            No audited rows yet. Upload a file or load the sample Q4 payroll.
          </p>
        ) : (
          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table aria-label="Audited payout rows">
              <thead>
                <tr>
                  <th>Invoice ID</th>
                  <th>Recipient</th>
                  <th>Currency</th>
                  <th>Local amount</th>
                  <th>KYC / Tax ID</th>
                  <th>Milestone / Due</th>
                  <th>Anomalies</th>
                  <th>Resolve</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.rowKey}>
                    <td className="mono">{row.id}</td>
                    <td className="cell-primary">{row.recipientLabel}</td>
                    <td>
                      <span className="currency-tag">{row.localCurrency}</span>
                    </td>
                    <td>
                      <input
                        aria-label={`Amount for ${row.id}`}
                        className="input input-sm"
                        type="number"
                        min="0"
                        step="0.01"
                        defaultValue={row.localAmount}
                        key={`${row.rowKey}-${row.localAmount}`}
                        onBlur={(event) => handleAmountChange(row.rowKey, event.target.value)}
                      />
                    </td>
                    <td>
                      <label className={`kyc-pill ${row.kycVerified ? "verified" : ""}`}>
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
                        className="input input-mono"
                        value={row.taxId ?? ""}
                        onChange={(event) => handleTaxIdChange(row.rowKey, event.target.value)}
                        placeholder="Tax ID"
                      />
                    </td>
                    <td>
                      <div className="cell-stack">
                        <span>{row.milestone}</span>
                        <span className="cell-sub">{row.dueDate ?? "No due date"}</span>
                      </div>
                    </td>
                    <td>
                      {row.anomalies.length === 0 ? (
                        <span className="badge badge-ok">Clean</span>
                      ) : (
                        row.anomalies.map((anomaly, index) => (
                          <span
                            key={`${anomaly.code}-${index}`}
                            className={`anomaly ${anomaly.severity === "error" ? "anomaly-error" : "anomaly-warning"}`}
                            title={anomaly.message}
                          >
                            {anomaly.severity}: {anomaly.code} — {anomaly.message}
                          </span>
                        ))
                      )}
                    </td>
                    <td>
                      <div className="inline-actions">
                        {(!row.kycVerified || !row.taxId) && (
                          <button
                            className="btn btn-secondary btn-small"
                            onClick={() => handleVerifyKyc(row.rowKey)}
                            aria-label={`Resolve missing KYC for ${row.id}`}
                          >
                            Verify KYC
                          </button>
                        )}
                        <button
                          className="btn btn-danger btn-small"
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

      <section className="card step-card" aria-labelledby="fx-heading">
        <div className="section-head">
          <div className="section-head-left">
            <span className="step-index">03</span>
            <div>
              <h2 id="fx-heading">Reflector Oracle FX Pricing &amp; 100% Solvency Check</h2>
              <p className="step-desc">
                Price every approved row into exact USDC stroops with oracle freshness verification and a
                hard reserve invariant before escrow locking.
              </p>
            </div>
          </div>
          <button
            className="btn"
            onClick={handleFetchFxQuotes}
            disabled={!approved || fxLoading || counts.hasBlockingErrors}
          >
            {fxLoading ? "Fetching quotes…" : "Fetch Reflector FX quotes"}
          </button>
        </div>
        {!approved ? (
          <p className="muted" style={{ margin: 0 }}>
            Approve the clean batch above to price every payout with live Reflector Oracle quotes.
          </p>
        ) : null}
        {fxError ? (
          <p className="error-text alert alert-error" role="alert">
            {fxError}
          </p>
        ) : null}
        {fx ? (
          <div>
            {fx.errors.length > 0 ? (
              <div role="alert" className="alert alert-error">
                {fx.errors.map((issue, index) => (
                  <p key={`${issue.code}-${index}`} style={{ margin: "4px 0" }}>
                    {issue.code}: {issue.message}
                  </p>
                ))}
              </div>
            ) : null}
            <div className="fx-header-summary">
              <div className="fx-total-card">
                <div className="fx-total-label">Total batch USDC</div>
                <div className="fx-total-value">
                  {fx.totalUsdc} <span style={{ fontSize: 14, color: "var(--muted)" }}>USDC</span>
                </div>
                <div className="fx-total-stroops">{fx.totalUsdcStroops} stroops · integer accounting</div>
              </div>
              <div className="fx-solvency-card">
                <div>
                  <div className="fx-total-label">Solvency / reserve check</div>
                  <div style={{ marginTop: 7 }}>
                    {fx.valid && fx.solvency.balanced ? (
                      <span className="badge badge-ok" role="status">
                        100% Solvent / Reserve Check passed
                      </span>
                    ) : (
                      <span className="badge badge-error" role="alert">
                        Solvency / FX check blocked
                      </span>
                    )}
                  </div>
                </div>
                <div className="muted" style={{ fontSize: 11 }}>
                  Oracle: {fx.oracle.adapter} · max age {fx.oracle.maxAgeSeconds}s · fetched{" "}
                  {new Date(fx.oracle.fetchedAt * 1000).toISOString()}
                </div>
              </div>
            </div>
            <div className="table-wrap" style={{ marginTop: 14 }}>
              <table aria-label="FX quotes">
                <thead>
                  <tr>
                    <th>Invoice ID</th>
                    <th>Recipient</th>
                    <th>Local</th>
                    <th>Rate (USDC)</th>
                    <th>USDC payout</th>
                    <th>Stroops</th>
                    <th>Oracle timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {fx.quotes.map((quote) => (
                    <tr key={quote.id}>
                      <td className="mono">{quote.id}</td>
                      <td className="cell-primary">{quote.recipientLabel}</td>
                      <td>
                        {quote.localAmount} {quote.localCurrency}
                      </td>
                      <td className="mono">{quote.rate}</td>
                      <td className="cell-primary">{quote.amountUsdc}</td>
                      <td className="mono">{quote.amountUsdcStroops}</td>
                      <td>
                        <div className="cell-stack">
                          <span>{new Date(quote.timestamp * 1000).toISOString()}</span>
                          {quote.stale ? (
                            <span className="badge badge-error">stale ({quote.ageSeconds}s)</span>
                          ) : (
                            <span className="badge badge-ok">fresh ({quote.ageSeconds}s)</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {fx.quotes.length > 0 ? (
              <div className="bar-chart" aria-label="USDC payout distribution">
                {fx.quotes.map((quote) => (
                  <div className="bar-row" key={`bar-${quote.id}`}>
                    <span className="bar-label">{quote.id}</span>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{
                          width: `${Math.max(
                            8,
                            Math.round(((Number(quote.amountUsdc) || 0) / maxQuoteAmount) * 100),
                          )}%`,
                        }}
                      />
                    </div>
                    <span className="bar-value">{quote.amountUsdc} USDC</span>
                  </div>
                ))}
              </div>
            ) : null}
            <div className="fx-footer-row">
              <span className="muted">
                Every approver leaf is priced in stroops; total must match leaf sum exactly.
              </span>
              <div className="row">
                <button
                  className="btn btn-accent"
                  disabled={!fx.valid || !fx.solvency.balanced || locking}
                  onClick={handleLockBatch}
                >
                  {locking ? "Locking escrow…" : "Lock Batch Escrow"}
                </button>
              </div>
            </div>
          </div>
        ) : null}
        {lockError ? (
          <p className="error-text alert alert-error" role="alert">
            {lockError}
          </p>
        ) : null}
      </section>

      {lockedBatch ? (
        <section className="card step-card" aria-labelledby="escrow-heading">
          <div className="section-head">
            <div className="section-head-left">
              <span className="step-index">04</span>
              <div>
                <h2 id="escrow-heading">
                  Trustless Work Escrow, Merkle Commitment &amp; Private Claim Links
                </h2>
                <p className="step-desc">
                  Only non-sensitive batch metadata reaches the chain. Each contractor gets an off-chain
                  private claim link.
                </p>
              </div>
            </div>
            <span className="badge badge-ok" role="status">
              Escrow funded &amp; root committed
            </span>
          </div>
          <div className="batch-summary-grid">
            <div className="batch-field">
              <div className="batch-field-label">Batch ID</div>
              <div className="batch-field-value mono">{lockedBatch.batchId}</div>
            </div>
            <div className="batch-field">
              <div className="batch-field-label">Escrow · {lockedBatch.escrow.status}</div>
              <div className="batch-field-value mono">{lockedBatch.escrow.contractId}</div>
            </div>
            <div className="batch-field">
              <div className="batch-field-label">Funded total</div>
              <div className="batch-field-value">
                Funded total: {lockedBatch.totalUsdc} USDC{" "}
                <span className="mono" style={{ color: "var(--muted-2)" }}>
                  ({lockedBatch.totalUsdcStroops} stroops)
                </span>
              </div>
            </div>
            <div className="batch-field">
              <div className="batch-field-label">Merkle Root</div>
              <div className="batch-field-value mono">{lockedBatch.merkleRootHex}</div>
            </div>
          </div>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            On-chain commitment contains only batch ID, Merkle root, escrow linkage, and total amount — no
            individual salaries, recipient labels, or claim secrets.
          </p>
          <div className="explorer-links">
            <a href={lockedBatch.escrow.explorerUrl} target="_blank" rel="noreferrer">
              View escrow funding on Stellar Explorer ↗
            </a>
            <a href={lockedBatch.verifier.explorerUrl} target="_blank" rel="noreferrer">
              View Merkle root commitment on Stellar Explorer ↗
            </a>
          </div>
          <h3 style={{ fontSize: 13, margin: "0 0 8px", color: "var(--muted)" }}>Private Claim Links</h3>
          <div className="table-wrap">
            <table aria-label="Private claim links">
              <thead>
                <tr>
                  <th>Invoice ID</th>
                  <th>Recipient</th>
                  <th>USDC</th>
                  <th>Claim link</th>
                  <th>Copy</th>
                </tr>
              </thead>
              <tbody>
                {lockedBatch.claims.map((claim) => (
                  <tr key={claim.invoiceId}>
                    <td className="mono">{claim.invoiceId}</td>
                    <td className="cell-primary">{claim.recipientLabel}</td>
                    <td>{claim.amountUsdc}</td>
                    <td>
                      <input
                        aria-label={`Claim link for ${claim.invoiceId}`}
                        className="input input-mono"
                        readOnly
                        value={claim.claimLink}
                        style={{ minWidth: 300 }}
                      />
                    </td>
                    <td>
                      <button
                        className="btn btn-secondary btn-small"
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
