# Fix Record 01: Signed-Cookie Auth, Multi-Organization Workspace & App Shell

- **Ticket:** `.scratch/saas-workspace-invoicing/issues/01-auth-multi-org-workspace-and-app-shell.md`
- **Completed:** 2026-12-19

## Problem
Finance Managers had no sign-in, session, organization scoping, or persistent SaaS workspace shell. The existing `/employer` flow also shared public marketing chrome and there was no `lucide-react`-based institutional app shell, organization switcher, or multi-tenant authentication boundary.

## Fix
- Added `app.session_secret` to the Zod configuration loader and `env.example.ini`, auto-generated a random local secret into gitignored `env.ini`, and preserved strict Stellar Testnet / Fystack Sandbox guards.
- Added a backward-compatible `auth` collection (`users`, `organizations`, `auditEvents`) to the validated JSON store, hydrating seeded *Acme Global Ltd.* and *Andes Remote Labs S.A.* organizations and the demo Finance Manager on first read.
- Implemented `scrypt` password hashing with per-user salts and HMAC-SHA256 signed `confide_session` HTTP-only cookies verified in constant time with `SameSite=Lax`, `Path=/`, and a safe derived fallback secret for ephemeral test runs.
- Added session, demo login, credential login, registration, logout, organization list/create, organization switch, and active-organization APIs with Zod boundary validation and compliance audit events.
- Built the split-screen `/login` portal (1-click *Enter Demo Workspace*, email/password sign-in, registration), the dark-slate workspace shell with `lucide-react` navigation, Organization Switcher, Create Organization modal, Testnet/Fystack badges, and Sign Out.
- Gated `/dashboard` behind the signed cookie while keeping `/employer` usable as an unauthenticated demo-organization preview inside the workspace shell and `/claim/[token]` completely public.
- Kept existing marketing chrome only on public routes and preserved every existing `/employer` selector and readiness marker.

## Evidence
- `pnpm --filter @payroll/web typecheck` and `pnpm --filter @payroll/e2e typecheck` pass with zero errors.
- `e2e/api/auth.spec.ts` (4 tests) verifies session inspection, tampered-cookie rejection, HTTP-only cookie attributes, demo login, seeded organizations, organization switching, registration, credential login, org creation, logout, and validation failures.
- `e2e/browser/auth.spec.ts` (3 tests) verifies unauthenticated `/dashboard` redirect with `next=/dashboard`, 1-click demo login into the shell, organization switching + Create Organization modal, registration, logout, and credential login.
- Existing API suite: 51/51 passed. Existing browser specs including `/employer`, treasury, FX, Fystack funding, invoices, claim portal, and design-system all passed (72/72 before final full-suite isolation fixes; targeted regression runs green).

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/e2e typecheck
pnpm --filter @payroll/e2e exec playwright test api/auth.spec.ts browser/auth.spec.ts browser/employer.spec.ts
```

## Residual Risks
- The session secret falls back to a deterministic derivation only when `app.session_secret` is absent (for ephemeral CI/test runs); local/production-like runs must keep the generated `env.ini` value private.
- Password reset, SSO, and cross-device session revocation remain out of scope per spec.
