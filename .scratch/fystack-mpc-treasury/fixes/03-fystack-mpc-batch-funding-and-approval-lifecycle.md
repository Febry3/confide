# Fix Record 03: Idempotent Fystack MPC Batch Funding & Approval Lifecycle in Escrow Lock

- **Ticket:** `.scratch/fystack-mpc-treasury/issues/03-fystack-mpc-batch-funding-and-approval-lifecycle.md`
- **Completed:** 2026-12-19

## Problem
Escrow locking had no Fystack MPC treasury disbursement step: a locked batch only deployed/funded Trustless Work and committed the Merkle root without exercising the corporate MPC treasury, without deterministic idempotency protection, and without surfacing the Fystack withdrawal ID, approval/execution lifecycle, or Stellar Testnet Explorer transaction. Operators could not poll a pending approval or see a failed/cancelled transfer abort cleanly before any Merkle root or claim links existed.

## Fix
- Extended the `FystackTreasuryAdapter` port with `createFundingTransfer` and `getFundingTransferStatus`, implemented for deterministic `stub` mode (persisted transfers, exact Stroops debit only on `EXECUTED`, configurable pending/fail/cancel behavior and pending poll steps) and `live` Sandbox mode via `@fystack/sdk` `requestWithdrawal` with the deterministic `X-Idempotency-Key`, status mapping, and exact decimal amount formatting at the SDK boundary.
- Added deterministic UUID `deriveFystackIdempotencyKey(batchId)` scoped to the opaque batch ID and passed it as `X-Idempotency-Key`; stub replays an existing transfer for the same key, and repeated lock requests return `BATCH_EXISTS` without a second treasury debit.
- Wired lock orchestration to require exact aggregate funding from the Fystack MPC wallet into the Trustless Work escrow destination before committing the Merkle root. Transfers in `PENDING_APPROVAL`/`QUEUED`/`FUNDING_GAS`/`PROCESSING` persist a pending batch and return HTTP 202 with no Soroban commit or claim links; `POST`/`GET /api/batches/[batchId]/funding/refresh` polls the adapter, advances lifecycle states, commits the Merkle root and issues claims only on `EXECUTED`, and aborts cleanly on `FAILED`/`CANCELLED` with structured `FSTACK_TRANSFER_FAILED`/`FSTACK_TRANSFER_CANCELLED` errors and no treasury debit or claim links.
- Persisted the Fystack transfer record (`transferId`, `idempotencyKey`, exhaustive lifecycle status, `amountStroops`, `destinationAddress`, `assetId`, `batchRef`, `txHash`, `explorerUrl`) on the batch and batch detail while keeping Fystack payloads/records limited to aggregate total, destination, asset ID, and opaque batch reference only.
- Added the Employer Dashboard Fystack MPC funding card (transfer ID, idempotency key, lifecycle status badge, aggregate USDC/stroops, MPC wallet source, Stellar Testnet Explorer link, privacy note) plus a pending-approval panel with refresh button; locked/batch responses now expose both Trustless Work/Soroban commitment details and Fystack transfer details.
- Kept the AI Auditor untouched and strictly read/analyze-only with zero imports or references to Fystack credentials, adapters, or withdrawal endpoints.

## Evidence
- `pnpm --filter @payroll/web typecheck` and `pnpm --filter @payroll/e2e typecheck` — passed.
- `pnpm --filter @payroll/web build` — passed (including `/api/batches/[batchId]/funding/refresh`).
- `pnpm --filter @payroll/zk-compliance test` — 5/5 passed.
- `pnpm --filter @payroll/e2e exec playwright test` — 58/58 passed, including `api/fystack-funding.spec.ts` (idempotent lock/debit, privacy transfer-record key audit, AI Auditor read-only scan, pending lifecycle polling, failed/cancelled abort, seven-status model), `browser/fystack-funding.spec.ts` (pending refresh button -> executed claim links, failed transfer UI), and the full Employer Audit -> Reflector FX & Fystack solvency -> Fystack-funded Lock -> Contractor Passkey + real Groth16 private claim journey in `browser/claim.spec.ts`.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/web build
pnpm --filter @payroll/zk-compliance test
pnpm --filter @payroll/e2e exec playwright test
```

## Residual Risks
Live Fystack Sandbox withdrawal/approval transitions and live Trustless Work escrow destination behavior are implemented against the official SDK REST boundaries but are not exercised against real Sandbox credentials in automated CI; they require manual smoke validation with Sandbox keys and asset IDs in `env.ini`. Stub mode simulates escrow funding immediately while conservatively proving destination linkage to the escrow contract ID.
