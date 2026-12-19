# 03: Migrate Payroll Batches, Fystack MPC Treasury, Claims & Nullifiers to PostgreSQL

**What to build:** Migrate the core financial, custody, escrow, and anti-replay state—Fystack MPC Treasury wallets and transfers, pending and committed payroll batches, Private Claim Links, spent `nullifierHash` records, and escrow release logs—onto async Drizzle PostgreSQL repositories (`fystack_wallets`, `fystack_transfers`, `batches`, `pending_batches`, `batch_claims`, `nullifiers`, and `escrow_releases`). Wrap pending-to-committed batch finalization and anti-replay `nullifierHash` spending in ACID PostgreSQL transactions, enforce unique constraints on `X-Idempotency-Key` and `nullifier_hash`, preserve exact Stroops precision, keep the deterministic stub treasury reset endpoint working against PostgreSQL, and update all treasury, batch, claim, dashboard summary, privacy explorer, and treasury console services to query PostgreSQL directly.

**Blocked by:** `01: PostgreSQL Config, Drizzle Relational Schema, Migrations & Driver Bootstrap`

**Status:** done

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/postgres-persistence/fixes/03-migrate-batches-fystack-claims-and-nullifiers-to-postgres.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [x] Async PostgreSQL repositories persist `fystack_wallets`, `fystack_transfers`, `batches`, `pending_batches`, `batch_claims`, `nullifiers`, and `escrow_releases` with exact integer-string Stroops precision and organization foreign-key scoping.
- [x] Batch locking and `PENDING_APPROVAL` → `EXECUTED` finalization run inside PostgreSQL transactions so pending batches atomically transition to committed batches with their `batch_claims` and `fystack_transfers` records without partial states.
- [x] `nullifierHash` spending is protected by a PostgreSQL unique/primary key inside a transaction, deterministically rejecting duplicate or concurrent replay attempts with `ALREADY_CLAIMED` (409).
- [x] `fystack_transfers` enforces unique `idempotency_key` at the database level so repeated batch-lock calls reuse the existing transfer rather than double-debiting.
- [x] All treasury, batch, claim, dashboard summary, privacy explorer, compliance attestation, and treasury console APIs and pages read and write PostgreSQL directly, and `/api/treasury/stub-state` cleanly resets/configures stub treasury state in PostgreSQL.
- [x] All existing payroll, FX, Fystack treasury, Fystack funding lifecycle, batch lock, claim replay, dashboard, and privacy Playwright API + browser tests pass 100% green against PostgreSQL alongside `tsc --noEmit`.
