# 01: PostgreSQL Config, Drizzle Relational Schema, Migrations & Driver Bootstrap

**What to build:** Establish Confide's PostgreSQL persistence foundation (expand phase) without breaking any existing routes or tests: add a sectioned `[database]` block (`driver`, `url`, `pglite_data_dir`, `ssl`) with `process.env` overrides to the example `.ini` template, local gitignored `.ini`, and Zod config loader; add a local PostgreSQL 16 Docker Compose definition; install Drizzle ORM, `pg` (`node-postgres`), `@electric-sql/pglite`, and Drizzle Kit; define the complete normalized PostgreSQL schema with foreign keys, unique constraints (`email`, `batch_id`, `nullifier_hash`, `idempotency_key`), indexes, and exact Stroops text columns; generate initial SQL migrations with an idempotent migration bootstrap runner; and expose a database readiness endpoint (`GET /api/health/db`) verifying connectivity and applied migrations without leaking credentials.

**Blocked by:** None (can start immediately)

**Status:** done

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/postgres-persistence/fixes/01-postgres-config-drizzle-schema-migrations-and-bootstrap.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [x] Typed Zod configuration supports a `[database]` section (`driver`: `postgres` | `pglite`, `url`, `pglite_data_dir`, `ssl`) with `process.env` overrides (`DATABASE_DRIVER`, `DATABASE_URL`, `DATABASE_PGLITE_DATA_DIR`, `DATABASE_SSL`), rejecting invalid or missing PostgreSQL URLs when `driver = postgres`, while keeping Stellar Testnet-only and Fystack Sandbox-only guards intact.
- [x] A root Docker Compose configuration provisions local PostgreSQL 16 with health checks matching the documented default local connection URL in the example `.ini` template.
- [x] Drizzle ORM schema defines normalized PostgreSQL tables (`organizations`, `users`, `organization_members`, `audit_events`, `fystack_wallets`, `fystack_transfers`, `batches`, `pending_batches`, `batch_claims`, `nullifiers`, `escrow_releases`, `invoice_templates`, `invoices`, `emails`) with proper foreign keys, unique constraints, indexes, and exact Stroops integer-string storage (zero floating-point money columns).
- [x] Initial Drizzle SQL migrations are generated and applied idempotently via a shared database client/bootstrap helper supporting both `node-postgres` (`pg`) and embedded `pglite` against the identical schema.
- [x] `GET /api/health/db` verifies live SQL query execution (`SELECT 1`) and applied schema readiness, returning structured status (`ok`, `driver`, `migrationsApplied`) without exposing database credentials or connection URLs.
- [x] Playwright API tests verify `GET /api/health/db` and database config validation, and `tsc --noEmit` plus all existing Playwright E2E specs pass with zero regressions.
