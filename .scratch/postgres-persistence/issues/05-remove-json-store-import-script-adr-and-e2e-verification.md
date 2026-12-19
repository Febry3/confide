# 05: Remove Legacy JSON Store, Add JSON-to-Postgres Import Script & Full E2E Verification

**What to build:** Complete the contract phase of the PostgreSQL migration: delete the legacy synchronous `store.json` persistence module once zero callers remain, add an idempotent CLI import tool (`pnpm db:import-json`) that migrates any existing `.data/store.json` snapshot into PostgreSQL without creating duplicates, configure the Playwright E2E harness to use an isolated PostgreSQL/PGlite database per test run (honoring an explicit `DATABASE_URL` when supplied), record an Architecture Decision Record (`docs/adr/0002-postgresql-drizzle-persistence.md`) documenting the PostgreSQL + Drizzle + `pg`/`pglite` persistence architecture, update README database setup instructions, and verify a clean full-stack build and 100% green Playwright API + browser E2E sweep.

**Blocked by:** `02: Migrate Auth, Organizations, Audit Log & Multi-Org Seeding to PostgreSQL`, `03: Migrate Payroll Batches, Fystack MPC Treasury, Claims & Nullifiers to PostgreSQL`, `04: Migrate Invoice Studio Templates, Invoices & Email Dispatch to PostgreSQL`

**Status:** done

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/postgres-persistence/fixes/05-remove-json-store-import-script-adr-and-e2e-verification.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [x] The legacy JSON file store implementation is completely removed with zero remaining imports or references across the application runtime.
- [x] An idempotent `pnpm db:import-json` script imports any legacy `store.json` file (organizations, users, audit events, Fystack wallets/transfers, batches, pending batches, claims, nullifiers, escrow releases, invoice templates, invoices, and emails) into PostgreSQL safely, and re-running it produces zero duplicate rows or constraint errors.
- [x] `e2e/playwright.config.ts` runs against an isolated PostgreSQL test database (defaulting to isolated embedded `pglite` when no `DATABASE_URL` is provided, and targeting `DATABASE_URL` via `pg` when provided).
- [x] An Architecture Decision Record (`docs/adr/0002-postgresql-drizzle-persistence.md`) documents the PostgreSQL + Drizzle ORM schema, `pg` vs. `pglite` driver strategy, transactional boundaries, and Stroops storage invariant, and `README.md` documents local PostgreSQL setup (`docker compose up -d postgres`, `db:migrate`, `db:import-json`).
- [x] Automated tests verify idempotent JSON-to-Postgres import, `GET /api/health/db`, `pnpm --filter @payroll/web typecheck`, `pnpm --filter @payroll/web build`, and the entire Playwright API + browser E2E suite (every legacy and SaaS spec) pass with zero errors or regressions.
