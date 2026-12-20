"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Download,
  Plus,
  Search,
  ShieldCheck,
  Upload,
  UserCheck,
  UserX,
  Users,
  Wallet,
} from "@/components/design-system/icon-compat";
import { Modal } from "@/components/design-system/modal";
import {
  PayeeImportRowErrorSchema,
  PayeeSchema,
  StartPayrollRunResponseSchema,
} from "@/lib/payees/schema";
import type { Payee, PayeeImportRowError } from "@/lib/payees/schema";
import { ActiveOrgResponseSchema } from "@/lib/auth/schema";
import { toast } from "@/components/design-system/sonner";
import { ui } from "@/lib/ds-ui";
import { formatTimestamp } from "@/lib/design-system/format";
import {
  PageSkeleton,
  StatsCardsSkeleton,
  TablePanelSkeleton,
} from "@/components/design-system/page-skeletons";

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
  const [payeeModalOpen, setPayeeModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);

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
        toast.error(errorMessage(payload, `Payee list failed with HTTP ${response.status}`));
        return;
      }
      const parsed = PayeeSchema.array().safeParse((payload as PayeeListPayload).payees);
      if (!parsed.success) {
        toast.error("Payee list failed schema validation");
        return;
      }
      setPayees(parsed.data);
      setSelectedIds((current) =>
        current.filter((id) => parsed.data.some((payee) => payee.id === id && payee.active)),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error loading payees");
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
    setPayeeModalOpen(true);
  }

  function openNewPayee() {
    resetForm();
    setPayeeModalOpen(true);
  }

  function closePayeeModal() {
    setPayeeModalOpen(false);
    resetForm();
  }

  function openImportModal() {
    setImportModalOpen(true);
  }

  function closeImportModal() {
    setImportModalOpen(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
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
        toast.error(errorMessage(body, `Could not save payee (HTTP ${response.status})`));
        return;
      }
      const parsed = PayeeSchema.safeParse(body);
      if (!parsed.success) {
        toast.error("Payee response failed schema validation");
        return;
      }
      toast.success(
        editingId
          ? `Updated payee ${parsed.data.name}`
          : `Added payee ${parsed.data.name} (${parsed.data.email})`,
      );
      resetForm();
      setPayeeModalOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error saving payee");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(payee: Payee) {
    setBusy(true);
    try {
      const response = await fetch(`/api/payees/${encodeURIComponent(payee.id)}/active`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ active: !payee.active }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        toast.error(errorMessage(payload, `Could not update payee status (HTTP ${response.status})`));
        return;
      }
      toast.success(`${payee.active ? "Deactivated" : "Reactivated"} payee ${payee.name}`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error changing payee status");
    } finally {
      setBusy(false);
    }
  }

  async function handleImportCsv() {
    setBusy(true);
    try {
      const response = await fetch("/api/payees/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ csv: csvText }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const rows = errorRowErrors(payload);
        const description = rows
          .map((rowError) => `Row ${rowError.row} · ${rowError.field}: ${rowError.message}`)
          .join("; ");
        toast.error(
          errorMessage(payload, `CSV import failed with HTTP ${response.status}`),
          description ? { description } : undefined,
        );
        return;
      }
      const imported =
        typeof payload === "object" && payload !== null && "imported" in payload && typeof payload.imported === "number"
          ? payload.imported
          : 0;
      toast.success(`Imported ${imported} payee(s) from CSV`);
      setCsvText("");
      setImportModalOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error importing CSV");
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
      toast.error("Select at least one active payee first");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/payees/start-run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ payeeIds: selectedIds }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        toast.error(errorMessage(payload, `Could not start payroll run (HTTP ${response.status})`));
        return;
      }
      const parsed = StartPayrollRunResponseSchema.safeParse(payload);
      if (!parsed.success) {
        toast.error("Payroll run intake response failed schema validation");
        return;
      }
      window.localStorage.setItem("confide:payee-intake", JSON.stringify(parsed.data));
      router.push("/employer");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error starting payroll run");
    } finally {
      setBusy(false);
    }
  }

  const selectedPayees = useMemo(
    () => payees.filter((payee) => selectedIds.includes(payee.id)),
    [payees, selectedIds],
  );
  const activeCount = payees.filter((payee) => payee.active).length;
  const inactiveCount = payees.length - activeCount;
  const verifiedCount = payees.filter((payee) => payee.kycVerified).length;
  const currencies = Array.from(new Set(payees.map((payee) => payee.payoutCurrency))).sort();

  function toggleSelection(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }

  if (loading) {
    return (
      <PageSkeleton label="Loading payees">
        <StatsCardsSkeleton />
        <TablePanelSkeleton rows={6} className="mt-4" />
      </PageSkeleton>
    );
  }

  return (
    <main data-ready="true" className="mx-auto max-w-[1320px] px-4 pb-16 pt-7 sm:px-7">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 text-[10.5px] text-ds-blue">
            Payee Directory · Organization-scoped roster
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[560] leading-[1.02] tracking-[-0.05em]">
            Payees &amp; Recipients
          </h1>
          <p className="m-0 max-w-[700px] text-[13.5px] text-ds-muted">
            Save employees, contractors and vendors once. Emails are unique per organization, KYC
            flags gate runs, and every change lands in the Compliance Audit Log.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={ui.btnSecondary} onClick={openImportModal}>
            <Upload size={14} /> Import from CSV
          </button>
          <button type="button" className={ui.btnAccent} onClick={openNewPayee}>
            <Plus size={14} /> New payee
          </button>
        </div>
      </div>

            <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Payee directory statistics">
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ds-muted">Active payees</span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-green-soft text-ds-green">
              <UserCheck size={16} />
            </span>
          </div>
          <div className="mt-3 text-[28px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">{activeCount}</div>
          <div className="mt-1.5 text-[11.5px] text-ds-faint">
            {payees.length} total · {inactiveCount} inactive
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ds-surface-muted">
            <div className="h-full rounded-full bg-ds-green" style={{ width: `${payees.length > 0 ? Math.round((activeCount / payees.length) * 100) : 0}%` }} />
          </div>
        </div>
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ds-muted">KYC verified</span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-blue-soft text-ds-blue">
              <ShieldCheck size={16} />
            </span>
          </div>
          <div className="mt-3 text-[28px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">{verifiedCount}</div>
          <div className="mt-1.5 text-[11.5px] text-ds-faint">
            of {payees.length} ready for payroll runs
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ds-surface-muted">
            <div className="h-full rounded-full bg-ds-blue" style={{ width: `${payees.length > 0 ? Math.round((verifiedCount / payees.length) * 100) : 0}%` }} />
          </div>
        </div>
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ds-muted">Currencies covered</span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-violet-soft text-ds-violet">
              <Wallet size={16} />
            </span>
          </div>
          <div className="mt-3 text-[28px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">{currencies.length}</div>
          <div className="mt-1.5 truncate text-[11.5px] text-ds-faint">
            {currencies.length > 0 ? currencies.join(" · ") : "No payout currencies yet"}
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {currencies.slice(0, 4).map((code) => (
              <span key={code} className={ui.chip}>{code}</span>
            ))}
          </div>
        </div>
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ds-muted">Selected for next run</span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-teal-soft text-ds-teal-ink">
              <Download size={16} />
            </span>
          </div>
          <div className="mt-3 text-[28px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">{selectedIds.length}</div>
          <div className="mt-1.5 text-[11.5px] text-ds-faint">
            of {activeCount} active payees selected
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ds-surface-muted">
            <div className="h-full rounded-full bg-ds-teal" style={{ width: `${activeCount > 0 ? Math.round((selectedIds.length / activeCount) * 100) : 0}%` }} />
          </div>
        </div>
      </section>

            <section className={`${ui.card} mt-4`} aria-labelledby="payee-list-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="m-0 text-[9.5px] text-ds-faint">
              Organization roster
            </p>
            <h2 id="payee-list-heading" className="mb-1 mt-1 text-[18px] font-semibold tracking-[-0.03em]">
              Active &amp; Inactive Payees
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ds-faint" aria-hidden="true" />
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
        {!loading && payees.length === 0 ? (
          <div className="mt-4 rounded-[12px] border border-dashed border-ds-line-strong/80 p-6 text-center">
            <Users size={22} className="mx-auto text-ds-faint" aria-hidden="true" />
            <p className="mb-0 mt-2 text-[13px] text-ds-muted">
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
                      <div className="font-medium text-ds-ink">{payee.name}</div>
                      <div className="text-[10.5px] text-ds-faint">{payee.email}</div>
                      <div className="text-[10px] text-ds-faint">Updated {formatTimestamp(payee.updatedAt)}</div>
                    </td>
                    <td className={ui.td}>{payee.type}</td>
                    <td className={`${ui.td}`}>{payee.payoutCurrency}</td>
                    <td className={`${ui.td}`}>{payee.defaultGrossAmount}</td>
                    <td className={ui.td}>
                      <span className={payee.kycVerified ? ui.badgeOk : ui.badgeError}>
                        {payee.kycVerified ? "KYC verified" : "MISSING_KYC"}
                      </span>
                      <div className="mt-1 text-[10.5px] text-ds-faint">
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

      <Modal
        open={payeeModalOpen}
        onClose={closePayeeModal}
        title={editingId ? "Edit Payee" : "Add Payee"}
        description="Payee data stays off-chain inside your organization's database."
        size="md"
        footer={
          <>
            <button type="button" className={ui.btnSecondary} onClick={closePayeeModal}>
              Cancel
            </button>
            <button type="submit" form="payee-form" disabled={busy} className={ui.btnAccent}>
              <Plus size={14} /> {busy ? "Saving…" : editingId ? "Save payee" : "Add payee"}
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <form id="payee-form" className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => void handleSubmit(event)}>
            <label className="grid gap-1 text-[11.5px] text-ds-muted">
              Name
              <input
                required
                className={ui.input}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ana Rojas"
              />
            </label>
            <label className="grid gap-1 text-[11.5px] text-ds-muted">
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
            <label className="grid gap-1 text-[11.5px] text-ds-muted">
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
            <label className="grid gap-1 text-[11.5px] text-ds-muted">
              Tax ID / KYC Reference
              <input
                className={ui.inputMono}
                value={taxId}
                onChange={(event) => setTaxId(event.target.value)}
                placeholder="ID-554321"
              />
            </label>
            <label className="grid gap-1 text-[11.5px] text-ds-muted">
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
            <label className="grid gap-1 text-[11.5px] text-ds-muted">
              Default Gross Amount
              <input
                required
                className={ui.inputMono}
                value={defaultGrossAmount}
                onChange={(event) => setDefaultGrossAmount(event.target.value)}
                placeholder="12500000.00"
              />
            </label>
            <label className="flex items-center gap-2 text-[12px] text-ds-muted sm:col-span-2">
              <input
                type="checkbox"
                checked={kycVerified}
                onChange={(event) => setKycVerified(event.target.checked)}
              />
              KYC verified (unverified payees are blocked with MISSING_KYC in drafts)
            </label>
            {taxEstimatorEnabled ? (
              <fieldset className="grid gap-2 rounded-[10px] border border-ds-line bg-ds-surface-soft p-3 sm:col-span-2">
                <legend className="px-1 text-[9px] text-ds-blue">
                  PPh 21 tax profile (estimate only)
                </legend>
                <p className="m-0 text-[11px] text-ds-muted">
                  Drives the advisory gross-to-net estimator. Figures are estimates only; nothing is
                  filed or remitted.
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="grid gap-1 text-[11px] text-ds-muted">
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
                  <label className="grid gap-1 text-[11px] text-ds-muted">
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
                  <label className="grid gap-1 text-[11px] text-ds-muted">
                    Dependents (0 to 3)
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
                  <label className="grid gap-1 text-[11px] text-ds-muted">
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
                <label className="flex items-center gap-2 text-[12px] text-ds-muted">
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
          </form>
        </div>
      </Modal>

      <Modal
        open={importModalOpen}
        onClose={closeImportModal}
        title="Import Payees from CSV"
        description="Header: name,email,type,tax_id,kyc_verified,payout_currency,default_gross_amount. Any invalid row rejects the whole import with row-level errors."
        size="md"
        footer={
          <>
            <button type="button" className={ui.btnSecondary} onClick={closeImportModal}>
              Cancel
            </button>
            <button
              type="button"
              disabled={busy || csvText.trim() === ""}
              onClick={() => void handleImportCsv()}
              className={ui.btnAccent}
            >
              <Upload size={14} /> {busy ? "Importing…" : "Import CSV"}
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid gap-3">
            <input
              aria-label="Payee CSV file"
              type="file"
              accept=".csv,text/csv"
              className="cursor-pointer rounded-[10px] border border-ds-line bg-ds-surface p-[7px] text-[11.5px] text-ds-muted"
              onChange={(event) => handleCsvFile(event.target.files?.[0])}
            />
            <textarea
              aria-label="Payee CSV text"
              rows={6}
              className={`${ui.input} text-[11px]`}
              value={csvText}
              onChange={(event) => setCsvText(event.target.value)}
              placeholder="name,email,type,tax_id,kyc_verified,payout_currency,default_gross_amount"
            />
          </div>
        </div>
      </Modal>
    </main>
  );
}
