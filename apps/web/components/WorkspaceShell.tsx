"use client";

import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  ChevronDown,
  CreditCard,
  FileText,
  LayoutDashboard,
  Landmark,
  LogOut,
  Mail,
  Plus,
  ReceiptText,
  Settings,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import { SessionResponseSchema } from "@/lib/auth/schema";
import type { SessionResponse } from "@/lib/auth/schema";
import { DEMO_ORG_NAME } from "@/lib/auth/constants";
import { cn } from "@/components/design-system/primitives";

const navItems = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/batches", label: "Batches & Escrows", icon: FileText },
  { href: "/dashboard/invoices", label: "Invoice Studio", icon: ReceiptText },
  { href: "/dashboard/emails", label: "Email Inbox Preview", icon: Mail },
  { href: "/dashboard/privacy", label: "Privacy & ZK Explorer", icon: ShieldCheck },
  { href: "/dashboard/treasury", label: "MPC Treasury", icon: Landmark },
  { href: "/dashboard/settings", label: "Org & Compliance", icon: Settings },
  { href: "/employer", label: "Payroll Run", icon: CreditCard },
];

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
  const [mounted, setMounted] = useState(false);
  const [session, setSession] = useState<SessionResponse | null>(initialSession);
  const [showCreateOrg, setShowCreateOrg] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
  const activeOrg = session?.activeOrg ?? null;
  const orgName = activeOrg?.name ?? `${DEMO_ORG_NAME} (Demo Preview)`;
  const organizations = session?.organizations ?? [];

  async function handleSwitchOrg(orgId: string) {
    if (!authenticated || !orgId || orgId === activeOrg?.id) return;
    setSwitching(true);
    setError(null);
    try {
      const response = await fetch("/api/orgs/switch", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orgId }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(extractError(payload, "Could not switch organization"));
        return;
      }
      const parsed = SessionResponseSchema.safeParse(payload);
      if (parsed.success) {
        setSession(parsed.data);
      }
      window.dispatchEvent(new Event("confide:org-switch"));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error switching organization");
    } finally {
      setSwitching(false);
    }
  }

  async function handleCreateOrg(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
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
        setError(extractError(payload, "Could not create organization"));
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
      setError(err instanceof Error ? err.message : "Network error creating organization");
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

  return (
    <div
      className="app-shell flex min-h-screen bg-canvas text-[14px] text-ink"
      data-workspace-ready={mounted ? "true" : "false"}
    >
      <aside className="sticky top-0 hidden h-screen w-[258px] shrink-0 flex-col border-r border-white/[0.08] bg-[#0b0c0f]/95 px-3.5 py-4 lg:flex">
        <Link href="/" className="flex items-center gap-2.5 px-2" aria-label="Confide home">
          <span
            aria-hidden="true"
            className="grid h-8 w-8 place-items-center rounded-[10px] bg-acid text-sm font-extrabold tracking-[-0.04em] text-black"
          >
            C
          </span>
          <span>
            <span className="block text-[15px] font-semibold leading-tight tracking-[-0.03em]">confide</span>
            <span className="block font-mono text-[9px] uppercase tracking-[0.1em] text-dim">
              confidential finance
            </span>
          </span>
        </Link>

        <div className="mt-5 rounded-[13px] border border-white/[0.08] bg-white/[0.025] p-3">
          <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.09em] text-dim">
            <Building2 size={12} /> Organization
          </div>
          <div className="mt-1.5 truncate text-[13px] font-medium text-ink" data-testid="active-org-name">
            {orgName}
          </div>
          {authenticated ? (
            <div className="relative mt-2">
              <select
                aria-label="Organization switcher"
                className="w-full appearance-none rounded-lg border border-white/15 bg-elevated px-2.5 py-1.5 pr-7 text-[12px] text-ink focus:outline-none focus:ring-2 focus:ring-acid/40"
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
              <ChevronDown
                size={13}
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-dim"
              />
              <button
                type="button"
                disabled={!mounted}
                onClick={() => setShowCreateOrg(true)}
                className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-2 py-1.5 text-[11.5px] font-medium text-muted transition-colors hover:bg-white/[0.08] hover:text-ink disabled:opacity-50"
              >
                <Plus size={12} /> New organization
              </button>
            </div>
          ) : (
            <div className="mt-2">
              <span className="inline-flex rounded-full border border-amber-glow/25 bg-amber-glow/[0.08] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.05em] text-amber-100">
                Demo preview
              </span>
              <Link
                href="/login?next=/employer"
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-2 py-1.5 text-[11.5px] font-medium text-muted transition-colors hover:bg-white/[0.08] hover:text-ink"
              >
                Sign in to workspace
              </Link>
            </div>
          )}
        </div>

        <nav className="mt-4 flex flex-1 flex-col gap-0.5" aria-label="Workspace navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[12.5px] transition-colors",
                  active
                    ? "bg-white/[0.08] font-medium text-ink"
                    : "text-muted hover:bg-white/[0.04] hover:text-ink",
                )}
              >
                <Icon size={15} className={active ? "text-acid" : "text-dim"} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-4 rounded-[13px] border border-white/[0.08] bg-white/[0.02] p-3">
          <div className="flex flex-wrap gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-glow/25 bg-emerald-glow/[0.08] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.05em] text-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-glow" aria-hidden="true" />
              Stellar Testnet
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-indigo-glow/25 bg-indigo-glow/[0.08] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.05em] text-indigo-200">
              <Wallet size={10} aria-hidden="true" /> Fystack Sandbox
            </span>
          </div>
          {authenticated && session?.user ? (
            <div className="mt-3 border-t border-white/[0.08] pt-3">
              <div className="truncate text-[12px] font-medium text-ink" data-testid="workspace-user-name">
                {session.user.name}
              </div>
              <div className="truncate text-[11px] text-dim" data-testid="workspace-user-email">
                {session.user.email}
              </div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={busy || !mounted}
                className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-glow/25 bg-red-glow/[0.08] px-2 py-1.5 text-[11.5px] font-medium text-red-200 transition-colors hover:bg-red-glow/[0.15] disabled:opacity-50"
              >
                <LogOut size={12} /> Sign Out
              </button>
            </div>
          ) : (
            <div className="mt-3 flex items-center gap-2 border-t border-white/[0.08] pt-3 text-[11px] text-dim">
              <Sparkles size={12} aria-hidden="true" /> Read-only AI · ZK verified
            </div>
          )}
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex h-14 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#07080a]/85 px-4 backdrop-blur-xl sm:px-7">
          <div className="flex min-w-0 items-center gap-2 text-[12.5px] text-muted">
            <span className="font-medium text-ink">{orgName}</span>
            <span aria-hidden="true">/</span>
            <span className="truncate font-mono text-[10.5px] uppercase tracking-[0.07em] text-dim">
              {authenticated ? "Authenticated workspace" : "Public demo preview"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {authenticated ? (
              <Link
                href="/dashboard/invoices"
                className="inline-flex items-center gap-1.5 rounded-lg bg-acid px-2.5 py-1.5 text-[12px] font-semibold text-black transition-transform hover:-translate-y-px"
              >
                <Plus size={13} /> New invoice
              </Link>
            ) : (
              <Link
                href="/login?next=/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg bg-acid px-2.5 py-1.5 text-[12px] font-semibold text-black"
              >
                Sign In
              </Link>
            )}
          </div>
        </header>
        {children}
      </div>

      {showCreateOrg ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-org-heading"
        >
          <div className="w-full max-w-[460px] rounded-[18px] border border-white/15 bg-panel p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="m-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-acid">
                  Multi-organization workspace
                </p>
                <h2 id="create-org-heading" className="mb-1 mt-1.5 text-[20px] font-semibold tracking-[-0.03em]">
                  Create Organization
                </h2>
                <p className="m-0 text-[12.5px] text-muted">
                  Batches, invoices, emails and audit records stay scoped to this legal entity.
                </p>
              </div>
              <button
                type="button"
                aria-label="Dismiss modal"
                onClick={() => setShowCreateOrg(false)}
                className="rounded-lg border border-white/10 p-1.5 text-muted hover:text-ink"
              >
                <X size={14} />
              </button>
            </div>
            <form className="mt-4 grid gap-3" onSubmit={(event) => void handleCreateOrg(event)}>
              <label className="grid gap-1 text-[12px] text-muted">
                Organization Name
                <input
                  required
                  className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-[13px] text-ink"
                  value={newOrgName}
                  onChange={(event) => setNewOrgName(event.target.value)}
                  placeholder="e.g. Northwind Global GmbH"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-[12px] text-muted">
                  Legal Entity Name
                  <input
                    className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-[13px] text-ink"
                    value={newOrgLegalName}
                    onChange={(event) => setNewOrgLegalName(event.target.value)}
                  />
                </label>
                <label className="grid gap-1 text-[12px] text-muted">
                  Tax ID
                  <input
                    className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-[13px] text-ink"
                    value={newOrgTaxId}
                    onChange={(event) => setNewOrgTaxId(event.target.value)}
                  />
                </label>
              </div>
              <label className="grid gap-1 text-[12px] text-muted">
                Registered Address
                <input
                  className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-[13px] text-ink"
                  value={newOrgAddress}
                  onChange={(event) => setNewOrgAddress(event.target.value)}
                />
              </label>
              <label className="grid gap-1 text-[12px] text-muted">
                Default AI Policy Cap (USD)
                <input
                  type="number"
                  min="1"
                  step="1"
                  className="rounded-lg border border-white/15 bg-elevated px-2.5 py-2 text-[13px] text-ink"
                  value={newOrgCap}
                  onChange={(event) => setNewOrgCap(event.target.value)}
                />
              </label>
              {error ? (
                <p role="alert" className="m-0 rounded-lg border border-red-glow/25 bg-red-glow/[0.08] px-3 py-2 text-[12px] text-red-200">
                  {error}
                </p>
              ) : null}
              <div className="mt-1 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateOrg(false)}
                  className="rounded-lg border border-white/15 px-3 py-2 text-[12.5px] font-medium text-muted hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || newOrgName.trim().length === 0}
                  className="rounded-lg bg-acid px-3 py-2 text-[12.5px] font-semibold text-black disabled:opacity-40"
                >
                  {busy ? "Creating…" : "Create Organization"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
