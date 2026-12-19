# E2E Verification Suite (`e2e/`)

Playwright end-to-end test suite for **Compliant Confidential B2B Payroll & Vendor Escrow** covering both:

- **Backend HTTP E2E:** Playwright `APIRequestContext` (`request`) tests exercising real Next.js API routes (AI Auditor intake, deterministic validation, Reflector FX pricing, solvency checks, batch lock/Merkle commit, claim verification).
- **Frontend Browser E2E:** Playwright browser journeys exercising the Employer Dashboard and Contractor Claim Portal via stable ARIA roles and labels, including real client-side `snarkjs` Groth16 proof generation.

## Structure

- `playwright.config.ts` — Playwright runner config (port 3100, API + browser projects, stub external adapters for deterministic runs).
- `api/` — Backend HTTP E2E specs:
  - `audit.spec.ts` — CSV intake, deterministic anomaly codes, gating, error validation.
  - `invoices.spec.ts` — PDF/image extraction, line-item mismatch, cross-document duplicates.
  - `fx.spec.ts` — Reflector stub quotes, exact stroops math, stale/unavailable blocking, solvency 422.
  - `fystack-config.spec.ts` — Fystack Sandbox-only and Stellar Testnet Zod config guards.
  - `fystack-treasury.spec.ts` — MPC treasury provisioning/refresh, combined solvency, exact shortfall, trustline blocking.
  - `fystack-funding.spec.ts` — idempotent aggregate batch funding, lifecycle polling, failed/cancelled abort, privacy/AI isolation.
  - `fystack-smoke-script.spec.ts` — optional smoke script fails clearly without Sandbox credentials and rejects production.
  - `live-soroban-signing.spec.ts` — live `verify_claim` signs with the configured Testnet fee-payer.
  - `batches.spec.ts` — escrow lock, Merkle root commitment, private claim link generation, non-leakage.
  - `claims.spec.ts` — real Groth16 proof claim, replay rejection, recipient/amount tampering, secret exclusion.
- `browser/` — Frontend browser E2E specs:
  - `employer.spec.ts` — sample Q4 CSV upload, one-click KYC resolution, duplicate removal, approval gating.
  - `invoices.spec.ts` — PDF mismatch inline correction, PNG/PDF KYC resolution.
  - `fx.spec.ts` — FX quote table, total USDC/stroops, solvency badge, stale/unavailable locking block.
  - `lock-batch.spec.ts` — Lock Batch Escrow UI, explorer links, copyable claim links.
  - `treasury.spec.ts` — Fystack MPC Treasury panel provisioning, balances/trustline badge, refresh, reserve blocking.
  - `fystack-funding.spec.ts` — pending Fystack approval refresh button and failed-transfer abort UI.
  - `claim.spec.ts` — invalid token error, fresh incognito claim link claim with Passkey stub wallet, browser Groth16 proof, ZK Proof Inspector, payout confirmation, replay "Already claimed".
- `fixtures/` — Shared test data (`sample_payroll_q4.csv`, PDF/PNG builders, helper functions).

## Run

```bash
# Build circuit artifacts first if circom/build does not exist:
pnpm zk:build

pnpm --filter @payroll/e2e exec playwright test
pnpm --filter @payroll/e2e exec playwright test --project=api
pnpm --filter @payroll/e2e exec playwright test --project=browser
```

The harness runs against an isolated file-backed embedded `pglite` database under gitignored `e2e/.data/` by default (fresh per test run, migrations auto-applied), or targets an explicit `DATABASE_URL` PostgreSQL database (for example `confide_payroll_test`) via `pg` when provided. External boundaries are swapped via environment overrides (`AI_PROVIDER=stub`, `*_ADAPTER_MODE=stub`) in `playwright.config.ts`.
