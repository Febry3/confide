# 0003: Employer-Authorized Batch Cancellation and Unclaimed-Escrow Refund

- **Date:** 2026-12-20
- **Status:** Accepted

## Context
Expired batches with unclaimed leaves previously had no recovery path: escrowed USDC could stay stranded if a contractor never claimed. The existing ZK Payroll Verifier Contract stored `merkle_root`, `escrow_contract`, `total_amount` and `active`, but did not remember the employer or expose a cancellation operation. Because Soroban contracts are immutable once deployed, adding cancellation required a new Testnet deployment while keeping the Circom circuit and verifying key unchanged.

## Decision
- **Contract API:** add `cancel_batch(employer: Address, batch_id: SorobanString) -> Result<(), PayrollError>`. `BatchInfo` now records the employer passed to `commit_batch` and a `cancelled` flag.
- **Authorization model:** cancellation requires the caller-supplied `employer` to equal the employer stored in `BatchInfo` and calls `require_auth()` on that stored employer, so only the employer that committed the batch can cancel it. Non-employer callers receive `PayrollError::Unauthorized`.
- **Claim rejection:** `verify_claim` checks `cancelled` before proof/nullifier processing and returns the distinct `PayrollError::BatchCancelled`. Already-spent nullifiers and escrow releases are untouched, so claims completed before cancellation stay paid and are never reversed.
- **Circuits unchanged:** `circuits/payroll_compliance.circom`, the Groth16 proving key and `verification_key.bin` embedded in the contract are unchanged.
- **Testnet redeploy:** the updated verifier was built with `stellar contract build` and deployed to Stellar Testnet.
  - New ZK Payroll Verifier contract ID: `CATQYMVPTDVYT6YRPTB543O52KQYWM2AV2DVO5ZTEMMHDL2HITE5VUG6`
  - WASM hash: `f474ae43e52fc37447f6c69efe951eb408b13ecdf5e878cc99162a4267edb5d4`
  - Upload tx: `39b20cd28c2584a54077c915355d7fd1c7dc5e3a074c61749b4910544c9f4d94` (`https://stellar.expert/explorer/testnet/tx/39b20cd28c2584a54077c915355d7fd1c7dc5e3a074c61749b4910544c9f4d94`)
  - Deploy tx: `4e1a97a9f66bf7638a0d761534f728467f24dcfba7d4096cdd9e12cbc9377a51` (`https://stellar.expert/explorer/testnet/tx/4e1a97a9f66bf7638a0d761534f728467f24dcfba7d4096cdd9e12cbc9377a51`)
  - Previous contract ID (superseded, no cancel operation): `CDXJPJ2YHBQYMZ4XTMJOYVSCYQ47B6ZIJRM3C3WUG7U2C5CMDXB5DR6S`
  - Configured as `[stellar] verifier_contract_id` in `env.example.ini` and local `env.ini`.
- **Application adapters and lifecycle:** the Soroban adapter exposes `cancelBatch` (stub and live contract invocation). The escrow adapter exposes `refundEscrow` and is called only after on-chain cancellation succeeds. Batches gain `expiresAt`, `cancelledAt`, cancellation/refund transaction metadata, and retryable `refundStatus` (`none` / `pending` / `refunded` / `failed`). Cancellation requires an MPC Approver (checker) role, an expired batch, and at least one unclaimed leaf; refund amount is computed exactly from unclaimed claim stroops. A refund failure leaves `refund_status = failed` with the on-chain cancellation persisted, and retrying the cancel action only retries the escrow refund.
- **Auditability:** `BATCH_EXPIRY_SET`, `BATCH_CANCELLED`, `BATCH_REFUNDED` and `BATCH_REFUND_FAILED` audit events carry batch ID, amounts and Stellar Explorer transaction links; the Privacy Explorer surfaces the cancellation and refund links.

## Consequences
- Stale batches can be cancelled and unclaimed escrow recovered without affecting paid claims; subsequent claim attempts receive `BATCH_CANCELLED`.
- Live deployments must set the new `verifier_contract_id`; old batches committed under the previous contract ID cannot be cancelled on-chain until re-committed. The deterministic stub adapters implement the same behavior for offline E2E.
- The trusted setup artifacts remain valid because the circuit and verifying key are unchanged.
