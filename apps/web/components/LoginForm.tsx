"use client";

import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Fingerprint,
  Landmark,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AuthErrorResponseSchema, SessionResponseSchema } from "@/lib/auth/schema";

type Mode = "login" | "register";

function safeNextPath(raw: string | undefined): string {
  if (!raw) return "/dashboard";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("://")) return "/dashboard";
  if (raw.startsWith("/login")) return "/dashboard";
  return raw;
}

function extractError(payload: unknown, fallback: string): string {
  const parsed = AuthErrorResponseSchema.safeParse(payload);
  if (parsed.success) return parsed.data.error.message;
  return fallback;
}

export default function LoginForm({ initialNext }: { initialNext?: string }) {
  const nextPath = useMemo(() => safeNextPath(initialNext), [initialNext]);
  const [mode, setMode] = useState<Mode>("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [organizationName, setOrganizationName] = useState("");

  async function finishAuth(response: Response, fallbackError: string) {
    const payload: unknown = await response.json();
    if (!response.ok) {
      setError(extractError(payload, fallbackError));
      return;
    }
    const parsed = SessionResponseSchema.safeParse(payload);
    if (!parsed.success || !parsed.data.authenticated) {
      setError("Session response failed validation");
      return;
    }
    window.location.assign(nextPath);
  }

  async function handleDemo(role?: "maker" | "checker" | "auditor") {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/demo", {
        method: "POST",
        ...(role
          ? {
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ role }),
            }
          : {}),
      });
      await finishAuth(response, `Demo login failed with HTTP ${response.status}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error during demo login");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      await finishAuth(response, `Sign in failed with HTTP ${response.status}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error signing in");
    } finally {
      setBusy(false);
    }
  }

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          organizationName,
        }),
      });
      await finishAuth(response, `Registration failed with HTTP ${response.status}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error registering");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-shell min-h-screen bg-[#07080a] text-ink">
      <div className="mx-auto grid min-h-screen max-w-[1240px] items-stretch px-4 sm:px-7 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <section className="flex flex-col justify-between py-10 lg:pr-14 lg:py-14">
          <div>
            <Link href="/" className="inline-flex items-center gap-2.5" aria-label="Confide home">
              <span
                aria-hidden="true"
                className="grid h-9 w-9 place-items-center rounded-[11px] bg-acid text-[15px] font-extrabold tracking-[-0.04em] text-black"
              >
                C
              </span>
              <span className="text-[19px] font-semibold tracking-[-0.04em]">confide</span>
              <span className="border-l border-white/10 pl-2.5 font-mono text-[10px] uppercase tracking-[0.09em] text-dim">
                confidential finance
              </span>
            </Link>
            <p className="mt-14 font-mono text-[10.5px] uppercase tracking-[0.12em] text-acid">
              Institutional B2B payroll · Stellar Testnet
            </p>
            <h1 className="mb-4 mt-3 max-w-[560px] text-[clamp(36px,5vw,58px)] font-[620] leading-[1.02] tracking-[-0.055em]">
              Confidential payroll,
              <br />
              <span className="text-muted">verifiable compliance.</span>
            </h1>
            <p className="m-0 max-w-[500px] text-[15px] leading-relaxed text-muted">
              Manage multi-organization payroll, invoice vendors with AI, dispatch private claim links,
              and settle USDC through Fystack MPC Treasury and Trustless Work escrow — salaries never
              touch the public ledger.
            </p>
            <div className="mt-10 grid max-w-[520px] gap-3 sm:grid-cols-2">
              {[
                { icon: Landmark, title: "Fystack MPC Treasury", copy: "One aggregate lump-sum batch funding transfer." },
                { icon: ShieldCheck, title: "ZK on Soroban", copy: "Groth16 BN254 proof with nullifier anti-replay." },
                { icon: Fingerprint, title: "Passkey Smart Wallets", copy: "Seedless contractor onboarding, zero gas fees." },
                { icon: LockKeyhole, title: "Zero-Leak Vault", copy: "Salaries, identities and claim links stay off-chain." },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-[14px] border border-white/[0.08] bg-white/[0.025] p-3.5"
                  >
                    <Icon size={16} className="text-acid" aria-hidden="true" />
                    <div className="mt-2 text-[12.5px] font-semibold text-ink">{item.title}</div>
                    <div className="mt-1 text-[11.5px] leading-relaxed text-muted">{item.copy}</div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-3 text-[11px] text-dim">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 size={13} className="text-emerald-glow" /> Stellar Testnet only
            </span>
            <span>·</span>
            <span>Fystack Sandbox MPC</span>
            <span>·</span>
            <span>Zero PII on-chain</span>
          </div>
        </section>

        <section className="flex items-center py-8 lg:py-12">
          <div className="w-full rounded-[22px] border border-white/12 bg-[linear-gradient(180deg,rgba(255,255,255,0.035),transparent_38%),#0e1014] p-5 shadow-[0_30px_90px_rgba(0,0,0,0.45)] sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="m-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">
                  Finance Manager workspace
                </p>
                <h2 className="mb-1 mt-1.5 text-[24px] font-semibold tracking-[-0.04em]">
                  {mode === "login" ? "Sign in to Confide" : "Create your workspace"}
                </h2>
                <p className="m-0 text-[12.5px] text-muted">
                  {mode === "login"
                    ? "Use your credentials or jump straight into the seeded demo organization."
                    : "Register a new account and initial organization workspace."}
                </p>
              </div>
              <Sparkles size={18} className="text-acid" aria-hidden="true" />
            </div>

            <button
              type="button"
              onClick={() => void handleDemo()}
              disabled={busy}
              className="mt-5 flex w-full items-center justify-between gap-3 rounded-[12px] border border-acid/30 bg-acid/[0.09] px-4 py-3 text-left transition-colors hover:bg-acid/[0.15] disabled:opacity-50"
            >
              <span>
                <span className="flex items-center gap-2 text-[13px] font-semibold text-acid">
                  <Building2 size={15} /> Enter Demo Workspace
                </span>
                <span className="mt-1 block text-[11.5px] text-muted">
                  Acme Global Ltd. · 1-click hackathon judge access
                </span>
              </span>
              <ArrowRight size={16} className="shrink-0 text-acid" aria-hidden="true" />
            </button>

            <div className="mt-2.5 grid grid-cols-3 gap-1.5" aria-label="One-click role demo sign-ins">
              {(
                [
                  ["maker", "Demo Maker", "Finance Admin"],
                  ["checker", "Demo Checker", "MPC Approver"],
                  ["auditor", "Demo Auditor", "Read-only"],
                ] as const
              ).map(([role, label, sublabel]) => (
                <button
                  key={role}
                  type="button"
                  data-testid={`demo-login-${role}`}
                  onClick={() => void handleDemo(role)}
                  disabled={busy}
                  className="rounded-[10px] border border-white/12 bg-white/[0.03] px-2 py-2 text-left transition-colors hover:border-acid/30 hover:bg-acid/[0.07] disabled:opacity-50"
                >
                  <span className="block text-[11px] font-semibold text-ink">{label}</span>
                  <span className="mt-0.5 block font-mono text-[9px] uppercase tracking-[0.04em] text-dim">
                    {sublabel}
                  </span>
                </button>
              ))}
            </div>

            <div className="my-5 flex items-center gap-3 text-[10px] uppercase tracking-[0.08em] text-dim">
              <span className="h-px flex-1 bg-white/[0.08]" />
              or use email
              <span className="h-px flex-1 bg-white/[0.08]" />
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-[11px] border border-white/[0.08] bg-white/[0.02] p-1">
              <button
                type="button"
                aria-pressed={mode === "login"}
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`rounded-lg py-2 text-[12.5px] font-medium transition-colors ${
                  mode === "login" ? "bg-white/[0.09] text-ink" : "text-muted hover:text-ink"
                }`}
              >
                Login
              </button>
              <button
                type="button"
                aria-pressed={mode === "register"}
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={`rounded-lg py-2 text-[12.5px] font-medium transition-colors ${
                  mode === "register" ? "bg-white/[0.09] text-ink" : "text-muted hover:text-ink"
                }`}
              >
                Register
              </button>
            </div>

            {mode === "login" ? (
              <form className="mt-4 grid gap-3.5" onSubmit={(event) => void handleLogin(event)}>
                <label className="grid gap-1.5 text-[12px] text-muted">
                  Email
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@company.com"
                    className="h-10 rounded-[10px] border border-white/15 bg-elevated px-3 text-[13px] text-ink placeholder:text-dim focus:outline-none focus:ring-2 focus:ring-acid/35"
                  />
                </label>
                <label className="grid gap-1.5 text-[12px] text-muted">
                  Password
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="••••••••••••"
                    className="h-10 rounded-[10px] border border-white/15 bg-elevated px-3 text-[13px] text-ink placeholder:text-dim focus:outline-none focus:ring-2 focus:ring-acid/35"
                  />
                </label>
                {error ? (
                  <p role="alert" className="m-0 rounded-lg border border-red-glow/25 bg-red-glow/[0.08] px-3 py-2 text-[12px] text-red-200">
                    {error}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={busy}
                  className="mt-1 inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-acid text-[13px] font-semibold text-black transition-transform hover:-translate-y-px disabled:opacity-50"
                >
                  {busy ? "Signing in…" : "Sign In"} <ArrowRight size={14} />
                </button>
              </form>
            ) : (
              <form className="mt-4 grid gap-3.5" onSubmit={(event) => void handleRegister(event)}>
                <label className="grid gap-1.5 text-[12px] text-muted">
                  Full Name
                  <input
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="h-10 rounded-[10px] border border-white/15 bg-elevated px-3 text-[13px] text-ink focus:outline-none focus:ring-2 focus:ring-acid/35"
                  />
                </label>
                <label className="grid gap-1.5 text-[12px] text-muted">
                  Work Email
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="h-10 rounded-[10px] border border-white/15 bg-elevated px-3 text-[13px] text-ink focus:outline-none focus:ring-2 focus:ring-acid/35"
                  />
                </label>
                <label className="grid gap-1.5 text-[12px] text-muted">
                  Password (min 8 characters)
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="h-10 rounded-[10px] border border-white/15 bg-elevated px-3 text-[13px] text-ink focus:outline-none focus:ring-2 focus:ring-acid/35"
                  />
                </label>
                <label className="grid gap-1.5 text-[12px] text-muted">
                  Organization Name
                  <input
                    required
                    value={organizationName}
                    onChange={(event) => setOrganizationName(event.target.value)}
                    placeholder="e.g. Northwind Payroll Ltd."
                    className="h-10 rounded-[10px] border border-white/15 bg-elevated px-3 text-[13px] text-ink placeholder:text-dim focus:outline-none focus:ring-2 focus:ring-acid/35"
                  />
                </label>
                {error ? (
                  <p role="alert" className="m-0 rounded-lg border border-red-glow/25 bg-red-glow/[0.08] px-3 py-2 text-[12px] text-red-200">
                    {error}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={busy}
                  className="mt-1 inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-acid text-[13px] font-semibold text-black transition-transform hover:-translate-y-px disabled:opacity-50"
                >
                  {busy ? "Creating workspace…" : "Create Organization"}
                </button>
              </form>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
