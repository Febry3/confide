"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  Plus,
  Save,
  ShieldCheck,
  UserCheck,
  Users,
} from "@/components/design-system/icon-compat";
import {
  ActiveOrgResponseSchema,
  AuditEventListResponseSchema,
  OrganizationSchema,
} from "@/lib/auth/schema";
import type { AuditEvent, Organization } from "@/lib/auth/schema";
import { formatTimestamp } from "@/lib/design-system/format";
import { toast } from "@/components/design-system/sonner";
import { ui } from "@/lib/ds-ui";
import { MemberListResponseSchema } from "@/lib/members/schema";
import type { Member, OrganizationInvite } from "@/lib/members/schema";
import { Modal } from "@/components/design-system/modal";
import {
  PageSkeleton,
  PanelRowsSkeleton,
  StatsCardsSkeleton,
} from "@/components/design-system/page-skeletons";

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
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const [orgResponse, auditResponse, membersResponse] = await Promise.all([
        fetch("/api/orgs/active"),
        fetch("/api/audit/events"),
        fetch("/api/members"),
      ]);
      const orgPayload: unknown = await orgResponse.json();
      if (!orgResponse.ok) {
        toast.error("Could not load active organization settings");
        return;
      }
      const parsedOrg = ActiveOrgResponseSchema.safeParse(orgPayload);
      if (!parsedOrg.success) {
        toast.error("Organization settings response failed schema validation");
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
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error loading settings");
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
        toast.error(message);
        return;
      }
      const parsed = ActiveOrgResponseSchema.safeParse(payload);
      if (!parsed.success) {
        toast.error("Organization update response failed schema validation");
        return;
      }
      setOrg(OrganizationSchema.parse(parsed.data.org));
      toast.success(
        `Organization settings saved · default AI policy cap $${parsed.data.org.defaultPolicyCapUsd}`,
      );
      setEditModalOpen(false);
      window.dispatchEvent(new Event("confide:org-switch"));
      router.refresh();
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error saving settings");
    } finally {
      setSaving(false);
    }
  }

  async function handleMemberRoleChange(userId: string, role: string) {
    setMemberBusy(userId);
    try {
      const response = await fetch(`/api/members/${encodeURIComponent(userId)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        toast.error(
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
      toast.success(`Updated member role to ${role}`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error updating member role");
    } finally {
      setMemberBusy(null);
    }
  }

  async function handleInviteMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMemberBusy("invite");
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
        toast.error(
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
      toast.success(`Invited ${inviteEmail.trim()} as ${inviteRole}`);
      setInviteEmail("");
      setInviteName("");
      setInviteModalOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error inviting member");
    } finally {
      setMemberBusy(null);
    }
  }

  if (loading && !org) {
    return (
      <PageSkeleton label="Loading organization settings">
        <StatsCardsSkeleton />
        <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <PanelRowsSkeleton rows={4} />
          <PanelRowsSkeleton rows={3} />
        </div>
      </PageSkeleton>
    );
  }

  return (
    <main
      data-ready={!loading && org ? "true" : "false"}
      className="mx-auto max-w-[1320px] px-4 pb-16 pt-7 sm:px-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 text-[10.5px] text-ds-blue">
            Organization policy &amp; governance · {org?.name ?? "Workspace"}
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[560] leading-[1.02] tracking-[-0.05em]">
            Organization &amp; Compliance Settings
          </h1>
          <p className="m-0 max-w-[700px] text-[13.5px] text-ds-muted">
            Update legal entity metadata and the default AI policy cap USD (automatically applied to
            new payroll audits), inspect separation-of-duties governance roles, and review the full
            organization Compliance Audit Log.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={ui.btnAccent}
            onClick={() => {
              if (org) {
                setName(org.name);
                setLegalName(org.legalName);
                setTaxId(org.taxId);
                setAddress(org.address);
                setPolicyCapUsd(String(org.defaultPolicyCapUsd));
                setTaxEstimatorEnabled(org.taxEstimatorEnabled);
                setReminderDelayDays(String(org.reminderDelayDays));
                setReminderMaxCount(String(org.reminderMaxCount));
              }
              setEditModalOpen(true);
            }}
          >
            <Building2 size={14} /> Edit organization
          </button>
          <Link
            href="/dashboard"
            className={ui.btnSecondary}
          >
            Executive Dashboard
          </Link>
        </div>
      </div>

      <section className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Organization statistics">
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ds-muted">Default AI policy cap</span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-blue-soft text-ds-blue">
              <ShieldCheck size={16} />
            </span>
          </div>
          <div className="mt-3 text-[26px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">
            ${Number(policyCapUsd || 0).toLocaleString("en-US")}
          </div>
          <div className="mt-1.5 text-[11.5px] text-ds-faint">Applied to new payroll audits</div>
        </div>
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ds-muted">Team members</span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-green-soft text-ds-green">
              <Users size={16} />
            </span>
          </div>
          <div className="mt-3 text-[28px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">{members.length}</div>
          <div className="mt-1.5 text-[11.5px] text-ds-faint">
            {members.filter((member) => member.role === "finance_admin" || member.role === "finance_admin_approver").length} finance admin(s)
          </div>
        </div>
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ds-muted">Pending invitations</span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-amber-soft text-ds-amber">
              <UserCheck size={16} />
            </span>
          </div>
          <div className="mt-3 text-[28px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">{invites.length}</div>
          <div className="mt-1.5 text-[11.5px] text-ds-faint">Awaiting acceptance</div>
        </div>
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ds-muted">Audit events</span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-violet-soft text-ds-violet">
              <ClipboardList size={16} />
            </span>
          </div>
          <div className="mt-3 text-[28px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">{auditEvents.length}</div>
          <div className="mt-1.5 text-[11.5px] text-ds-faint">Compliance trail records</div>
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <section className="rounded-[16px] border border-ds-line bg-ds-surface p-4 sm:p-5" aria-labelledby="org-profile-heading">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-[10px] border border-ds-line bg-ds-surface-soft text-ds-blue">
              <Building2 size={17} aria-hidden="true" />
            </span>
            <div>
              <p className="m-0 text-[9.5px] text-ds-faint">
                Legal entity profile
              </p>
              <h2 id="org-profile-heading" className="mb-1 mt-1 text-[18px] font-semibold tracking-[-0.03em]">
                Organization Profile &amp; AI Policy Cap
              </h2>
              <p className="m-0 text-[12px] text-ds-muted">
                Organization ID <span className="text-[10.5px]">{org?.id ?? "-"}</span>
              </p>
            </div>
          </div>

                    <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {[
              ["Legal entity", org?.legalName || "Not set"],
              ["Tax ID", org?.taxId || "Not set"],
              ["Registered address", org?.address || "Not set"],
              ["Claim reminders", `${org?.reminderDelayDays ?? 7} days · max ${org?.reminderMaxCount ?? 3}`],
            ].map(([fieldLabel, fieldValue]) => (
              <div key={fieldLabel} className="rounded-[10px] border border-ds-line bg-ds-surface-soft px-3.5 py-2.5">
                <div className="text-[11px] font-medium text-ds-muted">{fieldLabel}</div>
                <div className="mt-0.5 break-words text-[12.5px] text-ds-ink">{fieldValue}</div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-ds-line bg-ds-surface-soft px-3.5 py-2.5">
            <div>
              <div className="text-[11.5px] font-medium text-ds-ink">Indonesian PPh 21 estimator</div>
              <div className="mt-0.5 text-[11px] text-ds-muted">Advisory only. Never filed, remitted or sent on-chain.</div>
            </div>
            <span className={taxEstimatorEnabled ? ui.badgeOk : ui.badge}>
              {taxEstimatorEnabled ? "Enabled" : "Disabled"}
            </span>
          </div>

          <div className="mt-5 border-t border-ds-line pt-4" aria-labelledby="governance-roles-heading">
            <div className="flex items-center gap-2">
              <Users size={15} className="text-ds-blue" aria-hidden="true" />
              <h2 id="governance-roles-heading" className="m-0 text-[15px] font-semibold tracking-[-0.02em]">
                Separation-of-Duties Governance Roles
              </h2>
            </div>
            <p className="m-0 mt-1 text-[11.5px] text-ds-muted">
              No single role can both create payroll batches and approve Fystack MPC treasury funding
              without explicit policy separation.
            </p>
            <div className="mt-3 grid gap-2.5">
              {TEAM_ROLES.map((role) => {
                const Icon = role.icon;
                return (
                  <div
                    key={role.role}
                    className="flex items-start gap-3 rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5"
                    data-testid={`role-${role.role.toLowerCase().replace(/\s+/g, "-")}`}
                  >
                    <Icon size={15} className="mt-0.5 shrink-0 text-ds-blue" aria-hidden="true" />
                    <div>
                      <div className="text-[12.5px] font-semibold text-ds-ink">{role.role}</div>
                      <div className="mt-0.5 text-[11.5px] leading-relaxed text-ds-muted">
                        {role.description}
                      </div>
                    </div>
                    <CheckCircle2 size={14} className="ml-auto mt-0.5 shrink-0 text-ds-green" aria-hidden="true" />
                  </div>
                );
              })}
            </div>

            <div className="mt-5 border-t border-ds-line pt-4" aria-labelledby="team-members-heading">
              <div className="flex items-center gap-2">
                <Users size={15} className="text-ds-blue" aria-hidden="true" />
                <h2 id="team-members-heading" className="m-0 text-[15px] font-semibold tracking-[-0.02em]">
                  Team Members &amp; Role Assignment
                </h2>
              </div>
              <p className="m-0 mt-1 text-[11.5px] text-ds-muted">
                Assign enforced roles to real members. Only admins can change roles or invite members.
              </p>
              <ul className="m-0 mt-3 grid list-none gap-2 p-0" aria-label="Organization members">
                {members.map((member) => (
                  <li
                    key={member.userId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5"
                    data-testid={`member-${member.email}`}
                  >
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-medium text-ds-ink">{member.name}</div>
                      <div className="text-[10.5px] text-ds-faint">{member.email}</div>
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
                            <div className="mt-3">
                <button
                  type="button"
                  className={ui.btnSecondary}
                  onClick={() => {
                    setInviteModalOpen(true);
                  }}
                >
                  <Plus size={14} /> Invite member
                </button>
              </div>
              {invites.length > 0 ? (
                <div className="mt-3">
                  <div className="text-[9.5px] text-ds-faint">
                    Pending invitations
                  </div>
                  <ul className="m-0 mt-1.5 grid list-none gap-1.5 p-0">
                    {invites.map((invite) => (
                      <li key={invite.id} className="rounded-[10px] border border-ds-line bg-ds-surface-soft px-2.5 py-2 text-[10.5px] text-ds-muted">
                        {invite.email} · {invite.role} · {invite.status}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </div>
        </section>

        <section className="rounded-[16px] border border-ds-line bg-ds-surface p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="m-0 text-[9.5px] text-ds-faint">
                Accountability trail
              </p>
              <h2 className="mb-0 mt-1 text-[18px] font-semibold tracking-[-0.03em]">
                Full Compliance Audit Log
              </h2>
            </div>
            <span className="text-[10px] text-ds-faint">{auditEvents.length} events</span>
          </div>
          {auditEvents.length === 0 ? (
            <p className="m-0 mt-4 text-[12.5px] text-ds-muted">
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
                  className="rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[9.5px] text-ds-blue">
                      {event.type}
                    </span>
                    <span className="text-[9.5px] text-ds-faint">
                      {formatTimestamp(event.createdAt)}
                    </span>
                  </div>
                  <div className="mt-1 text-[12px] text-ds-ink">{event.summary}</div>
                  <div className="mt-0.5 text-[10.5px] text-ds-faint">{event.actorEmail}</div>
                </li>
              ))}
            </ul>
          )}
          <p className="m-0 mt-4 text-[11px] text-ds-faint">
            Sign Out is available in the workspace sidebar to securely end this session.
          </p>
        </section>
      </div>

      <Modal
        open={editModalOpen}
        onClose={() => {
          setEditModalOpen(false);
        }}
        title="Edit Organization Profile"
        description="Update legal entity metadata, AI policy cap, claim reminders and the optional PPh 21 estimator."
        size="lg"
        footer={
          <>
            <button
              type="button"
              className={ui.btnSecondary}
              onClick={() => setEditModalOpen(false)}
              disabled={saving}
            >
              Cancel
            </button>
            <button type="submit" form="org-settings-form" disabled={saving} className={ui.btnAccent}>
              <Save size={14} /> {saving ? "Saving settings…" : "Save Organization Settings"}
            </button>
          </>
        }
      >
        <form id="org-settings-form" className="grid gap-3.5 sm:grid-cols-2" onSubmit={(event) => void handleSave(event)}>
            <label className="grid gap-1 text-[11.5px] text-ds-muted">
              Organization Name
              <input
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12.5px] text-ds-ink"
              />
            </label>
            <label className="grid gap-1 text-[11.5px] text-ds-muted">
              Legal Entity Name
              <input
                value={legalName}
                onChange={(event) => setLegalName(event.target.value)}
                className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12.5px] text-ds-ink"
              />
            </label>
            <label className="grid gap-1 text-[11.5px] text-ds-muted">
              Tax ID
              <input
                value={taxId}
                onChange={(event) => setTaxId(event.target.value)}
                className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12px] text-ds-ink"
              />
            </label>
            <label className="grid gap-1 text-[11.5px] text-ds-muted">
              Default AI Policy Cap (USD)
              <input
                type="number"
                min="1"
                step="1"
                required
                value={policyCapUsd}
                onChange={(event) => setPolicyCapUsd(event.target.value)}
                className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12px] text-ds-ink"
              />
            </label>
            <label className="grid gap-1 text-[11.5px] text-ds-muted sm:col-span-2">
              Registered Address
              <input
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12.5px] text-ds-ink"
              />
            </label>
            <label className="flex items-start gap-2 rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5 text-[12px] text-ds-muted sm:col-span-2">
              <input
                type="checkbox"
                data-testid="tax-estimator-toggle"
                checked={taxEstimatorEnabled}
                onChange={(event) => setTaxEstimatorEnabled(event.target.checked)}
                className="mt-0.5"
              />
              <span>
                <span className="block font-medium text-ds-ink">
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
              <label className="grid gap-1 text-[11.5px] text-ds-muted">
                Claim reminder delay (days)
                <input
                  aria-label="Reminder delay days"
                  type="number"
                  min="0"
                  max="90"
                  required
                  value={reminderDelayDays}
                  onChange={(event) => setReminderDelayDays(event.target.value)}
                  className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12px] text-ds-ink"
                />
              </label>
              <label className="grid gap-1 text-[11.5px] text-ds-muted">
                Maximum reminders per claim
                <input
                  aria-label="Reminder maximum count"
                  type="number"
                  min="1"
                  max="10"
                  required
                  value={reminderMaxCount}
                  onChange={(event) => setReminderMaxCount(event.target.value)}
                  className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-2 text-[12px] text-ds-ink"
                />
              </label>
            </div>
          </form>
      </Modal>

      <Modal
        open={inviteModalOpen}
        onClose={() => {
          setInviteModalOpen(false);
        }}
        title="Invite Team Member"
        description="Assign an enforced workspace role. Only admins can invite members or change roles."
        size="md"
        footer={
          <>
            <button
              type="button"
              className={ui.btnSecondary}
              onClick={() => setInviteModalOpen(false)}
              disabled={memberBusy === "invite"}
            >
              Cancel
            </button>
            <button type="submit" form="invite-member-form" disabled={memberBusy === "invite"} className={ui.btnAccent}>
              <Plus size={14} /> {memberBusy === "invite" ? "Inviting…" : "Send invite"}
            </button>
          </>
        }
      >
        <form id="invite-member-form" className="grid gap-4" onSubmit={(event) => void handleInviteMember(event)}>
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
          </form>
      </Modal>
    </main>
  );
}
