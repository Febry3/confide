"use client";

import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { SessionResponseSchema } from "@/lib/auth/schema";
import type { SessionResponse } from "@/lib/auth/schema";
import { DEMO_ORG_NAME } from "@/lib/auth/constants";
import { isDemoUser, roleLabel } from "@/lib/auth/roles";
import { Badge, Button, Input, buttonClassName, cn } from "@/components/design-system/primitives";
import { BrandMark, Icon, type IconName } from "@/components/design-system/icons";
import { Modal } from "@/components/design-system/modal";
import { toast } from "@/components/design-system/sonner";

type NavItem = { href: string; label: string; icon: IconName };

const overviewNavItem: NavItem = { href: "/dashboard", label: "Overview", icon: "grid" };

const navGroups: ReadonlyArray<{ id: string; label: string; items: ReadonlyArray<NavItem> }> = [
  {
    id: "nav-group-payroll",
    label: "Payroll",
    items: [
      { href: "/dashboard/payees", label: "Payee Directory", icon: "users" },
      { href: "/employer", label: "Payroll Run", icon: "card" },
      { href: "/dashboard/schedules", label: "Recurring Payroll", icon: "clock" },
      { href: "/dashboard/approvals", label: "Approval Queue", icon: "check-circle" },
      { href: "/dashboard/batches", label: "Batches & Escrows", icon: "layers" },
      { href: "/dashboard/analytics", label: "Payroll Analytics", icon: "activity" },
    ],
  },
  {
    id: "nav-group-invoicing",
    label: "Invoicing",
    items: [
      { href: "/dashboard/invoices", label: "Invoice Studio", icon: "receipt" },
      { href: "/dashboard/emails", label: "Email Inbox Preview", icon: "mail" },
    ],
  },
  {
    id: "nav-group-compliance",
    label: "Compliance & treasury",
    items: [
      { href: "/dashboard/privacy", label: "Privacy & ZK Explorer", icon: "shield" },
      { href: "/dashboard/treasury", label: "MPC Treasury", icon: "bank" },
      { href: "/dashboard/settings", label: "Org & Compliance", icon: "settings" },
    ],
  },
];

function SandboxModeBanner() {
  return (
    <div
      role="note"
      aria-label="Sandbox mode"
      data-testid="sandbox-mode-banner"
      className="ds sticky top-0 z-50 flex h-9 w-full items-center justify-center gap-2 border-b border-ds-amber/15 bg-ds-amber-soft px-4 text-[12px] text-ds-amber"
    >
      <Icon name="info" size={14} />
      <span className="font-semibold">Sandbox mode</span>
      <span className="hidden opacity-80 sm:inline">
        Stellar Testnet sandbox · no real funds move
      </span>
      <span className="opacity-80 sm:hidden">Stellar Testnet sandbox</span>
    </div>
  );
}

function DemoModeBanner() {
  return (
    <div
      role="note"
      aria-label="Demo mode"
      data-testid="demo-mode-banner"
      className="ds sticky top-0 z-50 flex h-9 w-full items-center justify-center gap-2 border-b border-ds-blue/15 bg-ds-blue-soft px-4 text-[12px] text-ds-blue"
    >
      <Icon name="sparkles" size={14} />
      <span className="font-semibold">Demo mode</span>
      <span className="hidden opacity-80 sm:inline">
        Sample workspace with demo data · no login required
      </span>
      <span className="opacity-80 sm:hidden">Sample data only</span>
    </div>
  );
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

export default function WorkspaceShell({
  initialSession,
  children,
}: {
  initialSession: SessionResponse | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const light = pathname === "/dashboard" || pathname.startsWith("/dashboard/") || pathname === "/employer" || pathname.startsWith("/employer/");
  const [mounted, setMounted] = useState(false);
  const [session, setSession] = useState<SessionResponse | null>(initialSession);
  const [showCreateOrg, setShowCreateOrg] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [newOrgName, setNewOrgName] = useState("");
  const [newOrgLegalName, setNewOrgLegalName] = useState("");
  const [newOrgTaxId, setNewOrgTaxId] = useState("");
  const [newOrgAddress, setNewOrgAddress] = useState("");
  const [newOrgCap, setNewOrgCap] = useState("10000");

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (initialSession) {
      setSession(initialSession);
    }
  }, [initialSession]);

  useEffect(() => {
    let cancelled = false;
    async function refreshSession() {
      try {
        const response = await fetch("/api/auth/session");
        if (!response.ok) return;
        const parsed = SessionResponseSchema.safeParse(await response.json());
        if (!cancelled && parsed.success && parsed.data.authenticated) {
          setSession(parsed.data);
        }
      } catch {
        // Keep the server-rendered session state.
      }
    }
    if (!initialSession?.authenticated) {
      void refreshSession();
    }
    return () => {
      cancelled = true;
    };
  }, [initialSession?.authenticated]);

  const authenticated = Boolean(session?.authenticated && session.user);
  const demoMode = !authenticated || isDemoUser(session?.user);
  const activeRole = session?.activeOrgRole;
  const activeOrg = session?.activeOrg ?? null;
  const orgName = activeOrg?.name ?? `${DEMO_ORG_NAME} (Demo Preview)`;
  const organizations = session?.organizations ?? [];

  async function handleSwitchOrg(orgId: string) {
    if (!authenticated || !orgId || orgId === activeOrg?.id) return;
    setSwitching(true);
    try {
      const response = await fetch("/api/orgs/switch", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orgId }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        toast.error(extractError(payload, "Could not switch organization"));
        return;
      }
      const parsed = SessionResponseSchema.safeParse(payload);
      if (parsed.success) {
        setSession(parsed.data);
      }
      window.dispatchEvent(new Event("confide:org-switch"));
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error switching organization");
    } finally {
      setSwitching(false);
    }
  }

  async function handleCreateOrg(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/orgs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: newOrgName.trim(),
          legalName: newOrgLegalName.trim() || undefined,
          taxId: newOrgTaxId.trim() || undefined,
          address: newOrgAddress.trim() || undefined,
          defaultPolicyCapUsd: Number(newOrgCap) || undefined,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        toast.error(extractError(payload, "Could not create organization"));
        return;
      }
      const parsed = SessionResponseSchema.safeParse(payload);
      if (parsed.success) {
        setSession(parsed.data);
      }
      setShowCreateOrg(false);
      window.dispatchEvent(new Event("confide:org-switch"));
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error creating organization");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore network errors; still return to login.
    } finally {
      setBusy(false);
      window.location.assign("/login");
    }
  }

  function openCreateOrg() {
    setShowCreateOrg(true);
  }

  return (
    <div
      className={cn(
        "min-h-screen text-[14px]",
        light
          ? "ds bg-ds-canvas font-ds-sans leading-[1.55] text-ds-ink"
          : "app-shell bg-canvas text-ink",
      )}
      data-workspace-ready={mounted ? "true" : "false"}
    >
      {demoMode ? <DemoModeBanner /> : <SandboxModeBanner />}
      <div className="flex min-h-[calc(100vh-2.25rem)]">
      <aside
        className={cn(
          "sticky top-9 hidden h-[calc(100vh-2.25rem)] w-[258px] shrink-0 flex-col px-3.5 py-3 lg:flex",
          light
            ? "border-r border-ds-line bg-ds-surface"
            : "border-r border-white/[0.08] bg-[#0b0c0f]/95",
        )}
      >
        <Link href="/" className="flex items-center gap-2.5 px-2" aria-label="Confide home">
          {light ? (
            <BrandMark size={32} />
          ) : (
            <span
              aria-hidden="true"
              className="grid h-8 w-8 place-items-center rounded-[10px] bg-acid text-sm font-extrabold tracking-[-0.04em] text-black"
            >
              C
            </span>
          )}
          <span>
            <span
              className={cn(
                "block text-[15px] font-[560] leading-tight tracking-[-0.025em]",
                light ? "text-ds-ink" : "font-semibold tracking-[-0.03em]",
              )}
            >
              confide
            </span>
            <span
              className={cn(
                "block text-[11px]",
                light ? "text-ds-faint" : "font-mono text-[9px] uppercase tracking-[0.1em] text-dim",
              )}
            >
              Confidential finance
            </span>
          </span>
        </Link>

        <div
          className={cn(
            "mt-4 rounded-[12px] p-2.5",
            light
              ? "border border-ds-line bg-ds-surface-soft"
              : "rounded-[13px] border border-white/[0.08] bg-white/[0.025]",
          )}
        >
          <div
            className={cn(
              "flex items-center gap-2 text-[11.5px]",
              light ? "font-medium text-ds-muted" : "font-mono text-[9px] uppercase tracking-[0.09em] text-dim",
            )}
          >
            <Icon name="building" size={13} /> Organization
          </div>
          <div
            className={cn(
              "mt-1 truncate text-[13px] font-medium",
              light ? "text-ds-ink" : "text-ink",
            )}
            data-testid="active-org-name"
          >
            {orgName}
          </div>
          {authenticated ? (
            <div className="relative mt-1.5">
              <select
                aria-label="Organization switcher"
                className={cn(
                  "w-full appearance-none rounded-[10px] border px-2.5 pr-7 text-[12px] focus:outline-none",
                  light
                    ? "h-8 border-ds-line-strong/75 bg-ds-surface text-ds-ink shadow-[inset_0_1px_2px_rgba(15,28,46,0.035)] focus:border-ds-blue focus:ring-4 focus:ring-ds-blue/15"
                    : "border-white/15 bg-elevated py-1.5 text-ink focus:ring-2 focus:ring-acid/40",
                )}
                value={activeOrg?.id ?? ""}
                disabled={switching || !mounted}
                onChange={(event) => void handleSwitchOrg(event.target.value)}
              >
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
              <Icon
                name="chevron-down"
                size={13}
                className={cn(
                  "pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2",
                  light ? "text-ds-faint" : "text-dim",
                )}
              />
              {light ? (
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-1.5 w-full"
                  leadingIcon={<Icon name="plus" size={14} />}
                  disabled={!mounted}
                  onClick={openCreateOrg}
                >
                  New organization
                </Button>
              ) : (
                <button
                  type="button"
                  disabled={!mounted}
                  onClick={openCreateOrg}
                  className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-2 py-1.5 text-[11.5px] font-medium text-muted transition-colors hover:bg-white/[0.08] hover:text-ink disabled:opacity-50"
                >
                  <Icon name="plus" size={12} /> New organization
                </button>
              )}
            </div>
          ) : (
            <div className="mt-2">
              {light ? (
                <Badge tone="amber" dot>
                  Demo preview
                </Badge>
              ) : (
                <span className="inline-flex rounded-full border border-amber-glow/25 bg-amber-glow/[0.08] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.05em] text-amber-100">
                  Demo preview
                </span>
              )}
              <Link
                href="/login?next=/employer"
                className={cn(
                  "mt-2 flex w-full items-center justify-center gap-1.5 rounded-[10px] px-2 text-[11.5px] font-medium transition-colors",
                  light
                    ? "h-8 border border-ds-line-strong/80 bg-ds-surface text-ds-ink hover:bg-ds-surface-soft"
                    : "rounded-lg border border-white/12 bg-white/[0.04] py-1.5 text-muted hover:bg-white/[0.08] hover:text-ink",
                )}
              >
                Sign in to workspace
              </Link>
            </div>
          )}
        </div>

        <nav
          className={cn(
            "mt-3 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto",
            light && "ds-scrollbar-none",
          )}
          aria-label="Workspace navigation"
        >
          {(() => {
            const renderItem = (item: NavItem) => {
              const active =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-[10px] px-2.5 py-1.5 text-[12.5px] transition-colors",
                    light
                      ? active
                        ? "bg-ds-blue-soft font-medium text-ds-blue"
                        : "text-ds-muted hover:bg-ds-surface-muted/70 hover:text-ds-ink"
                      : active
                        ? "bg-white/[0.08] font-medium text-ink"
                        : "text-muted hover:bg-white/[0.04] hover:text-ink",
                  )}
                >
                  <Icon
                    name={item.icon}
                    size={15}
                    className={
                      light ? (active ? "text-ds-blue" : "text-ds-faint") : active ? "text-acid" : "text-dim"
                    }
                  />
                  <span>{item.label}</span>
                </Link>
              );
            };

            return (
              <>
                {renderItem(overviewNavItem)}
                {navGroups.map((group) => (
                  <div
                    key={group.id}
                    role="group"
                    aria-labelledby={group.id}
                    className="mt-2 flex flex-col gap-0.5"
                  >
                    <p
                      id={group.id}
                      className={cn(
                        "mb-0.5 px-2.5 text-[10.5px] font-medium",
                        light ? "text-ds-faint" : "font-mono text-[9px] uppercase tracking-[0.09em] text-dim",
                      )}
                    >
                      {group.label}
                    </p>
                    {group.items.map(renderItem)}
                  </div>
                ))}
              </>
            );
          })()}
        </nav>

        <div
          className={cn(
            "mt-3 p-2.5",
            light
              ? "rounded-[12px] border border-ds-line bg-ds-surface-soft"
              : "rounded-[13px] border border-white/[0.08] bg-white/[0.02]",
          )}
        >
          <div className="flex flex-wrap gap-1">
            {light ? (
              <>
                <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-ds-green/15 bg-ds-green-soft px-1.5 py-0.5 text-[10px] font-medium leading-none text-ds-green">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-ds-green" />
                  Stellar Testnet
                </span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-ds-blue/15 bg-ds-blue-soft px-1.5 py-0.5 text-[10px] font-medium leading-none text-ds-blue">
                  <Icon name="wallet" size={11} /> Fystack Sandbox
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-glow/25 bg-emerald-glow/[0.08] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.05em] text-emerald-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-glow" aria-hidden="true" />
                  Stellar Testnet
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-glow/25 bg-indigo-glow/[0.08] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.05em] text-indigo-200">
                  <Icon name="wallet" size={11} /> Fystack Sandbox
                </span>
              </>
            )}
          </div>
          {authenticated && session?.user ? (
            <div
              className={cn(
                "mt-2 pt-2",
                light ? "border-t border-ds-line/70" : "border-t border-white/[0.08]",
              )}
            >
              <div
                className={cn(
                  "truncate text-[12px] font-medium",
                  light ? "text-ds-ink" : "text-ink",
                )}
                data-testid="workspace-user-name"
              >
                {session.user.name}
              </div>
              <div
                className={cn("truncate text-[11px]", light ? "text-ds-muted" : "text-dim")}
                data-testid="workspace-user-email"
              >
                {session.user.email}
              </div>
              {activeRole ? (
                <span
                  data-testid="workspace-user-role"
                  title={roleLabel(activeRole)}
                  className={cn(
                    "mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-[8px] border px-2 py-1 text-[10.5px] font-medium leading-[1.25]",
                    light
                      ? "border-ds-blue/15 bg-ds-blue-soft text-ds-blue"
                      : "border-indigo-glow/25 bg-indigo-glow/[0.08] text-indigo-200",
                  )}
                >
                  <Icon name="shield" size={11} className="shrink-0" />
                  <span className="min-w-0 break-words text-left">{roleLabel(activeRole)}</span>
                </span>
              ) : null}
              {light ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-1.5 w-full"
                  leadingIcon={<Icon name="logout" size={14} />}
                  onClick={() => void handleSignOut()}
                  disabled={busy || !mounted}
                >
                  Sign Out
                </Button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={busy || !mounted}
                  className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-glow/25 bg-red-glow/[0.08] px-2 py-1.5 text-[11.5px] font-medium text-red-200 transition-colors hover:bg-red-glow/[0.15] disabled:opacity-50"
                >
                  <Icon name="logout" size={12} /> Sign Out
                </button>
              )}
            </div>
          ) : (
            <div
              className={cn(
                "mt-3 flex items-center gap-2 pt-3 text-[11.5px]",
                light
                  ? "border-t border-ds-line/70 text-ds-muted"
                  : "border-t border-white/[0.08] text-[11px] text-dim",
              )}
            >
              <Icon name="sparkles" size={13} /> Read-only AI · ZK verified
            </div>
          )}
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header
          className={cn(
            "sticky top-9 z-30 flex h-14 items-center justify-between gap-3 border-b px-4 backdrop-blur-xl sm:px-7",
            light ? "border-ds-line/80 bg-ds-canvas" : "border-white/[0.08] bg-[#07080a]/85",
          )}
        >
          <div
            className={cn(
              "flex min-w-0 items-center gap-2 text-[12.5px]",
              light ? "text-ds-muted" : "text-muted",
            )}
          >
            <span className={cn("truncate font-medium", light ? "text-ds-ink" : "text-ink")}>{orgName}</span>
            <span aria-hidden="true" className={light ? "text-ds-faint" : "text-dim"}>
              /
            </span>
            <span
              className={cn(
                "truncate",
                light ? "text-ds-muted" : "font-mono text-[10.5px] uppercase tracking-[0.07em] text-dim",
              )}
            >
              {light ? (pathname === "/dashboard" ? "Overview" : pathname.startsWith("/employer") ? "Payroll run" : "Workspace") : authenticated ? "Authenticated workspace" : "Public demo preview"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {authenticated ? (
              <Link
                href="/dashboard/invoices"
                className={
                  light
                    ? buttonClassName({ variant: "primary", size: "sm" })
                    : "inline-flex items-center gap-1.5 rounded-lg bg-acid px-2.5 py-1.5 text-[12px] font-semibold text-black transition-transform hover:-translate-y-px"
                }
              >
                <Icon name="plus" size={13} /> New invoice
              </Link>
            ) : (
              <Link
                href="/login?next=/dashboard"
                className={
                  light
                    ? buttonClassName({ variant: "primary", size: "sm" })
                    : "inline-flex items-center gap-1.5 rounded-lg bg-acid px-2.5 py-1.5 text-[12px] font-semibold text-black"
                }
              >
                Sign In
              </Link>
            )}
          </div>
        </header>
        {children}
      </div>
      </div>

      <Modal
        open={showCreateOrg}
        onClose={() => setShowCreateOrg(false)}
        title="Create Organization"
        description="Batches, invoices, emails and audit records stay scoped to this legal entity."
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowCreateOrg(false)} disabled={busy}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-org-form"
              variant="primary"
              loading={busy}
              disabled={busy || newOrgName.trim().length === 0}
            >
              {busy ? "Creating…" : "Create Organization"}
            </Button>
          </>
        }
      >
        <form id="create-org-form" className="grid gap-3.5" onSubmit={(event) => void handleCreateOrg(event)}>
          <div>
            <label htmlFor="create-org-name" className="mb-1.5 block text-[12.5px] font-medium text-ds-ink">
              Organization Name
            </label>
            <Input
              id="create-org-name"
              required
              value={newOrgName}
              onChange={(event) => setNewOrgName(event.target.value)}
              placeholder="e.g. Northwind Global GmbH"
              autoComplete="organization"
            />
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="create-org-legal" className="mb-1.5 block text-[12.5px] font-medium text-ds-ink">
                Legal Entity Name
              </label>
              <Input
                id="create-org-legal"
                value={newOrgLegalName}
                onChange={(event) => setNewOrgLegalName(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="create-org-tax" className="mb-1.5 block text-[12.5px] font-medium text-ds-ink">
                Tax ID
              </label>
              <Input
                id="create-org-tax"
                value={newOrgTaxId}
                onChange={(event) => setNewOrgTaxId(event.target.value)}
              />
            </div>
          </div>
          <div>
            <label htmlFor="create-org-address" className="mb-1.5 block text-[12.5px] font-medium text-ds-ink">
              Registered Address
            </label>
            <Input
              id="create-org-address"
              value={newOrgAddress}
              onChange={(event) => setNewOrgAddress(event.target.value)}
            />
          </div>
          <div>
            <label htmlFor="create-org-cap" className="mb-1.5 block text-[12.5px] font-medium text-ds-ink">
              Default AI Policy Cap (USD)
            </label>
            <Input
              id="create-org-cap"
              type="number"
              min="1"
              step="1"
              value={newOrgCap}
              onChange={(event) => setNewOrgCap(event.target.value)}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
