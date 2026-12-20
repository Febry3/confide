# Fix Record 07: Batch Expiry, Cancellation & Unclaimed-Escrow Refund

- **Ticket:** `.scratch/payroll-operations/issues/07-batch-cancellation-and-escrow-refund.md`
- **Completed:** 2026-12-20

## Problem
Expired batches with unclaimed leaves had no recovery path. Escrow funds could remain stranded indefinitely, the verifier contract had no employer-authorized cancellation operation, and there was no distinct rejection for claims after cancellation.

## Fix
- **Contract:** added the employer-authorized `cancel_batch` operation to the ZK Payroll Verifier Contract, stored the employer in `BatchInfo`, added `cancelled`, returned `PayrollError::BatchCancelled` for claims on cancelled batches and `PayrollError::Unauthorized` for non-employer cancels. Existing nullifiers/releases are untouched, so paid claims are never reversed; circuit and verifying key are unchanged.
- **Contract tests:** extended the real Groth16 harness with employer cancel success, non-employer rejection, post-cancel claim rejection, and pre-cancel claim preservation (13 total contract tests pass).
- **Testnet redeploy:** built with `stellar contract build` and deployed the cancellation-enabled contract to Stellar Testnet (`CATQYMVPTDVYT6YRPTB543O52KQYWM2AV2DVO5ZTEMMHDL2HITE5VUG6`); configured it in `env.example.ini` and gitignored `env.ini`, with the previous contract ID (`CDXJPJ2YHBQYMZ4XTMJOYVSCYQ47B6JRM3C3WUG7U2C5CMDXB5DR6S`) documented as superseded. Upload/deploy tx links and authorization model recorded in `docs/adr/0003-batch-cancellation-and-escrow-refund.md`.
- **App lifecycle:** added batch `expiresAt`, `cancelledAt`, cancellation/refund transaction metadata and retryable `refundStatus` (`0008_orange_susan_delgado.sql`). Batch list/detail show `expired` when past expiry with unclaimed leaves and `cancelled` after cancellation. Expiry is set/cleared through `PATCH /api/batches/[batchId]/expiry`.
- **Cancel/refund:** `POST /api/batches/[batchId]/cancel` requires an MPC Approver (checker) role and an expired batch with unclaimed leaves. It calls the verifier cancel operation first, persists the on-chain cancellation transaction, then requests the Trustless Work escrow refund through the escrow adapter (stub and live updated). Refund failure records `refund_status = failed` + reason and a retryable error; retrying only retries the refund. Claim submission rejects cancelled batches with `BATCH_CANCELLED`; the claim portal shows a clear cancelled message while replay/already-claimed behavior remains unchanged.
- **Audit & Privacy Explorer:** `BATCH_EXPIRY_SET`, `BATCH_CANCELLED`, `BATCH_REFUNDED` (with transaction links) and `BATCH_REFUND_FAILED` events recorded; Privacy Explorer surfaces cancellation and refund explorer links.

## Evidence
- Contract suite: `cargo test` → 13 passed, 0 failed (including 4 new cancellation tests).
- Live Testnet deployment: upload tx `39b20cd28c2584a54077c915355d7fd1c7dc5e3a074c61749b4910544c9f4d94`, deploy tx `4e1a97a9f66bf7638a0d761534f728467f24dcfba7d4096cdd9e12cbc9377a51`, contract `CATQYMVPTDVYT6YRPTB543O52KQYWM2AV2DVO5ZTEMMHDL2HITE5VUG6`.
- `e2e/api/cancellation.spec.ts`: 1 test passes covering expiry display/set/clear, role boundaries, org isolation, cancelled status, revocation of claims (`BATCH_CANCELLED`), already-claimed preservation, exact refund amount for unclaimed leaves only, Privacy Explorer cancellation/refund links and audit events.
- `e2e/browser/cancellation.spec.ts`: 1 test passes covering expired badge, cancel/refund flow, cancellation/refund transaction links and cancelled message on the claim portal.

## Verification Command
```bash
PATH="$HOME/.rustup/toolchains/stable-aarch64-apple-darwin/bin:$PATH" cargo test --manifest-path contracts/zk-payroll-verifier/Cargo.toml
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/e2e exec playwright test api/cancellation.spec.ts browser/cancellation.spec.ts --trace=off
```

## Residual Risks
- Batches committed under the previous pre-cancellation contract ID cannot be cancelled on-chain; only batches committed under the new verifier contract ID support cancellation.
- Live Trustless Work refund endpoint wiring is best-effort against the dev API and only fully exercised in offline tests through the deterministic stub adapter.
- Live on-chain cancellation transactions for the new contract were verified by deployment and unit tests; no live end-to-end cancel transaction with real escrow refund was broadcast in this ticket's E2E suite.
