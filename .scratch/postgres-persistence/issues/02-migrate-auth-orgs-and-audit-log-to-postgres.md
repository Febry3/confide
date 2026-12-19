# 02: Migrate Auth, Organizations, Audit Log & Multi-Org Seeding to PostgreSQL

**What to build:** Migrate all authentication, organization workspace, membership, demo seeding, and Compliance Audit Log persistence from the legacy JSON file store onto async Drizzle PostgreSQL repositories (`organizations`, `users`, `organization_members`, and `audit_events` tables). Ensure demo organizations (*Acme Global Ltd.* and *Andes Remote Labs S.A.*) and the demo Finance Manager account seed idempotently on a fresh PostgreSQL database, enforce email and organization slug uniqueness via real PostgreSQL constraints, wrap organization creation + membership linking + audit logging in ACID transactions, and update all auth/org API routes and server session helpers to read/write PostgreSQL cleanly.

**Blocked by:** `01: PostgreSQL Config, Drizzle Relational Schema, Migrations & Driver Bootstrap`

**Status:** done

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/postgres-persistence/fixes/02-migrate-auth-orgs-and-audit-log-to-postgres.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [x] Async PostgreSQL repositories manage `users`, `organizations`, `organization_members`, and `audit_events` using Drizzle ORM, with idempotent seeding of *Acme Global Ltd.*, *Andes Remote Labs S.A.*, and the demo Finance Manager account on an empty database.
- [x] User registration and organization creation execute inside PostgreSQL transactions, mapping database unique-constraint violations (e.g., duplicate email) cleanly to structured 409 API errors.
- [x] All authentication and organization endpoints (`/api/auth/session`, `/api/auth/login`, `/api/auth/demo`, `/api/auth/register`, `/api/auth/logout`, `/api/orgs`, `/api/orgs/switch`, `/api/orgs/active`) and server-side session resolution read and write PostgreSQL with zero reliance on the legacy JSON store for auth/org/audit state.
- [x] Organization settings updates (name, legal entity, default AI policy cap USD) persist in PostgreSQL and record chronological entries in the `audit_events` table.
- [x] Playwright API and browser tests verify fresh-DB demo seeding, duplicate email rejection (409), registration, login, org switching, org creation, policy cap update, audit log persistence, and logout against PostgreSQL, while `tsc --noEmit` and all existing E2E specs remain green.
