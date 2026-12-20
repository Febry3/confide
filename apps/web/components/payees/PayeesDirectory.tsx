"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Download,
  Plus,
  Search,
  Upload,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import {
  PayeeImportRowErrorSchema,
  PayeeSchema,
  StartPayrollRunResponseSchema,
} from "@/lib/payees/schema";
import type { Payee, PayeeImportRowError } from "@/lib/payees/schema";
import { ActiveOrgResponseSchema } from "@/lib/auth/schema";
import { ui } from "@/lib/ui";
import { formatTimestamp } from "@/lib/design-system/format";

type PayeeListPayload = { payees: unknown[] };

function errorMessage(payload: unknown, fallback: string): string {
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

function errorRowErrors(payload: unknown): PayeeImportRowError[] {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof payload.error === "object" &&
    payload.error !== null &&
    "rowErrors" in payload.error &&
    Array.isArray(payload.error.rowErrors)
  ) {
    return payload.error.rowErrors
      .map((item) => PayeeImportRowErrorSchema.safeParse(item))
      .filter((parsed): parsed is { success: true; data: PayeeImportRowError } => parsed.success)
      .map((parsed) => parsed.data);
  }
  return [];
}

export default function PayeesDirectory() {
  const router = useRouter();
  const [payees, setPayees] = useState<Payee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [type, setType] = useState<"employee" | "contractor" | "vendor">("contractor");
  const [taxId, setTaxId] = useState("");
  const [kycVerified, setKycVerified] = useState(true);
  const [payoutCurrency, setPayoutCurrency] = useState("IDR");
  const [defaultGrossAmount, setDefaultGrossAmount] = useState("");
  const [taxEstimatorEnabled, setTaxEstimatorEnabled] = useState(false);
  const [residentStatus, setResidentStatus] = useState<"resident" | "non_resident">("resident");
  const [maritalStatus, setMaritalStatus] = useState<"single" | "married">("single");
  const [dependents, setDependents] = useState("0");
  const [npwpPresent, setNpwpPresent] = useState(true);
  const [employmentType, setEmploymentType] = useState<"employee" | "freelancer">("employee");

  const [csvText, setCsvText] = useState("");
  const [rowErrors, setRowErrors] = useState<PayeeImportRowError[]>([]);

  const load = useCallback(async () => {
    try {
      const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
      const [response, orgResponse] = await Promise.all([
        fetch(`/api/payees${query}`),
        fetch("/api/orgs/active"),
      ]);
      if (orgResponse.ok) {
        const parsedOrg = ActiveOrgResponseSchema.safeParse(await orgResponse.json());
        if (parsedOrg.success) {
          setTaxEstimatorEnabled(parsedOrg.data.org.taxEstimatorEnabled);
        }
      }
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(errorMessage(payload, `Payee list failed with HTTP ${response.status}`));
        return;
      }
      const parsed = PayeeSchema.array().safeParse((payload as PayeeListPayload).payees);
      if (!parsed.success) {
        setError("Payee list failed schema validation");
        return;
      }
      setPayees(parsed.data);
      setSelectedIds((current) =>
        current.filter((id) => parsed.data.some((payee) => payee.id === id && payee.active)),
      );
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading payees");
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    const handler = () => {
      setLoading(true);
      void load();
    };
    window.addEventListener("confide:org-switch", handler);
    return () => window.removeEventListener("confide:org-switch", handler);
  }, [load]);

  function resetForm() {
    setEditingId(null);
    setName("");
    setEmail("");
    setType("contractor");
    setTaxId("");
    setKycVerified(true);
    setPayoutCurrency("IDR");
    setDefaultGrossAmount("");
    setResidentStatus("resident");
    setMaritalStatus("single");
    setDependents("0");
    setNpwpPresent(true);
    setEmploymentType("employee");
  }

  function startEdit(payee: Payee) {
    setEditingId(payee.id);
    setName(payee.name);
    setEmail(payee.email);
    setType(payee.type);
    setTaxId(payee.taxId);
    setKycVerified(payee.kycVerified);
    setPayoutCurrency(payee.payoutCurrency);
    setDefaultGrossAmount(payee.defaultGrossAmount);
    const profile = payee.taxProfile;
    setResidentStatus(profile?.residentStatus ?? "resident");
    setMaritalStatus(profile?.maritalStatus ?? "single");
    setDependents(String(profile?.dependents ?? 0));
    setNpwpPresent(profile?.npwpPresent ?? true);
    setEmploymentType(profile?.employmentType ?? "employee");
    setError(null);
    setInfo(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const payload = {
        name,
        email,
        type,
        taxId,
        kycVerified,
        payoutCurrency,
        defaultGrossAmount,
        ...(taxEstimatorEnabled
          ? {
              taxProfile: {
                residentStatus,
                maritalStatus,
                dependents: Number(dependents),
                npwpPresent,
                employmentType,
              },
            }
          : {}),
      };
      const response = await fetch(
        editingId ? `/api/payees/${encodeURIComponent(editingId)}` : "/api/payees",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const body: unknown = await response.json();
      if (!response.ok) {
        setError(errorMessage(body, `Could not save payee (HTTP ${response.status})`));
        return;
      }
      const parsed = PayeeSchema.safeParse(body);
      if (!parsed.success) {
        setError("Payee response failed schema validation");
        return;
      }
      setInfo(
        editingId
          ? `Updated payee ${parsed.data.name}`
          : `Added payee ${parsed.data.name} (${parsed.data.email})`,
      );
      resetForm();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error saving payee");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(payee: Payee) {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const response = await fetch(`/api/payees/${encodeURIComponent(payee.id)}/active`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ active: !payee.active }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(errorMessage(payload, `Could not update payee status (HTTP ${response.status})`));
        return;
      }
      setInfo(`${payee.active ? "Deactivated" : "Reactivated"} payee ${payee.name}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error changing payee status");
    } finally {
      setBusy(false);
    }
  }

  async function handleImportCsv() {
    setBusy(true);
    setError(null);
    setInfo(null);
    setRowErrors([]);
    try {
      const response = await fetch("/api/payees/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ csv: csvText }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setRowErrors(errorRowErrors(payload));
        setError(errorMessage(payload, `CSV import failed with HTTP ${response.status}`));
        return;
      }
      const imported =
        typeof payload === "object" && payload !== null && "imported" in payload && typeof payload.imported === "number"
          ? payload.imported
          : 0;
      setInfo(`Imported ${imported} payee(s) from CSV`);
      setCsvText("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error importing CSV");
    } finally {
      setBusy(false);
    }
  }

  function handleCsvFile(file: File | undefined) {
    if (!file) return;
    void file.text().then((text) => setCsvText(text));
  }

  async function handleStartRun() {
    if (selectedIds.length === 0) {
      setError("Select at least one active payee first");
      return;
    }
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const response = await fetch("/api/payees/start-run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ payeeIds: selectedIds }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(errorMessage(payload, `Could not start payroll run (HTTP ${response.status})`));
        return;
      }
      const parsed = StartPayrollRunResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setError("Payroll run intake response failed schema validation");
        return;
      }
      window.localStorage.setItem("confide:payee-intake", JSON.stringify(parsed.data));
      router.push("/employer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error starting payroll run");
    } finally {
      setBusy(false);
    }
  }

  const selectedPayees = useMemo(
    () => payees.filter((payee) => selectedIds.includes(payee.id)),
    [payees, selectedIds],
  );
  const activeCount = payees.filter((payee) => payee.active).length;

  function toggleSelection(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }

  return (
    <main data-ready={!loading ? "true" : "false"} className="mx-auto max-w-[1320px] px-4 pb-16 pt-7 sm:px-7">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 font-mono text-[10.5px] uppercase tracking-[0.12em] text-acid">
            Payee Directory · Organization-scoped roster
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[620] leading-[1.02] tracking-[-0.05em]">
            Payees &amp; Recipients
          </h1>
          <p className="m-0 max-w-[700px] text-[13.5px] text-muted">
            Save employees, contractors and vendors once. Emails are unique per organization, KYC
            flags gate runs, and every change lands in the Compliance Audit Log.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className={ui.chip}>{activeCount} active</span>
          <span className={ui.chip}>{payees.length} total</span>
        </div>
      </div>

      {error ? (
        <div role="alert" className={`${ui.alertBase} ${ui.alertError} mb-4 mt-0`}>
          <p className="m-0">{error}</p>
          {rowErrors.length > 0 ? (
            <ul className="mb-0 mt-2 list-disc pl-5 text-[11.5px]">
              {rowErrors.map((rowError, index) => (
                <li key={`${rowError.row}-${rowError.field}-${index}`}>
                  Row {rowError.row} · {rowError.field}: {rowError.message}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {info ? (
        <p role="status" className={`${ui.alertBase} ${ui.alertSuccess} mb-4 mt-0`}>
          {info}
        </p>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <section className={ui.card} aria-labelledby="payee-form-heading">
          <div className={ui.sectionHead}>
            <div className={ui.sectionHeadLeft}>
              <span className={ui.stepIndex}>{editingId ? "✎" : "+"}</span>
              <div>
                <h2 id="payee-form-heading" className={ui.stepTitle}>
                  {editingId ? "Edit Payee" : "Add Payee"}
                </h2>
                <p className={ui.stepDesc}>
                  Payee data stays off-chain inside your organization&apos;s database.
                </p>
              </div>
            </div>
          </div>
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => void handleSubmit(event)}>
            <label className="grid gap-1 text-[11.5px] text-muted">
              Name
              <input
                required
                className={ui.input}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ana Rojas"
              />
            </label>
            <label className="grid gap-1 text-[11.5px] text-muted">
              Email
              <input
                required
                type="email"
                className={ui.input}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="ana@example.com"
              />
            </label>
            <label className="grid gap-1 text-[11.5px] text-muted">
              Payee Type
              <select
                className={ui.input}
                value={type}
                onChange={(event) =>
                  setType(event.target.value as "employee" | "contractor" | "vendor")
                }
              >
                <option value="employee">Employee</option>
                <option value="contractor">Contractor</option>
                <option value="vendor">Vendor</option>
              </select>
            </label>
            <label className="grid gap-1 text-[11.5px] text-muted">
              Tax ID / KYC Reference
              <input
                className={ui.inputMono}
                value={taxId}
                onChange={(event) => setTaxId(event.target.value)}
                placeholder="ID-554321"
              />
            </label>
            <label className="grid gap-1 text-[11.5px] text-muted">
              Payout Currency
              <input
                required
                maxLength={3}
                className={ui.inputMono}
                value={payoutCurrency}
                onChange={(event) => setPayoutCurrency(event.target.value.toUpperCase())}
                placeholder="IDR"
              />
            </label>
            <label className="grid gap-1 text-[11.5px] text-muted">
              Default Gross Amount
              <input
                required
                className={ui.inputMono}
                value={defaultGrossAmount}
                onChange={(event) => setDefaultGrossAmount(event.target.value)}
                placeholder="12500000.00"
              />
            </label>
            <label className="flex items-center gap-2 text-[12px] text-muted sm:col-span-2">
              <input
                type="checkbox"
                checked={kycVerified}
                onChange={(event) => setKycVerified(event.target.checked)}
              />
              KYC verified (unverified payees are blocked with MISSING_KYC in drafts)
            </label>
            {taxEstimatorEnabled ? (
              <fieldset className="grid gap-2 rounded-[11px] border border-white/[0.08] bg-white/[0.02] p-3 sm:col-span-2">
                <legend className="px-1 font-mono text-[9px] uppercase tracking-[0.07em] text-acid">
                  PPh 21 tax profile (estimate only)
                </legend>
                <p className="m-0 text-[11px] text-muted">
                  Drives the advisory gross-to-net estimator. Figures are estimates only; nothing is
                  filed or remitted.
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="grid gap-1 text-[11px] text-muted">
                    Tax resident status
                    <select
                      aria-label="Tax resident status"
                      className={ui.input}
                      value={residentStatus}
                      onChange={(event) =>
                        setResidentStatus(event.target.value as "resident" | "non_resident")
                      }
                    >
                      <option value="resident">Resident (WNI / resident)</option>
                      <option value="non_resident">Non-resident</option>
                    </select>
                  </label>
                  <label className="grid gap-1 text-[11px] text-muted">
                    Marital status
                    <select
                      aria-label="Tax marital status"
                      className={ui.input}
                      value={maritalStatus}
                      onChange={(event) =>
                        setMaritalStatus(event.target.value as "single" | "married")
                      }
                    >
                      <option value="single">Single (TK)</option>
                      <option value="married">Married (K)</option>
                    </select>
                  </label>
                  <label className="grid gap-1 text-[11px] text-muted">
                    Dependents (0–3)
                    <input
                      aria-label="Tax dependents"
                      type="number"
                      min="0"
                      max="3"
                      className={ui.inputMono}
                      value={dependents}
                      onChange={(event) => setDependents(event.target.value)}
                    />
                  </label>
                  <label className="grid gap-1 text-[11px] text-muted">
                    Employment type
                    <select
                      aria-label="Tax employment type"
                      className={ui.input}
                      value={employmentType}
                      onChange={(event) =>
                        setEmploymentType(event.target.value as "employee" | "freelancer")
                      }
                    >
                      <option value="employee">Employee (monthly TER)</option>
                      <option value="freelancer">Freelancer (50% DPP)</option>
                    </select>
                  </label>
                </div>
                <label className="flex items-center gap-2 text-[12px] text-muted">
                  <input
                    type="checkbox"
                    aria-label="NPWP present"
                    checked={npwpPresent}
                    onChange={(event) => setNpwpPresent(event.target.checked)}
                  />
                  NPWP present (otherwise 20% higher withholding applies)
                </label>
              </fieldset>
            ) : null}
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button type="submit" disabled={busy} className={ui.btnAccent}>
                <Plus size={14} /> {editingId ? "Save payee" : "Add payee"}
              </button>
              {editingId ? (
                <button type="button" className={ui.btnSecondary} onClick={resetForm}>
                  Cancel edit
                </button>
              ) : null}
            </div>
          </form>
        </section>

        <section className={ui.card} aria-labelledby="import-heading">
          <div className={ui.sectionHead}>
            <div className={ui.sectionHeadLeft}>
              <span className={ui.stepIndex}>↑</span>
              <div>
                <h2 id="import-heading" className={ui.stepTitle}>
                  CSV Import
                </h2>
                <p className={ui.stepDesc}>
                  Header: name,email,type,tax_id,kyc_verified,payout_currency,default_gross_amount.
                  Any invalid row rejects the whole import with row-level errors.
                </p>
              </div>
            </div>
          </div>
          <div className="grid gap-3">
            <input
              aria-label="Payee CSV file"
              type="file"
              accept=".csv,text/csv"
              className="cursor-pointer rounded-lg border border-white/[0.08] bg-elevated p-[7px] text-[11.5px] text-muted"
              onChange={(event) => handleCsvFile(event.target.files?.[0])}
            />
            <textarea
              aria-label="Payee CSV text"
              rows={6}
              className={`${ui.input} font-mono text-[11px]`}
              value={csvText}
              onChange={(event) => setCsvText(event.target.value)}
              placeholder="name,email,type,tax_id,kyc_verified,payout_currency,default_gross_amount"
            />
            <button
              type="button"
              disabled={busy || csvText.trim() === ""}
              onClick={() => void handleImportCsv()}
              className={ui.btnSecondary}
            >
              <Upload size={14} /> Import CSV
            </button>
          </div>
        </section>
      </div>

      <section className={`${ui.card} mt-4`} aria-labelledby="payee-list-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="m-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">
              Organization roster
            </p>
            <h2 id="payee-list-heading" className="mb-1 mt-1 text-[18px] font-semibold tracking-[-0.03em]">
              Active &amp; Inactive Payees
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-dim" aria-hidden="true" />
              <input
                aria-label="Search payees"
                className={`${ui.input} w-[220px] pl-8`}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, email, tax ID"
              />
            </label>
            <button
              type="button"
              disabled={busy || selectedPayees.length === 0}
              onClick={() => void handleStartRun()}
              className={ui.btnAccent}
              data-testid="start-payroll-run"
            >
              <Download size={14} /> Start payroll run ({selectedPayees.length})
            </button>
          </div>
        </div>
        {loading ? <p className="mt-4 text-[12.5px] text-muted">Loading payees…</p> : null}
        {!loading && payees.length === 0 ? (
          <div className="mt-4 rounded-[12px] border border-dashed border-white/15 p-6 text-center">
            <Users size={22} className="mx-auto text-dim" aria-hidden="true" />
            <p className="mb-0 mt-2 text-[13px] text-muted">
              No payees yet. Add a payee or import a CSV roster to build payroll runs in a few clicks.
            </p>
          </div>
        ) : null}
        {payees.length > 0 ? (
          <div className={`${ui.tableWrap} mt-3`}>
            <table className={ui.table} aria-label="Payee directory">
              <thead>
                <tr>
                  <th className={ui.th} />
                  <th className={ui.th}>Payee</th>
                  <th className={ui.th}>Type</th>
                  <th className={ui.th}>Currency</th>
                  <th className={ui.th}>Default gross</th>
                  <th className={ui.th}>KYC / Tax ID</th>
                  <th className={ui.th}>Status</th>
                  <th className={ui.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {payees.map((payee) => (
                  <tr key={payee.id}>
                    <td className={ui.td}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${payee.name}`}
                        disabled={!payee.active}
                        checked={selectedIds.includes(payee.id)}
                        onChange={() => toggleSelection(payee.id)}
                      />
                    </td>
                    <td className={ui.td}>
                      <div className="font-medium text-ink">{payee.name}</div>
                      <div className="font-mono text-[10.5px] text-dim">{payee.email}</div>
                      <div className="text-[10px] text-dim">Updated {formatTimestamp(payee.updatedAt)}</div>
                    </td>
                    <td className={ui.td}>{payee.type}</td>
                    <td className={`${ui.td} font-mono`}>{payee.payoutCurrency}</td>
                    <td className={`${ui.td} font-mono`}>{payee.defaultGrossAmount}</td>
                    <td className={ui.td}>
                      <span className={payee.kycVerified ? ui.badgeOk : ui.badgeError}>
                        {payee.kycVerified ? "KYC verified" : "MISSING_KYC"}
                      </span>
                      <div className="mt-1 font-mono text-[10.5px] text-dim">
                        {payee.taxId.trim() === "" ? "No tax ID" : payee.taxId}
                      </div>
                    </td>
                    <td className={ui.td}>
                      <span className={payee.active ? ui.badgeOk : ui.badgeWarn}>
                        {payee.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className={ui.td}>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          className={ui.btnSmallSecondary}
                          onClick={() => startEdit(payee)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className={payee.active ? ui.btnDanger : ui.btnSmallSecondary}
                          disabled={busy}
                          onClick={() => void handleToggleActive(payee)}
                        >
                          {payee.active ? (
                            <>
                              <UserX size={12} /> Deactivate
                            </>
                          ) : (
                            <>
                              <UserCheck size={12} /> Reactivate
                            </>
                          )}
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
    </main>
  );
}
