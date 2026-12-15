"use client";

import { useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { AuditResponseSchema } from "@/lib/audit/schema";
import type { AuditedPayoutItem, AuditResponse } from "@/lib/audit/schema";
import { countAnomalies, validateAuditItems } from "@/lib/audit/validator";

type RowState = AuditedPayoutItem & { rowKey: string };

function withKeys(items: AuditedPayoutItem[]): RowState[] {
  return items.map((item, index) => ({ ...item, rowKey: `${item.id}-${index}-${Math.random().toString(36).slice(2, 7)}` }));
}

export default function EmployerDashboard() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [auditResponse, setAuditResponse] = useState<AuditResponse | null>(null);
  const [rows, setRows] = useState<RowState[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [approved, setApproved] = useState(false);
  const [policyCapUsd, setPolicyCapUsd] = useState(10000);

  const counts = useMemo(() => countAnomalies(rows), [rows]);
  const approveDisabled = rows.length === 0 || counts.hasBlockingErrors || loading;

  function applyAuditedItems(nextItems: AuditedPayoutItem[]) {
    setRows(withKeys(nextItems));
  }

  async function uploadFiles(selected: File[]) {
    setLoading(true);
    setError(null);
    setApproved(false);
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
    const validated = validateAuditItems(
      nextRows.map(({ rowKey: _rowKey, anomalies: _anomalies, ...item }) => item),
      { policyCapUsd },
    );
    setRows(
      validated.map((item, index) => ({
        ...item,
        rowKey: nextRows[index]?.rowKey ?? `${item.id}-${index}`,
      })),
    );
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
    recompute(
      rows.map((row) => (row.rowKey === rowKey ? { ...row, localAmount: amount } : row)),
    );
  }

  function handleTaxIdChange(rowKey: string, value: string) {
    recompute(
      rows.map((row) => (row.rowKey === rowKey ? { ...row, taxId: value } : row)),
    );
  }

  function handleToggleKyc(rowKey: string) {
    recompute(
      rows.map((row) =>
        row.rowKey === rowKey ? { ...row, kycVerified: !row.kycVerified } : row,
      ),
    );
  }

  return (
    <main style={{ maxWidth: 1320, margin: "0 auto", padding: "32px 24px 80px" }}>
      <header style={{ marginBottom: 24 }}>
        <p className="muted" style={{ margin: 0, letterSpacing: "0.08em", textTransform: "uppercase" }}>
          Employer Workspace · Stellar Testnet
        </p>
        <h1 style={{ margin: "6px 0" }}>Confidential Payroll &amp; Vendor Escrow</h1>
        <p className="muted" style={{ margin: 0 }}>
          Upload a payroll CSV or vendor invoice PDF/image. The AI auditor is strictly read-only
          and deterministic server checks gate approval.
        </p>
      </header>

      <section className="card" aria-labelledby="upload-heading">
        <h2 id="upload-heading" style={{ marginTop: 0, fontSize: 18 }}>
          1. Intake &amp; AI Audit
        </h2>
        <div className="row">
          <label htmlFor="audit-file">Payroll CSV or vendor invoice (PDF/PNG/JPEG)</label>
          <input
            id="audit-file"
            ref={fileInputRef}
            type="file"
            multiple
            accept=".csv,text/csv,.pdf,application/pdf,image/png,image/jpeg"
            onChange={handleFileChange}
          />
          <button className="btn" onClick={handleRunAudit} disabled={loading || files.length === 0}>
            {loading ? "Auditing…" : "Run AI Audit"}
          </button>
          <button className="btn btn-secondary" onClick={handleLoadSample} disabled={loading}>
            Load sample Q4 payroll
          </button>
        </div>
        {files.length > 0 ? (
          <p className="muted" style={{ marginBottom: 0 }}>
            Selected: {files.map((selected) => selected.name).join(", ")}
          </p>
        ) : null}
        {error ? (
          <p className="error-text" role="alert" style={{ marginBottom: 0 }}>
            {error}
          </p>
        ) : null}
        {auditResponse ? (
          <p className="muted" role="status" style={{ marginBottom: 0 }}>
            Extracted {auditResponse.summary.count} item(s) from {auditResponse.document.fileName} via{" "}
            {auditResponse.document.adapter}. Errors: {counts.errors} · Warnings: {counts.warnings}
          </p>
        ) : null}
      </section>

      <section className="card" aria-labelledby="review-heading">
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
          <h2 id="review-heading" style={{ margin: 0, fontSize: 18 }}>
            2. Review Rows &amp; Resolve Anomalies
          </h2>
          <div className="row">
            <span className="badge badge-error" aria-label="Unresolved errors">
              {counts.errors} error(s)
            </span>
            <span className="badge badge-warning" aria-label="Warnings">
              {counts.warnings} warning(s)
            </span>
            <button
              className="btn"
              disabled={approveDisabled}
              onClick={() => setApproved(true)}
            >
              Approve batch
            </button>
          </div>
        </div>
        {counts.hasBlockingErrors && rows.length > 0 ? (
          <p className="error-text" role="alert">
            Approval is blocked while unresolved blocking errors remain.
          </p>
        ) : null}
        {approved ? (
          <p className="ok-text" role="status">
            Batch approved. Ready for Reflector FX pricing.
          </p>
        ) : null}
        {rows.length === 0 ? (
          <p className="muted">No audited rows yet. Upload a file or load the sample Q4 payroll.</p>
        ) : (
          <div className="table-wrap">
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
                    <td>{row.recipientLabel}</td>
                    <td>{row.localCurrency}</td>
                    <td>
                      <input
                        aria-label={`Amount for ${row.id}`}
                        type="number"
                        min="0"
                        step="0.01"
                        defaultValue={row.localAmount}
                        key={`${row.rowKey}-${row.localAmount}`}
                        onBlur={(event) => handleAmountChange(row.rowKey, event.target.value)}
                        style={{ width: 120, background: "#0b1020", color: "#e8ecf8", border: "1px solid #33426b", borderRadius: 6, padding: "4px 6px" }}
                      />
                    </td>
                    <td>
                      <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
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
                        value={row.taxId ?? ""}
                        onChange={(event) => handleTaxIdChange(row.rowKey, event.target.value)}
                        placeholder="Tax ID"
                        style={{ width: 140, marginTop: 4, background: "#0b1020", color: "#e8ecf8", border: "1px solid #33426b", borderRadius: 6, padding: "4px 6px" }}
                      />
                    </td>
                    <td>
                      {row.milestone}
                      <div className="muted">{row.dueDate ?? "No due date"}</div>
                    </td>
                    <td>
                      {row.anomalies.length === 0 ? (
                        <span className="badge badge-ok">Clean</span>
                      ) : (
                        row.anomalies.map((anomaly, index) => (
                          <span
                            key={`${anomaly.code}-${index}`}
                            className={`badge ${anomaly.severity === "error" ? "badge-error" : "badge-warning"}`}
                            title={anomaly.message}
                          >
                            {anomaly.severity}: {anomaly.code} — {anomaly.message}
                          </span>
                        ))
                      )}
                    </td>
                    <td>
                      <div className="row" style={{ gap: 6 }}>
                        {(!row.kycVerified || !row.taxId) && (
                          <button
                            className="btn btn-secondary"
                            onClick={() => handleVerifyKyc(row.rowKey)}
                            aria-label={`Resolve missing KYC for ${row.id}`}
                          >
                            Verify KYC
                          </button>
                        )}
                        <button
                          className="btn btn-danger"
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
    </main>
  );
}
