"use client";

import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { AuthErrorResponseSchema, SessionResponseSchema } from "@/lib/auth/schema";
import {
  Badge,
  Button,
  Input,
  SegmentedControl,
  Spinner,
  buttonClassName,
  cn,
} from "@/components/design-system/primitives";
import { BrandMark, Icon, type IconName } from "@/components/design-system/icons";

type Mode = "login" | "register";
type Step = 0 | 1 | 2;
type DemoRole = "maker" | "checker" | "auditor";
type FieldErrors = {
  name?: string;
  email?: string;
  password?: string;
  organizationName?: string;
  legalName?: string;
  policyCapUsd?: string;
};

const registerSteps: ReadonlyArray<{ label: string; hint: string }> = [
  { label: "Account", hint: "Who will manage payroll" },
  { label: "Organization", hint: "The legal entity you operate" },
  { label: "Review", hint: "Confirm and launch" },
];

const demoRoles: ReadonlyArray<{ role: DemoRole; label: string; sublabel: string; icon: IconName }> = [
  { role: "maker", label: "Demo Maker", sublabel: "Finance admin", icon: "wallet" },
  { role: "checker", label: "Demo Checker", sublabel: "MPC approver", icon: "shield" },
  { role: "auditor", label: "Demo Auditor", sublabel: "Read-only", icon: "file" },
];

const usdCapFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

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

function slugify(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "your-workspace";
}

function initialsFromName(value: string): string {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "FC";
  const first = parts[0]?.charAt(0) ?? "";
  const second = parts.length > 1 ? (parts[1]?.charAt(0) ?? "") : (parts[0]?.charAt(1) ?? "");
  return `${first}${second}`.toUpperCase();
}

function formatPolicyCap(value: string): string {
  const numeric = Number(value);
  return usdCapFormatter.format(Number.isFinite(numeric) && numeric > 0 ? numeric : 10000);
}

function validateAccountFields(name: string, email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!name.trim()) errors.name = "Enter your full name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = "Enter a valid work email.";
  if (password.length < 8) errors.password = "Use at least 8 characters.";
  return errors;
}

function validateOrganizationFields(
  organizationName: string,
  legalName: string,
  policyCap: string,
): FieldErrors {
  const errors: FieldErrors = {};
  if (!organizationName.trim()) errors.organizationName = "Enter your organization name.";
  if (legalName.trim().length > 200) errors.legalName = "Keep the legal name under 200 characters.";
  if (policyCap.trim() !== "") {
    const numeric = Number(policyCap);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      errors.policyCapUsd = "Enter a positive USD amount.";
    }
  }
  return errors;
}

function hasErrors(errors: FieldErrors): boolean {
  return Object.values(errors).some(Boolean);
}

function PasswordStrength({ password }: { password: string }) {
  const checks = {
    length: password.length >= 8,
    mixed: /[a-z]/.test(password) && /[A-Z]/.test(password),
    number: /\d/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };
  const score = [checks.length, checks.mixed, checks.number, checks.symbol].filter(Boolean).length;
  const label =
    password.length === 0
      ? "Add a password"
      : score <= 1
        ? "Weak"
        : score === 2
          ? "Fair"
          : score === 3
            ? "Good"
            : "Strong";
  const tone =
    password.length === 0
      ? "text-ds-faint"
      : score <= 1
        ? "text-ds-red"
        : score === 2
          ? "text-ds-amber"
          : score === 3
            ? "text-ds-blue"
            : "text-ds-green";
  const barTone =
    score <= 1 ? "bg-ds-red" : score === 2 ? "bg-ds-amber" : score === 3 ? "bg-ds-blue" : "bg-ds-green";

  const requirements = [
    { label: "8+ characters", met: checks.length },
    { label: "Upper and lowercase", met: checks.mixed },
    { label: "At least one number or symbol", met: checks.number || checks.symbol },
  ];

  return (
    <div className="rounded-[12px] border border-ds-line bg-ds-surface-soft/70 p-3.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11.5px] font-medium text-ds-muted">Password strength</span>
        <span aria-live="polite" className={cn("text-[11.5px] font-medium", tone)}>
          {label}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            className={cn(
              "h-1.5 rounded-full transition-colors duration-200",
              index < score ? barTone : "bg-ds-surface-muted",
            )}
          />
        ))}
      </div>
      <div className="mt-3 grid gap-1.5 sm:grid-cols-3">
        {requirements.map((requirement) => (
          <span
            key={requirement.label}
            className={cn(
              "flex items-center gap-1.5 text-[11px]",
              requirement.met ? "text-ds-ink-soft" : "text-ds-faint",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "h-1.5 w-1.5 shrink-0 rounded-full",
                requirement.met ? "bg-ds-green" : "bg-ds-line-strong",
              )}
            />
            {requirement.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function LoginForm({ initialNext }: { initialNext?: string }) {
  const nextPath = useMemo(() => safeNextPath(initialNext), [initialNext]);
  const [mode, setMode] = useState<Mode>("login");
  const [step, setStep] = useState<Step>(0);
  const [busy, setBusy] = useState(false);
  const [demoPending, setDemoPending] = useState<"team" | DemoRole | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [legalName, setLegalName] = useState("");
  const [policyCap, setPolicyCap] = useState("10000");

  const previewName = mode === "register" ? name.trim() : "Demo Finance Manager";
  const previewEmail = mode === "register" ? email.trim() : "demo@confide.test";
  const previewOrg = mode === "register" ? organizationName.trim() : "Acme Global Ltd.";
  const slug = slugify(mode === "register" ? organizationName : "acme-global");
  const previewCap = formatPolicyCap(mode === "register" ? policyCap : "10000");

  function switchMode(next: Mode) {
    setMode(next);
    setStep(0);
    setError(null);
    setFieldErrors({});
    setShowPassword(false);
  }

  function clearFieldError(key: keyof FieldErrors) {
    setFieldErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
  }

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

  async function handleDemo(role?: DemoRole) {
    const pendingKey = role ?? "team";
    setDemoPending(pendingKey);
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
      setDemoPending(null);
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

  function handleContinueFromAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const errors = validateAccountFields(name, email, password);
    setFieldErrors(errors);
    if (!hasErrors(errors)) {
      setStep(1);
    }
  }

  function handleContinueFromOrganization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const errors = validateOrganizationFields(organizationName, legalName, policyCap);
    setFieldErrors(errors);
    if (!hasErrors(errors)) {
      setStep(2);
    }
  }

  function goBack() {
    setError(null);
    setFieldErrors({});
    setStep((current) => (current === 2 ? 1 : 0));
  }

  function jumpToStep(target: Step) {
    if (target >= step) return;
    setError(null);
    setFieldErrors({});
    setStep(target);
  }

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const accountErrors = validateAccountFields(name, email, password);
    if (hasErrors(accountErrors)) {
      setFieldErrors(accountErrors);
      setStep(0);
      return;
    }
    const organizationErrors = validateOrganizationFields(organizationName, legalName, policyCap);
    if (hasErrors(organizationErrors)) {
      setFieldErrors(organizationErrors);
      setStep(1);
      return;
    }

    setBusy(true);
    setError(null);
    const capNumber = Number(policyCap);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          organizationName: organizationName.trim(),
          ...(legalName.trim() ? { legalName: legalName.trim() } : {}),
          ...(policyCap.trim() !== "" && Number.isFinite(capNumber) && capNumber > 0
            ? { defaultPolicyCapUsd: capNumber }
            : {}),
        }),
      });
      await finishAuth(response, `Registration failed with HTTP ${response.status}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error registering");
    } finally {
      setBusy(false);
    }
  }

  const labelClass = "mb-1.5 block text-[12.5px] font-medium text-ds-ink";

  return (
    <div className="ds relative min-h-screen overflow-x-clip bg-ds-canvas font-ds-sans text-ds-ink">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-44 h-[480px] w-[480px] rounded-full bg-[radial-gradient(circle,rgba(29,78,216,0.13),transparent_66%)]" />
        <div className="absolute -bottom-52 right-[-130px] h-[540px] w-[540px] rounded-full bg-[radial-gradient(circle,rgba(14,116,144,0.12),transparent_66%)]" />
        <div className="ds-dot-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_top,black,transparent_72%)]" />
      </div>

      <header className="relative z-10 mx-auto flex w-full max-w-[1280px] items-center justify-between gap-3 px-4 pt-5 sm:px-6 lg:px-8">
        <Link href="/" className="inline-flex items-center gap-2.5" aria-label="Confide home">
          <BrandMark size={32} />
          <span>
            <span className="block text-[15px] font-[560] leading-tight tracking-[-0.025em] text-ds-ink">
              confide
            </span>
            <span className="block text-[11px] text-ds-faint">Confidential finance</span>
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <Badge tone="green" dot className="hidden sm:inline-flex">
            Stellar Testnet
          </Badge>
          <Link href="/" className={buttonClassName({ variant: "secondary", size: "sm" })}>
            Back to home
          </Link>
        </div>
      </header>

      <div className="relative z-10 mx-auto grid w-full max-w-[1280px] items-start gap-8 px-4 pb-12 pt-6 sm:px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-14 lg:px-8 lg:pb-14 lg:pt-10">
        <section className="order-2 flex flex-col gap-6 lg:order-1">
          <div>
            <p className="m-0 text-xs font-medium text-ds-muted">
              Institutional B2B payroll · Stellar Testnet
            </p>
            <h1 className="mb-4 mt-3 max-w-[560px] text-[clamp(36px,4.8vw,56px)] font-[560] leading-[1.02] tracking-[-0.05em] text-ds-ink">
              Confidential payroll,
              <br />
              <span className="text-ds-muted">verifiable compliance.</span>
            </h1>
            <p className="m-0 max-w-[520px] text-[14.5px] leading-relaxed text-ds-muted">
              Manage multi-organization payroll, invoice vendors with AI, dispatch private claim links, and
              settle USDC through Fystack MPC Treasury and Trustless Work escrow. Salaries never touch the public
              ledger.
            </p>
          </div>

          <div className="max-w-[560px] rounded-[16px] border border-ds-line bg-ds-surface p-5 shadow-ds-card">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <BrandMark size={28} />
                <div>
                  <p className="m-0 text-[12.5px] font-[560] text-ds-ink">Workspace preview</p>
                  <p className="m-0 mt-0.5 text-[11px] text-ds-faint">Updates as you type</p>
                </div>
              </div>
              <Badge tone="green" dot>
                Live
              </Badge>
            </div>

            <div className="mt-5 flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ds-blue-soft text-[12px] font-semibold text-ds-blue">
                {initialsFromName(previewName)}
              </span>
              <div className="min-w-0">
                <p className="m-0 truncate text-[14px] font-[560] tracking-[-0.015em] text-ds-ink">
                  {previewOrg || "Your organization"}
                </p>
                <p className="m-0 mt-0.5 truncate text-[12px] text-ds-muted">
                  {previewName || "Your name"} · {previewEmail || "you@company.com"}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5 text-[11.5px] text-ds-muted">
              <Icon name="lock" size={13} className="shrink-0 text-ds-blue" />
              <span className="truncate">
                app.confide.xyz/<span className="font-medium text-ds-ink">{slug}</span>
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {(
                [
                  { icon: "layers", label: "Escrow", value: "Trustless Work" },
                  { icon: "shield", label: "Proof", value: "Groth16" },
                  { icon: "wallet", label: "Settlement", value: "USDC" },
                ] as const
              ).map((item) => (
                <div
                  key={item.label}
                  className="rounded-[10px] border border-ds-line bg-ds-surface-soft/60 p-2.5"
                >
                  <Icon name={item.icon} size={14} className="text-ds-blue" />
                  <p className="m-0 mt-2 text-[10.5px] text-ds-faint">{item.label}</p>
                  <p className="m-0 mt-0.5 text-[11.5px] font-medium text-ds-ink">{item.value}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-ds-line/70 pt-3.5">
              <span className="text-[11.5px] text-ds-muted">Default AI policy cap</span>
              <span className="text-[12px] font-medium tabular-nums text-ds-ink">{previewCap}</span>
            </div>
          </div>

          <div className="flex max-w-[560px] flex-wrap items-center gap-x-4 gap-y-2 text-[11.5px] text-ds-muted">
            <span className="inline-flex items-center gap-1.5">
              <Icon name="check-circle" size={13} className="text-ds-green" /> Stellar Testnet only
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="h-1 w-1 rounded-full bg-ds-line-strong" /> Fystack Sandbox MPC
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="h-1 w-1 rounded-full bg-ds-line-strong" /> Zero PII on-chain
            </span>
          </div>
        </section>

        <section className="order-1 w-full lg:order-2" aria-label="Account access">
          <div className="rounded-[20px] border border-ds-line bg-ds-surface p-5 shadow-ds-raised sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="m-0 text-xs font-medium text-ds-muted">Finance manager workspace</p>
                <h2 className="mb-1 mt-1.5 text-[26px] font-[560] leading-tight tracking-[-0.035em] text-ds-ink">
                  {mode === "login" ? "Welcome back" : "Create your workspace"}
                </h2>
                <p className="m-0 max-w-[340px] text-[13px] leading-relaxed text-ds-muted">
                  {mode === "login"
                    ? "Sign in with your credentials or jump straight into the seeded demo organization."
                    : "Three quick steps. Your workspace preview updates while you type."}
                </p>
              </div>
              {mode === "register" ? (
                <Badge tone="blue" className="shrink-0">
                  Step {step + 1} of 3
                </Badge>
              ) : (
                <Badge tone="green" dot className="shrink-0">
                  Secure session
                </Badge>
              )}
            </div>

            <div className="mt-5">
              <SegmentedControl
                label="Authentication mode"
                value={mode}
                onChange={switchMode}
                options={[
                  { value: "login", label: "Login" },
                  { value: "register", label: "Register" },
                ]}
                className="w-full"
              />
            </div>

            {mode === "login" ? (
              <div key="login" className="animate-ds-rise">
                <div className="mt-5 rounded-[14px] border border-ds-blue/15 bg-ds-blue-soft/60 p-3">
                  <button
                    type="button"
                    onClick={() => void handleDemo()}
                    disabled={busy}
                    className="flex w-full items-center justify-between gap-3 rounded-[10px] bg-ds-blue px-3.5 py-3 text-left text-white shadow-[0_8px_18px_-10px_rgba(29,78,216,0.9)] transition-all duration-200 ease-ds-out hover:bg-ds-blue-hover active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-white/15">
                        <Icon name="sparkles" size={16} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13px] font-medium">Enter Demo Workspace</span>
                        <span className="mt-0.5 block truncate text-[11.5px] text-white/75">
                          Acme Global Ltd. · One-click judge access
                        </span>
                      </span>
                    </span>
                    {demoPending === "team" ? (
                      <Spinner size="sm" tone="white" label="Opening demo workspace" />
                    ) : (
                      <Icon name="arrow-right" size={16} className="shrink-0" />
                    )}
                  </button>

                  <div className="mt-2 grid grid-cols-3 gap-1.5" aria-label="One-click role demo sign-ins">
                    {demoRoles.map((item) => {
                      const pending = demoPending === item.role;
                      return (
                        <button
                          key={item.role}
                          type="button"
                          data-testid={`demo-login-${item.role}`}
                          onClick={() => void handleDemo(item.role)}
                          disabled={busy}
                          className="flex flex-col items-start gap-1 rounded-[10px] border border-ds-line bg-ds-surface px-2.5 py-2.5 text-left transition-all duration-150 hover:border-ds-blue/25 hover:bg-ds-blue-soft/50 disabled:opacity-50"
                        >
                          <span className="flex w-full items-center justify-between gap-1">
                            <span className="text-[11px] font-medium text-ds-ink">{item.label}</span>
                            {pending ? (
                              <Spinner size="xs" tone="blue" label={`Opening ${item.label}`} />
                            ) : (
                              <Icon name={item.icon} size={12} className="text-ds-blue" />
                            )}
                          </span>
                          <span className="text-[10.5px] text-ds-faint">{item.sublabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="my-5 flex items-center gap-3 text-[11.5px] text-ds-faint">
                  <span className="h-px flex-1 bg-ds-line" />
                  <span>or continue with email</span>
                  <span className="h-px flex-1 bg-ds-line" />
                </div>

                <form className="grid gap-4" onSubmit={(event) => void handleLogin(event)}>
                  <div>
                    <label htmlFor="login-email" className={labelClass}>
                      Email
                    </label>
                    <Input
                      id="login-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="you@company.com"
                    />
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label htmlFor="login-password" className="block text-[12.5px] font-medium text-ds-ink">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowPassword((value) => !value)}
                        className="rounded-[6px] px-1.5 py-0.5 text-[11.5px] font-medium text-ds-blue transition-colors hover:bg-ds-blue-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20"
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                    <Input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Enter your password"
                    />
                  </div>
                  {error ? (
                    <p
                      role="alert"
                      className="m-0 flex items-start gap-2 rounded-[12px] border border-ds-red/15 bg-ds-red-soft px-3.5 py-3 text-[12.5px] leading-relaxed text-ds-red"
                    >
                      <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
                      <span>{error}</span>
                    </p>
                  ) : null}
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    className="mt-1 w-full"
                    loading={busy}
                    trailingIcon={!busy ? <Icon name="arrow-right" size={16} /> : undefined}
                  >
                    {busy ? "Signing in…" : "Sign In"}
                  </Button>
                </form>
              </div>
            ) : (
              <div key="register" className="animate-ds-rise">
                <div className="mt-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11.5px] font-medium text-ds-muted">
                      Step {step + 1} of 3 · {registerSteps[step]?.label}
                    </span>
                    <span className="text-[11.5px] tabular-nums text-ds-faint">
                      {Math.round(((step + 1) / 3) * 100)}%
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ds-surface-muted">
                    <div
                      className="h-full rounded-full bg-ds-blue transition-[width] duration-300 ease-ds-out"
                      style={{ width: `${((step + 1) / 3) * 100}%` }}
                    />
                  </div>
                  <ol
                    className="m-0 mt-4 grid list-none grid-cols-3 gap-2 p-0"
                    aria-label="Registration steps"
                  >
                    {registerSteps.map((item, index) => {
                      const complete = index < step;
                      const current = index === step;
                      const content = (
                        <>
                          <span
                            className={cn(
                              "grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-semibold",
                              complete
                                ? "bg-ds-green text-white"
                                : current
                                  ? "bg-ds-blue text-white"
                                  : "bg-ds-surface-muted text-ds-faint",
                            )}
                          >
                            {complete ? <Icon name="check" size={11} /> : index + 1}
                          </span>
                          <span
                            className={cn(
                              "truncate text-[11.5px]",
                              current
                                ? "font-medium text-ds-ink"
                                : complete
                                  ? "text-ds-ink"
                                  : "text-ds-faint",
                            )}
                          >
                            {item.label}
                          </span>
                        </>
                      );
                      return (
                        <li key={item.label}>
                          {complete ? (
                            <button
                              type="button"
                              onClick={() => jumpToStep(index === 0 ? 0 : 1)}
                              className="flex w-full items-center gap-2 rounded-[10px] border border-ds-line bg-ds-surface px-2.5 py-2 text-left transition-colors hover:bg-ds-surface-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20"
                            >
                              {content}
                            </button>
                          ) : (
                            <div
                              aria-current={current ? "step" : undefined}
                              className={cn(
                                "flex items-center gap-2 rounded-[10px] border px-2.5 py-2",
                                current
                                  ? "border-ds-blue/25 bg-ds-blue-soft/60"
                                  : "border-ds-line bg-ds-surface-soft/50",
                              )}
                            >
                              {content}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </div>

                {step === 0 ? (
                  <form
                    key="step-account"
                    className="mt-5 grid animate-ds-rise gap-4"
                    noValidate
                    onSubmit={handleContinueFromAccount}
                  >
                    <div>
                      <label htmlFor="register-name" className={labelClass}>
                        Full Name
                      </label>
                      <Input
                        id="register-name"
                        autoComplete="name"
                        value={name}
                        invalid={Boolean(fieldErrors.name)}
                        onChange={(event) => {
                          setName(event.target.value);
                          clearFieldError("name");
                        }}
                        placeholder="e.g. Camila Torres"
                      />
                      {fieldErrors.name ? (
                        <p className="mb-0 mt-1.5 text-[11.5px] leading-snug text-ds-red">{fieldErrors.name}</p>
                      ) : null}
                    </div>
                    <div>
                      <label htmlFor="register-email" className={labelClass}>
                        Work Email
                      </label>
                      <Input
                        id="register-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        invalid={Boolean(fieldErrors.email)}
                        onChange={(event) => {
                          setEmail(event.target.value);
                          clearFieldError("email");
                        }}
                        placeholder="you@company.com"
                      />
                      {fieldErrors.email ? (
                        <p className="mb-0 mt-1.5 text-[11.5px] leading-snug text-ds-red">{fieldErrors.email}</p>
                      ) : null}
                    </div>
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label
                          htmlFor="register-password"
                          className="block text-[12.5px] font-medium text-ds-ink"
                        >
                          Password (min 8 characters)
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowPassword((value) => !value)}
                          className="rounded-[6px] px-1.5 py-0.5 text-[11.5px] font-medium text-ds-blue transition-colors hover:bg-ds-blue-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20"
                        >
                          {showPassword ? "Hide" : "Show"}
                        </button>
                      </div>
                      <Input
                        id="register-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={password}
                        invalid={Boolean(fieldErrors.password)}
                        onChange={(event) => {
                          setPassword(event.target.value);
                          clearFieldError("password");
                        }}
                        placeholder="Create a strong password"
                      />
                      {fieldErrors.password ? (
                        <p className="mb-0 mt-1.5 text-[11.5px] leading-snug text-ds-red">
                          {fieldErrors.password}
                        </p>
                      ) : null}
                      <div className="mt-3">
                        <PasswordStrength password={password} />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <span className="text-[11.5px] text-ds-faint">Takes about 20 seconds.</span>
                      <Button
                        type="submit"
                        variant="primary"
                        trailingIcon={<Icon name="arrow-right" size={16} />}
                      >
                        Continue to organization
                      </Button>
                    </div>
                  </form>
                ) : null}

                {step === 1 ? (
                  <form
                    key="step-organization"
                    className="mt-5 grid animate-ds-rise gap-4"
                    noValidate
                    onSubmit={handleContinueFromOrganization}
                  >
                    <div>
                      <label htmlFor="register-org" className={labelClass}>
                        Organization Name
                      </label>
                      <Input
                        id="register-org"
                        value={organizationName}
                        invalid={Boolean(fieldErrors.organizationName)}
                        onChange={(event) => {
                          setOrganizationName(event.target.value);
                          clearFieldError("organizationName");
                        }}
                        placeholder="e.g. Northwind Payroll Ltd."
                      />
                      {fieldErrors.organizationName ? (
                        <p className="mb-0 mt-1.5 text-[11.5px] leading-snug text-ds-red">
                          {fieldErrors.organizationName}
                        </p>
                      ) : (
                        <p className="mb-0 mt-1.5 text-[11.5px] leading-snug text-ds-faint">
                          Shown across batches, invoices and audit exports.
                        </p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="register-legal" className={labelClass}>
                        Legal Entity Name
                      </label>
                      <Input
                        id="register-legal"
                        value={legalName}
                        invalid={Boolean(fieldErrors.legalName)}
                        onChange={(event) => {
                          setLegalName(event.target.value);
                          clearFieldError("legalName");
                        }}
                        placeholder="Optional, used on compliance documents"
                      />
                      {fieldErrors.legalName ? (
                        <p className="mb-0 mt-1.5 text-[11.5px] leading-snug text-ds-red">
                          {fieldErrors.legalName}
                        </p>
                      ) : null}
                    </div>
                    <div>
                      <label htmlFor="register-cap" className={labelClass}>
                        Default AI Policy Cap (USD)
                      </label>
                      <Input
                        id="register-cap"
                        type="number"
                        min="1"
                        step="1"
                        value={policyCap}
                        invalid={Boolean(fieldErrors.policyCapUsd)}
                        onChange={(event) => {
                          setPolicyCap(event.target.value);
                          clearFieldError("policyCapUsd");
                        }}
                      />
                      {fieldErrors.policyCapUsd ? (
                        <p className="mb-0 mt-1.5 text-[11.5px] leading-snug text-ds-red">
                          {fieldErrors.policyCapUsd}
                        </p>
                      ) : (
                        <p className="mb-0 mt-1.5 text-[11.5px] leading-snug text-ds-faint">
                          Single-payout cap applied when AI audits invoices.
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <Button type="button" variant="secondary" onClick={goBack}>
                        Back
                      </Button>
                      <Button
                        type="submit"
                        variant="primary"
                        trailingIcon={<Icon name="arrow-right" size={16} />}
                      >
                        Review workspace
                      </Button>
                    </div>
                  </form>
                ) : null}

                {step === 2 ? (
                  <form
                    key="step-review"
                    className="mt-5 grid animate-ds-rise gap-4"
                    noValidate
                    onSubmit={(event) => void handleRegister(event)}
                  >
                    {error ? (
                      <p
                        role="alert"
                        className="m-0 flex items-start gap-2 rounded-[12px] border border-ds-red/15 bg-ds-red-soft px-3.5 py-3 text-[12.5px] leading-relaxed text-ds-red"
                      >
                        <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
                        <span>{error}</span>
                      </p>
                    ) : null}

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-[12px] border border-ds-line bg-ds-surface-soft/70 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11.5px] font-medium text-ds-muted">Account</span>
                          <button
                            type="button"
                            aria-label="Edit account"
                            onClick={() => jumpToStep(0)}
                            className="text-[11.5px] font-medium text-ds-blue underline-offset-4 hover:underline"
                          >
                            Edit
                          </button>
                        </div>
                        <p className="mb-0 mt-3 break-words text-[13.5px] font-[560] text-ds-ink">
                          {name.trim()}
                        </p>
                        <p className="mb-0 mt-0.5 break-all text-[12px] text-ds-muted">{email.trim()}</p>
                      </div>
                      <div className="rounded-[12px] border border-ds-line bg-ds-surface-soft/70 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11.5px] font-medium text-ds-muted">Organization</span>
                          <button
                            type="button"
                            aria-label="Edit organization"
                            onClick={() => jumpToStep(1)}
                            className="text-[11.5px] font-medium text-ds-blue underline-offset-4 hover:underline"
                          >
                            Edit
                          </button>
                        </div>
                        <p className="mb-0 mt-3 break-words text-[13.5px] font-[560] text-ds-ink">
                          {organizationName.trim()}
                        </p>
                        <p className="mb-0 mt-0.5 break-words text-[12px] text-ds-muted">
                          {legalName.trim() || "No legal entity name provided"}
                        </p>
                        <p className="mb-0 mt-1 text-[11.5px] tabular-nums text-ds-faint">
                          AI policy cap {formatPolicyCap(policyCap)}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-[12px] border border-ds-line bg-ds-surface-soft/70 p-4">
                      <p className="m-0 text-[11.5px] font-medium text-ds-muted">What happens next</p>
                      <div className="mt-3 space-y-2.5">
                        {[
                          "You land in your new organization workspace.",
                          "Batches, invoices, emails and audit records stay scoped to this entity.",
                          "Connect treasury and invite your team from settings.",
                        ].map((item, index) => (
                          <div key={item} className="flex items-start gap-2.5">
                            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ds-blue-soft text-[10px] font-semibold text-ds-blue">
                              {index + 1}
                            </span>
                            <p className="m-0 text-[12.5px] leading-relaxed text-ds-ink-soft">{item}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <Button type="button" variant="secondary" onClick={goBack} disabled={busy}>
                        Back
                      </Button>
                      <Button type="submit" variant="primary" loading={busy} disabled={busy}>
                        {busy ? "Creating workspace…" : "Create Organization"}
                      </Button>
                    </div>
                  </form>
                ) : null}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
