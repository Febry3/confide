# Fix Record 05: Remove Legacy JSON Store, Add JSON-to-Postgres Import Script & Full E2E Verification

- **Ticket:** `.scratch/postgres-persistence/issues/05-remove-json-store-import-script-adr-and-e2e-verification.md`
- **Completed:** 2026-12-20

## Problem
The expand phase left the legacy synchronous JSON store module and `StoreSchema`/JSON snapshots in place alongside PostgreSQL, and the Playwright harness still used a JSON file rather than isolated PostgreSQL/PGlite persistence. There was no migration path for existing local demonstrations and no ADR recording the persistence architecture.

## Fix
- Deleted `apps/web/lib/store.ts` and removed `StoreSchema`/`StoreData` plus legacy store-only hydration from the application runtime; verified zero remaining `lib/store`, `readStore`, `updateStore`, or `StoreData` references across `apps/web` and `e2e`.
- Added idempotent legacy import (`lib/db/import-legacy.ts`, `scripts/db-import-json.ts`, `pnpm db:import-json`) validating a snapshot with Zod and importing organizations, users, memberships, audit events, Fystack wallets/transfers/stub state, batches/claims, pending batches, nullifiers, escrow releases, invoice templates, invoices, and emails in one transaction using `ON CONFLICT DO NOTHING` and deterministic IDs. It supports `--file=<path>`, `IMPORT_STORE_PATH`, default data-dir lookup, and `--json` summary output.
- Updated `e2e/playwright.config.ts` to run against an isolated in-memory `pglite` database per run when no `DATABASE_URL` is supplied (migrations auto-applied), and to target `DATABASE_URL` via `pg` when supplied.
- Added `e2e/fixtures/legacy-store.json`, `e2e/api/json-import.spec.ts` (asserting first-run import counts and zero duplicates on re-run), and `e2e/api/postgres-invariants.spec.ts` (concurrent duplicate email registration -> 409 and concurrent duplicate `nullifierHash` claim -> 409).
- Wrote `docs/adr/0002-postgresql-drizzle-persistence.md` and indexed it in `docs/adr/README.md`; updated `README.md` and `e2e/README.md` with local PostgreSQL/PGlite setup, `docker compose up -d postgres`, `pnpm db:migrate`, `pnpm db:import-json`, health endpoint, and E2E database modes.

## Evidence
- `pnpm --filter @payroll/web typecheck` passed with zero errors.
- `pnpm --filter @payroll/web build` completed successfully (all routes compiled, zero errors).
- Full Playwright suite against PostgreSQL (`DATABASE_URL=.../confide_payroll_test`): **103/103 passed**.
- Full Playwright suite with default isolated embedded PGlite (`memory://`): **103/103 passed**.
- `pnpm db:import-json -- --file=e2e/fixtures/legacy-store.json --json` imported all aggregates on first run and reported zero inserted rows for every table on the second run, on both PGlite and PostgreSQL.
- PostgreSQL concurrency invariants passed: unique `users.email` conflict under simultaneous registration and unique `nullifiers.nullifier_hash` conflict under simultaneous claim submission.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/web build
DATABASE_URL=postgresql://confide:confide_local_dev@localhost:5439/confide_payroll_test pnpm --filter @payroll/e2e exec playwright test
pnpm --filter @payroll/e2e exec playwright test
pnpm --filter @payroll/web db:import-json -- --file=e2e/fixtures/legacy-store.json --json
```

## Residual Risks
- File-backed PGlite directories can encounter an external PGlite/PostgreSQL dbspace filesystem error (`58P02`) during extremely long multi-suite sessions; E2E defaults to process-local `memory://` storage for deterministic isolation, while PostgreSQL remains the production/local default via `[database] driver=postgres`.
- Live external network adapters (Fystack Sandbox, Soroban Testnet RPC, Trustless Work Devnet, Resend) are not exercised against external services in offline CI; deterministic stub adapters and guarded live code paths were retained.
- Any pre-existing legacy `store.json` with referentially inconsistent rows (for example emails pointing at unknown invoices/batches) is normalized by the importer (nullable references) rather than failing the whole import.
