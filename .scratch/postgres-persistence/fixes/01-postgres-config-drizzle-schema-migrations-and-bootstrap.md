# Fix Record 01: PostgreSQL Config, Drizzle Relational Schema, Migrations & Driver Bootstrap

- **Ticket:** `.scratch/postgres-persistence/issues/01-postgres-config-drizzle-schema-migrations-and-bootstrap.md`
- **Completed:** 2026-12-20

## Problem
Confide had no typed PostgreSQL configuration, relational schema, migration runner, or database health check. All state still depended on the local JSON file store, blocking transactional safety and hosted deployment.

## Fix
- Extended the single Zod config loader with a `[database]` section (`driver`, `url`, `pglite_data_dir`, `ssl`) and `DATABASE_DRIVER`/`DATABASE_URL`/`DATABASE_PGLITE_DATA_DIR`/`DATABASE_SSL` process-env overrides. PostgreSQL driver mode rejects missing or non-`postgres(ql)://` URLs at runtime while preserving the Testnet and Fystack Sandbox guards.
- Added the complete normalized Drizzle schema for all 14 required domain tables (plus a singleton `treasury_stub_state` table for deterministic stub controls) with foreign keys, unique constraints on `users.email`, `organizations.slug`, `fystack_transfers.idempotency_key`, `batch_claims(batch_id, invoice_id)`, `nullifiers.nullifier_hash`, indexes, JSONB columns, and TEXT integer Stroops columns.
- Generated the initial SQL migration with Drizzle Kit under `apps/web/drizzle/` and added a shared idempotent bootstrap (`lib/db/client.ts`) supporting both `pg` connection pooling and embedded `pglite` with automatic migration application.
- Added `GET /api/health/db` returning `{ status, driver, migrationsApplied }` after executing `SELECT 1`, without leaking connection strings or credentials.
- Added `db:generate` and `db:migrate` scripts at root and web package level and externalized `pg`, `drizzle-orm`, and `@electric-sql/pglite` from Next.js server bundling.

## Evidence
- `GET /api/health/db` returned HTTP 200 `{"status":"ok","driver":"postgres","migrationsApplied":true}` against local PostgreSQL 16 on port 5439 and the same response with `driver: "pglite"` using in-memory PGlite.
- Config validation tests passed for valid postgres/pglite configs and rejected missing/invalid PostgreSQL URLs and invalid SSL modes.
- `pnpm --filter @payroll/web db:migrate` succeeded against both PostgreSQL and PGlite, creating all tables.
- Existing Fystack/Testnet config guard tests remained green.
- `pnpm --filter @payroll/web typecheck` passed with zero errors.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/web db:migrate
DATABASE_URL=postgresql://confide:confide_local_dev@localhost:5439/confide_payroll_test pnpm --filter @payroll/e2e exec playwright test api/health-db.spec.ts api/fystack-config.spec.ts --project=api
DATABASE_DRIVER=pglite DATABASE_PGLITE_DATA_DIR=memory:// pnpm --filter @payroll/e2e exec playwright test api/health-db.spec.ts --project=api
```

## Residual Risks
- Existing routes still read/write the legacy JSON store during the expand phase; repository migration follows in tickets 02–04 and store removal in ticket 05.
- `pglite` uses process-local storage in CI/memory mode; file-backed or PostgreSQL test databases must be used where cross-process persistence is required.
