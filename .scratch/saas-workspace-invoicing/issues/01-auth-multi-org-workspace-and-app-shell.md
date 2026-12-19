# 01: Signed-Cookie Auth, Multi-Organization Workspace & App Shell

**What to build:** Establish Confide's institutional B2B SaaS foundation: signed HTTP-only cookie authentication (`scrypt` password hashing + HMAC-SHA256 session cookies backed by `app.session_secret`), pre-seeded demo organizations (*Acme Global Ltd.* and *Andes Remote Labs S.A.*), a split-screen `/login` portal offering a 1-click Demo Workspace login alongside email/password sign-in and new organization registration, a calm dark-slate fintech design system with `lucide-react` icons and bank-grade currency formatting, and a persistent SaaS workspace shell featuring sidebar navigation, an Organization Switcher (with a Create Organization modal), live Stellar Testnet / Fystack Sandbox status indicators, and Sign Out. Protect `/dashboard` routes behind authentication while keeping `/employer` and `/claim/[token]` zero-regression for existing E2E tests.

**Blocked by:** None (can start immediately)

**Status:** done

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/saas-workspace-invoicing/fixes/01-auth-multi-org-workspace-and-app-shell.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [x] Typed Zod configuration includes `app.session_secret` (documented in the example `.ini` template and auto-generated into the gitignored local `.ini` config without breaking existing config tests or Stellar Testnet-only guards).
- [x] The persisted store schema supports backward-compatible `auth` state (`users`, `organizations`, and `auditEvents`) and automatically hydrates two pre-seeded demo organizations (*Acme Global Ltd.* and *Andes Remote Labs S.A.*) when empty without breaking existing store files.
- [x] Authentication APIs support session inspection, 1-click demo login, email/password sign-in, new user + organization registration, sign-out (clearing the HTTP-only cookie), organization creation, and organization switching with strict Zod validation and constant-time HMAC-SHA256 cookie verification.
- [x] Visiting `/dashboard` while unauthenticated redirects to `/login` preserving a safe relative redirect target; signing in via the 1-click Demo Workspace button or credentials lands the user inside the SaaS workspace shell; clicking Sign Out clears the session and redirects back to `/login`.
- [x] The SaaS workspace shell renders clean sidebar navigation, a working Organization Switcher (switching active org and creating a new organization via modal), live Testnet/Fystack status badge, user identity, and Sign Out control, while hiding marketing header/footer chrome on `/login` and `/dashboard/*`.
- [x] `lucide-react` is installed and the shared UI design system uses a calm institutional dark-slate fintech palette with bank-grade currency formatting helpers.
- [x] Playwright API and browser tests verify unauthenticated redirect, 1-click Demo Workspace login, email/password registration & login, organization switching and creation, and logout, while `tsc --noEmit` and all existing Playwright E2E specs pass with zero regressions.
