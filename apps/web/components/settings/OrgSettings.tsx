"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  Save,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import {
  ActiveOrgResponseSchema,
  AuditEventListResponseSchema,
  OrganizationSchema,
} from "@/lib/auth/schema";
import type { AuditEvent, Organization } from "@/lib/auth/schema";
import { formatTimestamp } from "@/lib/design-system/format";
import { ui } from "@/lib/ui";
import { MemberListResponseSchema } from "@/lib/members/schema";
import type { Member, OrganizationInvite } from "@/lib/members/schema";

const TEAM_ROLES = [
  {
    role: "Finance Admin",
    icon: UserCheck,
    description:
      "Manages invoices, payroll batches, organization profile, policy caps, and email dispatch.",
  },
  {
    role: "MPC Approver",
    icon: ShieldCheck,
    description:
      "Approves Fystack MPC Treasury withdrawal transfers and wallet policy within Sandbox guardrails.",
  },
  {
    role: "Compliance Auditor",
    icon: ClipboardList,
    description:
      "Reviews Compliance Audit Log records and downloads Zero-PII Compliance Attestation receipts.",
  },
] as const;

export default function OrgSettings() {
  const router = useRouter();
  const [org, setOrg] = useState<Organization | null>(null);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [legalName, setLegalName] = useState("");
  const [taxId, setTaxId] = useState("");
  const [address, setAddress] = useState("");
  const [policyCapUsd, setPolicyCapUsd] = useState("10000");
  const [taxEstimatorEnabled, setTaxEstimatorEnabled] = useState(false);
  const [reminderDelayDays, setReminderDelayDays] = useState("7");
  const [reminderMaxCount, setReminderMaxCount] = useState("3");
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<OrganizationInvite[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState<"finance_admin" | "mpc_approver" | "compliance_auditor">(
    "mpc_approver",
  );
  const [memberBusy, setMemberBusy] = useState<string | null>(null);
  const [memberFeedback, setMemberFeedback] = useState<string | null>(null);
  const [memberError, setMemberError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [orgResponse, auditResponse, membersResponse] = await Promise.all([
        fetch("/api/orgs/active"),
        fetch("/api/audit/events"),
        fetch("/api/members"),
      ]);
      const orgPayload: unknown = await orgResponse.json();
      if (!orgResponse.ok) {
        setError("Could not load active organization settings");
        return;
      }
      const parsedOrg = ActiveOrgResponseSchema.safeParse(orgPayload);
      if (!parsedOrg.success) {
        setError("Organization settings response failed schema validation");
        return;
      }
      setOrg(parsedOrg.data.org);
      setName(parsedOrg.data.org.name);
      setLegalName(parsedOrg.data.org.legalName);
      setTaxId(parsedOrg.data.org.taxId);
      setAddress(parsedOrg.data.org.address);
      setPolicyCapUsd(String(parsedOrg.data.org.defaultPolicyCapUsd));
      setTaxEstimatorEnabled(parsedOrg.data.org.taxEstimatorEnabled);
      setReminderDelayDays(String(parsedOrg.data.org.reminderDelayDays));
      setReminderMaxCount(String(parsedOrg.data.org.reminderMaxCount));

      if (membersResponse.ok) {
        const parsedMembers = MemberListResponseSchema.safeParse(await membersResponse.json());
        if (parsedMembers.success) {
          setMembers(parsedMembers.data.members);
          setInvites(parsedMembers.data.invites);
        }
      }
      if (auditResponse.ok) {
        const auditPayload: unknown = await auditResponse.json();
        const parsedAudit = AuditEventListResponseSchema.safeParse(auditPayload);
        if (parsedAudit.success) {
          setAuditEvents(parsedAudit.data.events);
        }
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading settings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const handler = () => void load();
    window.addEventListener("confide:org-switch", handler);
    return () => window.removeEventListener("confide:org-switch", handler);
  }, [load]);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setStatusMessage(null);
    try {
      const response = await fetch("/api/orgs/active", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          legalName: legalName.trim(),
          taxId: taxId.trim(),
          address: address.trim(),
          defaultPolicyCapUsd: Number(policyCapUsd),
          taxEstimatorEnabled,
          reminderDelayDays: Number(reminderDelayDays),
          reminderMaxCount: Number(reminderMaxCount),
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
            : `Settings update failed with HTTP ${response.status}`;
        setError(message);
        return;
      }
      const parsed = ActiveOrgResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setError("Organization update response failed schema validation");
        return;
      }
      setOrg(OrganizationSchema.parse(parsed.data.org));
      setStatusMessage(
        `Organization settings saved · default AI policy cap $${parsed.data.org.defaultPolicyCapUsd}`,
      );
      window.dispatchEvent(new Event("confide:org-switch"));
      router.refresh();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error saving settings");
    } finally {
      setSaving(false);
    }
  }

  async function handleMemberRoleChange(userId: string, role: string) {
    setMemberBusy(userId);
    setMemberError(null);
    setMemberFeedback(null);
    try {
      const response = await fetch(`/api/members/${encodeURIComponent(userId)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setMemberError(
          typeof payload === "object" &&
            payload !== null &&
            "error" in payload &&
            typeof payload.error === "object" &&
            payload.error !== null &&
            "message" in payload.error &&
            typeof payload.error.message === "string"
            ? payload.error.message
            : `Role update failed with HTTP ${response.status}`,
        );
        return;
      }
      setMemberFeedback(`Updated member role to ${role}`);
      await load();
    } catch (err) {
      setMemberError(err instanceof Error ? err.message : "Network error updating member role");
    } finally {
      setMemberBusy(null);
    }
  }

  async function handleInviteMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMemberBusy("invite");
    setMemberError(null);
    setMemberFeedback(null);
    try {
      const response = await fetch("/api/members", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          ...(inviteName.trim() !== "" ? { name: inviteName.trim() } : {}),
          role: inviteRole,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setMemberError(
          typeof payload === "object" &&
            payload !== null &&
            "error" in payload &&
            typeof payload.error === "object" &&
            payload.error !== null &&
            "message" in payload.error &&
            typeof payload.error.message === "string"
            ? payload.error.message
            : `Invite failed with HTTP ${response.status}`,
        );
        return;
      }
      setMemberFeedback(`Invited ${inviteEmail.trim()} as ${inviteRole}`);
      setInviteEmail("");
      setInviteName("");
      await load();
    } catch (err) {
      setMemberError(err instanceof Error ? err.message : "Network error inviting member");
    } finally {
      setMemberBusy(null);
    }
  }

  return (
    <main
      data-ready={!loading && org ? "true" : "false"}
      className="mx-auto max-w-[1320px] px-4 pb-16 pt-7 sm:px-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 font-mono text-[10.5px] uppercase tracking-[0.12em] text-acid">
            Organization policy &amp; governance · {org?.name ?? "Workspace"}
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[620] leading-[1.02] tracking-[-0.05em]">
            Organization &amp; Compliance Settings
          </h1>
          <p className="m-0 max-w-[700px] text-[13.5px] text-muted">
            Update legal entity metadata and the default AI policy cap USD (automatically applied to
            new payroll audits), inspect separation-of-duties governance roles, and review the full
            organization Compliance Audit Log.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-[9px] border border-white/15 bg-white/[0.055] px-3.5 py-2.5 text-[13px] font-semibold text-ink hover:bg-white/[0.09]"
          >
            Executive Dashboard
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
        <section className="rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.02),transparent_42%),#0e1014] p-4 sm:p-5" aria-labelledby="org-profile-heading">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-[10px] border border-white/12 bg-white/[0.04] text-acid">
              <Building2 size={17} aria-hidden="true" />
            </span>
            <div>
              <p className="m-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">
                Legal entity profile
              </p>
              <h2 id="org-profile-heading" className="mb-1 mt-1 text-[18px] font-semibold tracking-[-0.03em]">
                Organization Profile &amp; AI Policy Cap
              </h2>
              <p className="m-0 text-[12px] text-muted">
                Organization ID <span className="font-mono text-[10.5px]">{org?.id ?? "—"}</span>
              </p>
            </div>
          </div>

          <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={(event) => void handleSave(event)}>
            <label className="grid gap-1 text-[11.5px] text-muted">
              Organization Name
              <input
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-[12.5px] text-ink"
              />
            </label>
            <label className="grid gap-1 text-[11.5px] text-muted">
              Legal Entity Name
              <input
                value={legalName}
                onChange={(event) => setLegalName(event.target.value)}
                className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-[12.5px] text-ink"
              />
            </label>
            <label className="grid gap-1 text-[11.5px] text-muted">
              Tax ID
              <input
                value={taxId}
                onChange={(event) => setTaxId(event.target.value)}
                className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 font-mono text-[12px] text-ink"
              />
            </label>
            <label className="grid gap-1 text-[11.5px] text-muted">
              Default AI Policy Cap (USD)
              <input
                type="number"
                min="1"
                step="1"
                required
                value={policyCapUsd}
                onChange={(event) => setPolicyCapUsd(event.target.value)}
                className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 font-mono text-[12px] text-ink"
              />
            </label>
            <label className="grid gap-1 text-[11.5px] text-muted sm:col-span-2">
              Registered Address
              <input
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-[12.5px] text-ink"
              />
            </label>
            <label className="flex items-start gap-2 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2.5 text-[12px] text-muted sm:col-span-2">
              <input
                type="checkbox"
                data-testid="tax-estimator-toggle"
                checked={taxEstimatorEnabled}
                onChange={(event) => setTaxEstimatorEnabled(event.target.checked)}
                className="mt-0.5"
              />
              <span>
                <span className="block font-medium text-ink">
                  Enable Indonesian PPh 21 withholding estimator (optional)
                </span>
                <span className="mt-0.5 block text-[11.5px]">
                  Off by default. Shows advisory gross / estimated PPh 21 / net breakdown using
                  per-payee tax profiles. Estimates are clearly labelled and never filed, remitted,
                  sent on-chain or sent to Fystack.
                </span>
              </span>
            </label>
            <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
              <label className="grid gap-1 text-[11.5px] text-muted">
                Claim reminder delay (days)
                <input
                  aria-label="Reminder delay days"
                  type="number"
                  min="0"
                  max="90"
                  required
                  value={reminderDelayDays}
                  onChange={(event) => setReminderDelayDays(event.target.value)}
                  className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 font-mono text-[12px] text-ink"
                />
              </label>
              <label className="grid gap-1 text-[11.5px] text-muted">
                Maximum reminders per claim
                <input
                  aria-label="Reminder maximum count"
                  type="number"
                  min="1"
                  max="10"
                  required
                  value={reminderMaxCount}
                  onChange={(event) => setReminderMaxCount(event.target.value)}
                  className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 font-mono text-[12px] text-ink"
                />
              </label>
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-[9px] bg-acid px-3.5 py-2.5 text-[13px] font-semibold text-black disabled:opacity-50"
              >
                <Save size={14} /> {saving ? "Saving settings…" : "Save Organization Settings"}
              </button>
              <span className="text-[11.5px] text-dim">
                Policy cap syncs automatically into new payroll audits on /employer.
              </span>
            </div>
          </form>

          <div className="mt-5 border-t border-white/[0.08] pt-4" aria-labelledby="governance-roles-heading">
            <div className="flex items-center gap-2">
              <Users size={15} className="text-acid" aria-hidden="true" />
              <h2 id="governance-roles-heading" className="m-0 text-[15px] font-semibold tracking-[-0.02em]">
                Separation-of-Duties Governance Roles
              </h2>
            </div>
            <p className="m-0 mt-1 text-[11.5px] text-muted">
              No single role can both create payroll batches and approve Fystack MPC treasury funding
              without explicit policy separation.
            </p>
            <div className="mt-3 grid gap-2.5">
              {TEAM_ROLES.map((role) => {
                const Icon = role.icon;
                return (
                  <div
                    key={role.role}
                    className="flex items-start gap-3 rounded-[11px] border border-white/[0.08] bg-white/[0.02] px-3 py-2.5"
                    data-testid={`role-${role.role.toLowerCase().replace(/\s+/g, "-")}`}
                  >
                    <Icon size={15} className="mt-0.5 shrink-0 text-acid" aria-hidden="true" />
                    <div>
                      <div className="text-[12.5px] font-semibold text-ink">{role.role}</div>
                      <div className="mt-0.5 text-[11.5px] leading-relaxed text-muted">
                        {role.description}
                      </div>
                    </div>
                    <CheckCircle2 size={14} className="ml-auto mt-0.5 shrink-0 text-emerald-glow" aria-hidden="true" />
                  </div>
                );
              })}
            </div>

            <div className="mt-5 border-t border-white/[0.08] pt-4" aria-labelledby="team-members-heading">
              <div className="flex items-center gap-2">
                <Users size={15} className="text-acid" aria-hidden="true" />
                <h2 id="team-members-heading" className="m-0 text-[15px] font-semibold tracking-[-0.02em]">
                  Team Members &amp; Role Assignment
                </h2>
              </div>
              <p className="m-0 mt-1 text-[11.5px] text-muted">
                Assign enforced roles to real members. Only admins can change roles or invite members.
              </p>
              {memberError ? (
                <p role="alert" className="mb-0 mt-2 rounded-lg border border-red-glow/25 bg-red-glow/[0.08] px-3 py-2 text-[12px] text-red-200">
                  {memberError}
                </p>
              ) : null}
              {memberFeedback ? (
                <p role="status" className="mb-0 mt-2 rounded-lg border border-emerald-glow/25 bg-emerald-glow/[0.08] px-3 py-2 text-[12px] text-emerald-200">
                  {memberFeedback}
                </p>
              ) : null}
              <ul className="m-0 mt-3 grid list-none gap-2 p-0" aria-label="Organization members">
                {members.map((member) => (
                  <li
                    key={member.userId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[11px] border border-white/[0.08] bg-white/[0.02] px-3 py-2.5"
                    data-testid={`member-${member.email}`}
                  >
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-medium text-ink">{member.name}</div>
                      <div className="font-mono text-[10.5px] text-dim">{member.email}</div>
                    </div>
                    <select
                      aria-label={`Role for ${member.email}`}
                      value={member.role}
                      disabled={memberBusy === member.userId}
                      onChange={(event) => void handleMemberRoleChange(member.userId, event.target.value)}
                      className={`${ui.input} w-[210px]`}
                    >
                      {member.role === "finance_admin_approver" ? (
                        <option value="finance_admin_approver">Finance Admin + MPC Approver (Demo)</option>
                      ) : null}
                      <option value="finance_admin">Finance Admin (Maker)</option>
                      <option value="mpc_approver">MPC Approver (Checker)</option>
                      <option value="compliance_auditor">Compliance Auditor (Read-only)</option>
                    </select>
                  </li>
                ))}
              </ul>
              <form className="mt-3 grid gap-2 rounded-[11px] border border-white/[0.08] bg-white/[0.02] p-3 sm:grid-cols-[1fr_1fr_auto_auto]" onSubmit={(event) => void handleInviteMember(event)}>
                <input
                  aria-label="Invite member email"
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(event) => setInviteEmail(event.target.value)}
                  placeholder="teammate@company.com"
                  className={ui.input}
                />
                <input
                  aria-label="Invite member name"
                  value={inviteName}
                  onChange={(event) => setInviteName(event.target.value)}
                  placeholder="Name (optional)"
                  className={ui.input}
                />
                <select
                  aria-label="Invite member role"
                  value={inviteRole}
                  onChange={(event) =>
                    setInviteRole(
                      event.target.value as "finance_admin" | "mpc_approver" | "compliance_auditor",
                    )
                  }
                  className={ui.input}
                >
                  <option value="finance_admin">Finance Admin (Maker)</option>
                  <option value="mpc_approver">MPC Approver (Checker)</option>
                  <option value="compliance_auditor">Compliance Auditor (Read-only)</option>
                </select>
                <button
                  type="submit"
                  disabled={memberBusy === "invite"}
                  className={ui.btnAccent}
                >
                  {memberBusy === "invite" ? "Inviting…" : "Invite member"}
                </button>
              </form>
              {invites.length > 0 ? (
                <div className="mt-3">
                  <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">
                    Pending invitations
                  </div>
                  <ul className="m-0 mt-1.5 grid list-none gap-1.5 p-0">
                    {invites.map((invite) => (
                      <li key={invite.id} className="rounded-lg border border-white/[0.07] bg-white/[0.02] px-2.5 py-2 font-mono text-[10.5px] text-muted">
                        {invite.email} · {invite.role} · {invite.status}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </div>
        </section>

        <section className="rounded-[15px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.02),transparent_42%),#0e1014] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="m-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">
                Accountability trail
              </p>
              <h2 className="mb-0 mt-1 text-[18px] font-semibold tracking-[-0.03em]">
                Full Compliance Audit Log
              </h2>
            </div>
            <span className="font-mono text-[10px] text-dim">{auditEvents.length} events</span>
          </div>
          {auditEvents.length === 0 ? (
            <p className="m-0 mt-4 text-[12.5px] text-muted">
              No audit events recorded for this organization yet.
            </p>
          ) : (
            <ul
              className="m-0 mt-3 grid max-h-[620px] list-none gap-2 overflow-y-auto p-0"
              aria-label="Full organization compliance audit log"
            >
              {auditEvents.map((event) => (
                <li
                  key={event.id}
                  className="rounded-[10px] border border-white/[0.07] bg-white/[0.02] px-3 py-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.05em] text-acid">
                      {event.type}
                    </span>
                    <span className="font-mono text-[9.5px] text-dim">
                      {formatTimestamp(event.createdAt)}
                    </span>
                  </div>
                  <div className="mt-1 text-[12px] text-ink">{event.summary}</div>
                  <div className="mt-0.5 text-[10.5px] text-dim">{event.actorEmail}</div>
                </li>
              ))}
            </ul>
          )}
          <p className="m-0 mt-4 text-[11px] text-dim">
            Sign Out is available in the workspace sidebar to securely end this session.
          </p>
        </section>
      </div>
    </main>
  );
}
