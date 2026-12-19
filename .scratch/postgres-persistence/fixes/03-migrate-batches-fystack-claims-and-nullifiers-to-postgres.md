# Fix Record 03: Migrate Payroll Batches, Fystack MPC Treasury, Claims & Nullifiers to PostgreSQL

- **Ticket:** `.scratch/postgres-persistence/issues/03-migrate-batches-fystack-claims-and-nullifiers-to-postgres.md`
- **Completed:** 2026-12-20

## Problem
Payroll batches, pending Fystack approval batches, Fystack MPC wallets/transfers, Private Claim Links, anti-replay nullifiers, and escrow release records were serialized in the shared JSON store. This offered no unique idempotency key or nullifier guarantees, no atomic pending-to-committed finalization, and no safe concurrent claim handling.

## Fix
- Added Drizzle repositories for `fystack_wallets`, `fystack_transfers`, `batches`, `pending_batches`, `batch_claims`, `nullifiers`, and `escrow_releases`, including a `position` column for deterministic claim ordering.
- Migrated Fystack stub and live adapters plus treasury stub-state controls to PostgreSQL. Stub reset clears pending batches/wallet/stub controls and orphan transfers while preserving committed batch transfers; stub transfers debit exact Stroops in the same transaction that inserts the transfer row. `fystack_transfers.idempotency_key` is unique and retries reuse the existing transfer row.
- Batch locking now checks committed/pending state in PostgreSQL and persists pending batches transactionally. Pending-to-committed finalization runs in one transaction that inserts the committed batch, inserts all `batch_claims`, associates the Fystack transfer with the organization, and deletes the pending row.
- Claims now verify proofs, then atomically insert the `nullifier_hash` primary-key row and `escrow_releases` record inside a single PostgreSQL transaction; duplicate/concurrent replays map unique violations to `409 ALREADY_CLAIMED`.
- Converted dashboard summary, batch ledger/detail, compliance attestation, privacy explorer, treasury console, public batch detail, funding refresh, and stub-state routes to async PostgreSQL queries with nullifier progress computed from the `nullifiers` table.
- Updated verifier adapters to read batches/nullifiers from PostgreSQL (live adapter uses injectable `loadBatch`) and removed store writes from escrow adapters. Replaced the browser login SPA refresh race with a full navigation after auth so async DB session resolution is reliable.

## Evidence
- PostgreSQL (`confide_payroll_test`): 32/32 selected API tests passed (`batches`, `claims`, `dashboard`, `fystack-treasury`, `fystack-funding`, `privacy-treasury-settings`, `fx`).
- PostgreSQL: browser journeys passed for claim (real Groth16 proof + replay), dashboard/attestation, lock-batch, Fystack funding lifecycle, treasury, privacy explorer, and org settings.
- PGlite in-memory: 27/27 selected API tests passed with identical behavior.
- `pnpm --filter @payroll/web typecheck` and `pnpm --filter @payroll/e2e typecheck` passed with zero errors.
- `pnpm --filter @payroll/web db:migrate` applied the `batch_claims.position` migration to both dev/test PostgreSQL and PGlite.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
DATABASE_URL=postgresql://confide:confide_local_dev@localhost:5439/confide_payroll_test pnpm --filter @payroll/e2e exec playwright test api/batches.spec.ts api/claims.spec.ts api/dashboard.spec.ts api/fystack-treasury.spec.ts api/fystack-funding.spec.ts api/privacy-treasury-settings.spec.ts api/fx.spec.ts --project=api
DATABASE_URL=postgresql://confide:confide_local_dev@localhost:5439/confide_payroll_test pnpm --filter @payroll/e2e exec playwright test browser/claim.spec.ts browser/dashboard.spec.ts browser/lock-batch.spec.ts browser/treasury.spec.ts browser/fystack-funding.spec.ts browser/privacy-treasury-settings.spec.ts --project=browser
DATABASE_DRIVER=pglite DATABASE_PGLITE_DATA_DIR=memory:// pnpm --filter @payroll/e2e exec playwright test api/batches.spec.ts api/claims.spec.ts api/dashboard.spec.ts api/fystack-treasury.spec.ts api/fystack-funding.spec.ts api/privacy-treasury-settings.spec.ts --project=api
```

## Residual Risks
- Invoice templates, invoices, and email dispatch/claim-contact mutation still read the legacy JSON store until ticket 04; those specs are expected to migrate next.
- Live Soroban/Fystack network adapters are not exercised against external services in offline CI; they now share the PostgreSQL persistence paths and injectable seams.
