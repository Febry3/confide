# Fix Record 05: Public-vs-Private ZK Privacy Explorer, MPC Treasury Console & Org Settings

- **Ticket:** `.scratch/saas-workspace-invoicing/issues/05-privacy-explorer-mpc-treasury-console-and-org-settings.md`
- **Completed:** 2026-12-20

## Problem
On-chain confidentiality was invisible to Finance Managers and judges, there was no dedicated Fystack MPC Treasury custody console or aggregate funding transfer ledger, and organization profile / policy-cap governance had no persistent settings surface or payroll audit integration.

## Fix
- Added `/dashboard/privacy` and its org-scoped API with side-by-side **Public Stellar Blockchain** vs. **Private Organization Vault** panes, batch selector, live Redact/Reveal toggle, `0 bytes of salary/PII leaked` verification badge, clickable Stellar Expert escrow/verifier contract and transaction links, Zero-PII Compliance Attestation export, and the 6-layer custody & cryptographic invariants matrix.
- Computed spent nullifier hashes from real claim state for the public pane while keeping recipient labels, invoice IDs, individual USDC payouts, and KYC flags strictly inside the private pane; recorded a `PRIVACY_EXPLORER_VIEWED` audit event that completes the Guided Demo Checklist.
- Added `/dashboard/treasury` and its API with Fystack MPC Treasury wallet provisioning/refresh, Stellar address, XLM/USDC balances in bank-grade + exact Stroops notation, USDC trustline badge, and the Aggregate Lump-Sum Funding Transfer Ledger (`transferId`, `X-Idempotency-Key`, aggregate amount, status, Stellar Explorer link).
- Added `/dashboard/settings` with editable organization name/legal entity/tax/address/default AI policy cap USD via `PATCH /api/orgs/active`, Compliance Audit Log recording, separation-of-duties governance roles (*Finance Admin*, *MPC Approver*, *Compliance Auditor*), full audit log viewer, and sidebar Sign Out.
- Synced the active organization's default AI policy cap into `/api/audit` and `/api/batches/lock` so `/employer` audit rows automatically emit `CAP_EXCEEDED` warnings against the organization policy.

## Evidence
- `pnpm --filter @payroll/web typecheck` and `pnpm --filter @payroll/e2e typecheck` pass with zero errors.
- `e2e/api/privacy-treasury-settings.spec.ts` (3 tests): zero-leak public/private boundary with real claimed nullifier, 6-layer matrix, treasury wallet + transfer ledger, org metadata/cap persistence, audit log event, and `CAP_EXCEEDED` enforcement pass.
- `e2e/browser/privacy-treasury-settings.spec.ts` (3 tests): Privacy Explorer Redact/Reveal journey with zero private data before reveal + checklist update, treasury provision + ledger verification, and settings save -> sidebar update -> `/employer` policy-cap warning -> sign out pass.
- Regression specs `api/audit.spec.ts`, `api/fystack-treasury.spec.ts`, `browser/treasury.spec.ts`, `browser/employer.spec.ts`, and `browser/dashboard.spec.ts` pass.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/e2e typecheck
pnpm --filter @payroll/e2e exec playwright test api/privacy-treasury-settings.spec.ts browser/privacy-treasury-settings.spec.ts api/audit.spec.ts api/fystack-treasury.spec.ts browser/treasury.spec.ts browser/employer.spec.ts browser/dashboard.spec.ts
```

## Residual Risks
- Runtime contract links read `stellar.verifier_contract_id` and `stellar.escrow_contract_id` from configuration; if a deployment leaves those blank, only batch-level transaction explorer links remain active.
- Treasury wallet reads in live mode depend on Fystack Sandbox API availability and fall back to a null wallet state in the console if unreachable.
