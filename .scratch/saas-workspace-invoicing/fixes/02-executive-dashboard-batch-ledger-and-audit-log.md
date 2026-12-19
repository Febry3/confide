# Fix Record 02: Executive Dashboard, Persistent Batch Ledger & Compliance Audit Log

- **Ticket:** `.scratch/saas-workspace-invoicing/issues/02-executive-dashboard-batch-ledger-and-audit-log.md`
- **Completed:** 2026-12-20

## Problem
Locked and pending payroll batches were persisted globally without organization scoping, there was no executive dashboard, no persistent batch ledger/detail view with live claim progress or compliance attestation export, and `/employer` lacked a workflow stepper or post-lock navigation inside the SaaS workspace shell.

## Fix
- Extended stored and pending batch schemas with backward-compatible optional `orgId` (defaulting to the primary demo organization for legacy records) and attached new batches to the caller's active organization at lock time.
- Recorded timestamped Compliance Audit Log events for batch locks, Fystack MPC funding execution/failure, compliance attestation exports, and related workspace actions.
- Added organization-scoped batch listing and dashboard summary services/APIs with live `claimedCount / totalClaims` computed from persisted spent nullifiers, Reflector Oracle FX strip quotes, Fystack MPC Treasury summary, Guided Demo Readiness Checklist derived from real state/audit events, recent batches, and audit log.
- Added a Zero-PII Compliance Attestation JSON download endpoint with attachment headers proving `kycEnforced: true`, `leakedSalaryBytes: 0`, Merkle root, contract/transfer references, and spent nullifier hashes/count without exposing recipient names, invoice IDs, claim links, or individual salaries.
- Built `/dashboard` (4 KPI cards with bank-grade USDC + exact Stroops, checklist, FX strip, custom SVG disbursement breakdown, recent batches, audit log, guided empty state), `/dashboard/batches` ledger, and `/dashboard/batches/[batchId]` detail (live claim progress, pending refresh control, Stellar Expert links, copyable Private Claim Links, attestation download).
- Upgraded `/employer` with a 4-step progress stepper and post-lock links to Batch Detail and Privacy Explorer while preserving all existing selectors and E2E behavior.

## Evidence
- `pnpm --filter @payroll/web typecheck` and `pnpm --filter @payroll/e2e typecheck` pass with zero errors.
- `e2e/api/dashboard.spec.ts` (3 tests): org-scoped locking, live claim progress after a real Groth16 claim, attestation zero-PII assertions, cross-org isolation, and pending-batch ledger inclusion all pass.
- `e2e/browser/dashboard.spec.ts` (2 tests): guided empty state, lock + persistence across reload, copyable claim links, attestation download, live `1 / 3` progress update, ledger persistence, 4-step stepper and post-lock links all pass.
- Regression runs: `api/batches.spec.ts`, `browser/employer.spec.ts`, `browser/lock-batch.spec.ts`, `browser/fystack-funding.spec.ts` all pass.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/e2e typecheck
pnpm --filter @payroll/e2e exec playwright test api/dashboard.spec.ts browser/dashboard.spec.ts api/batches.spec.ts browser/employer.spec.ts browser/lock-batch.spec.ts browser/fystack-funding.spec.ts
```

## Residual Risks
- Legacy batches without `orgId` are treated as belonging to the primary demo organization until rewritten by a mutation.
- Dashboard treasury summary performs an adapter read that may reflect live Sandbox/Testnet state when configured in `live` mode.
