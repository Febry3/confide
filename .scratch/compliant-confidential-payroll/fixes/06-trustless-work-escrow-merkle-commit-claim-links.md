# Fix Record 06: Trustless Work Escrow Funding, Merkle Root Commit & Private Claim Links

- **Ticket:** `.scratch/compliant-confidential-payroll/issues/06-trustless-work-escrow-merkle-commit-claim-links.md`
- **Completed:** 2026-12-15

## Problem
Approved and FX-priced batches could not be locked into escrow, committed as a private Merkle root, or distributed as contractor claim links. External Trustless Work and Soroban RPC dependencies also needed swappable adapter boundaries.

## Fix
- Added `POST /api/batches/lock` with strict Zod validation: deterministic audit error gate, `kycVerified === true` + tax metadata gate, fresh Reflector FX quote gate, 100% solvency invariant, duplicate batch rejection, unique random field secret per recipient, Poseidon depth-20 Merkle tree via `@payroll/zk-compliance`, and off-chain `claimLink` creation encoding validated private credentials.
- Added swappable Trustless Work escrow adapter (`deployAndFund`, `releaseClaim`) with deterministic stub mode and a Testnet REST-backed live mode, plus swappable Soroban verifier adapter (`commitRoot`, `verifyClaim`, `isNullifierUsed`) with a local stub that verifies real Groth16 proofs and a `stellar-sdk` RPC live mode.
- Added file-backed runtime store (`.data/store.json`, gitignored) for batch metadata, nullifiers, and escrow releases; added `GET /api/batches/[batchId]` returning only non-sensitive batch/verifier/escrow metadata and never claim links or secrets.
- Wired Employer Dashboard "Lock Batch Escrow" to display escrow funding status, exact funded total, Merkle root, Stellar Explorer links, on-chain non-leakage notice, and copyable private claim link inputs.

## Evidence
- API tests verify 201 lock with exact `36435000000` stroops funded, 3 valid claim credentials with unique secrets, Merkle inclusion verification, root matching `committedData`, zero recipient/salary/secret leakage in committed metadata and batch detail API, blocking on audit errors, solvency mismatch 422, stale quote 422, and duplicate batch 409.
- Browser test passes for full lock flow, explorer links, non-leakage note, 3 claim links, 20-element paths, and copy confirmation.
- Full suite: `29 passed`.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/e2e exec playwright test
```

## Residual Risks
- Live Trustless Work REST calls require external `trustless_work.api_key` and locally generated Testnet deployer secret in `env.ini`; default tests use the deterministic stub adapters.
- Claim credential tokens are stored off-chain in gitignored `.data/store.json` for demo distribution and are never placed in Soroban storage or committed payloads.
