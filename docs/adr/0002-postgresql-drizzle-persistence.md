# 0002: PostgreSQL Relational Persistence with Drizzle ORM and pg / PGlite Drivers

- **Date:** 2026-12-20
- **Status:** Accepted

## Context
Confide stores multi-organization authentication, Compliance Audit Logs, Fystack MPC Treasury wallets/transfers, pending and committed payroll batches, Private Claim Links, anti-replay `nullifierHash` records, escrow releases, Invoice Studio templates/invoices, and dispatched emails. The original synchronous flat JSON file (`store.json`) could not provide concurrent write safety, database-level uniqueness (`users.email`, `fystack_transfers.idempotency_key`, `nullifiers.nullifier_hash`), relational integrity between batches/claims/emails, or durable persistence on ephemeral container/serverless filesystems. Judges and CI also need a zero-Docker way to run the exact same SQL semantics.

## Decision
- **Relational PostgreSQL schema with Drizzle ORM:** All domain aggregates are modeled as normalized `pgTable` tables under `apps/web/lib/db/schema.ts`, with generated versioned SQL migrations under `apps/web/drizzle/`. Foreign keys, unique indexes, descending organization/created-time indexes, JSONB fields for structured payloads, and composite keys (`organization_members`) are enforced by PostgreSQL.
- **Shared async database client supporting two drivers:** `apps/web/lib/db/client.ts` exposes a single async Drizzle client. With `database.driver=postgres` it uses a pooled `pg` (`node-postgres`) connection honoring `DATABASE_URL` and `DATABASE_SSL`. With `database.driver=pglite` it runs `@electric-sql/pglite` in-process against the same schema, SQL migrations, constraints, and transaction API. The Zod config loader defaults to `postgres` when `DATABASE_URL` is non-empty (including `[database] url` in `env.ini`), rejects invalid/missing PostgreSQL URLs in postgres mode, and otherwise falls back to `pglite`.
- **Bootstrap, migrations and seeding:** First database access runs Drizzle's migrator idempotently against the configured driver, then idempotently seeds *Acme Global Ltd.*, *Andes Remote Labs S.A.*, the demo Finance Manager, and default invoice templates. `pnpm db:migrate` and `pnpm db:generate` expose the same lifecycle explicitly; `GET /api/health/db` verifies `SELECT 1` plus applied migrations without exposing credentials.
- **Transactional boundaries:** Multi-table mutations execute inside Drizzle `db.transaction(...)` blocks:
  1. User registration and organization creation (organization + user/membership + default templates + audit event).
  2. Pending-to-committed batch finalization (insert committed batch + `batch_claims` + delete pending row).
  3. Claim settlement (insert `nullifiers` primary-key row + `escrow_releases` row), with unique violations mapped to `409 ALREADY_CLAIMED`.
  4. Stub Fystack transfer creation/debit/poll execution (transfer row + exact treasury balance debit).
  5. Invoice/template creation with audit events.
- **Exact Stroops storage invariant:** All on-chain USDC/XLM amounts (`amount_stroops`, `total_usdc_stroops`, `xlm_balance_stroops`, `usdc_balance_stroops`, nullifier/claim amounts) are stored as validated integer strings in `TEXT` columns with domain `bigint` arithmetic and Zod `StroopsIntegerSchema` validation — never floating-point columns. Invoice local fiat amounts use PostgreSQL `NUMERIC(24,2)` mapped through exact cent math.
- **Organization scoping and privacy:** Rows are scoped by `organization_id` at the authenticated API and repository layer. Individual salaries, recipient labels, and Private Claim Links remain in private off-chain PostgreSQL tables and never enter Soroban or Fystack transfer payloads.
- **Deterministic stub controls:** `/api/treasury/stub-state` persists stub treasury configuration in `treasury_stub_state` and resets pending batches/wallets/orphan transfers while preserving committed batch funding records. Schema validation keeps Stellar Testnet-only and Fystack Sandbox-only guards intact.
- **Legacy import and E2E isolation:** `pnpm db:import-json` imports a legacy `store.json` snapshot idempotently (`ON CONFLICT DO NOTHING`, deterministic IDs) without duplicating rows. Playwright defaults to an isolated file-backed `pglite` database per run, or targets an explicit `DATABASE_URL` via `pg`.

## Consequences
- Concurrent API requests are safe under PostgreSQL transactions and unique constraints; batches cannot be both pending and committed or lose claim links mid-transition.
- Hosted deployments only need to set `DATABASE_URL` (and SSL mode) with no code changes; local demos and zero-Docker CI run the same SQL via PGlite.
- All domain services and route handlers are async, and new persistence work must go through Drizzle repositories with Zod boundary validation, exact Stroops `TEXT` columns, and transactional multi-table mutations.
- Legacy JSON store code and dual-write paths are removed; the only authoritative persistence layer is PostgreSQL/PGlite.
- Live external services (Fystack Sandbox, Soroban RPC, Trustless Work) remain network-bound and are not exercised in offline CI; their adapters persist lifecycle metadata through the same repositories.
