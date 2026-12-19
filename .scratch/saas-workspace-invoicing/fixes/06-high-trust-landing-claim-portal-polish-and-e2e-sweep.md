# Fix Record 06: High-Trust Landing Page, Live Contract Trust Strip & Contractor Claim Portal Polish

- **Ticket:** `.scratch/saas-workspace-invoicing/issues/06-high-trust-landing-claim-portal-polish-and-e2e-sweep.md`
- **Completed:** 2026-12-20

## Problem
The public landing page and contractor Claim Portal still used prototype-level visuals (raw 2-letter feature boxes, no live contract verification links, no plain-English custody guarantees, and no escrow trust reassurance), and there was no single end-to-end sweep covering the full SaaS workspace journey across all six tickets.

## Fix
- Upgraded `/` with the refined institutional fintech design: `lucide-react` iconography across all capability cards, a live **On-Chain Contract Trust Strip** fetching `/api/config` and linking directly to Stellar Expert Testnet for the runtime-configured ZK Payroll Verifier and Trustless Work Escrow contracts, a **Custody & Zero-Leak Guarantee** card, and clear `Sign In` (`/login`) and `Open Workspace` (`/dashboard`) CTAs.
- Upgraded `/claim/[token]` with an **"Escrow Verified · Funds Locked on Stellar"** trust banner + clickable Stellar Explorer escrow proof, bank-grade USDC headline with exact 7-decimal/Stroops settlement metadata, and plain-English zero-crypto reassurance (no browser extension, no seed phrase, $0 gas fees, unlinkable fresh Passkey Smart Wallet) while preserving all existing headings, button labels, `data-testid`s, `aria-label`s, and `main[data-ready="true"]`.
- Added `e2e/browser/landing-claim-trust.spec.ts` and a comprehensive `e2e/browser/saas-journey.spec.ts` covering `/` → `/login` demo workspace → `/dashboard` → `/dashboard/invoices` (AI + manual invoice & email) → `/employer` (Studio import, audit, FX, MPC solvency, lock) → `/dashboard/batches/[batchId]` (claim email dispatch + compliance attestation download) → `/dashboard/emails` (rendered contractor email CTA → `/claim/[token]` real Passkey + client-side Groth16 claim) → `/dashboard/privacy` → `/dashboard/treasury` → `/dashboard/settings` → Sign Out.

## Evidence
- `pnpm --filter @payroll/web typecheck` — passes with zero errors.
- `pnpm --filter @payroll/web build` — production build succeeds for all 57 routes.
- `pnpm --filter @payroll/e2e test` — **97/97 tests passed** (65 API + 32 browser), including all legacy specs and all new SaaS specs.
- `e2e/browser/landing-claim-trust.spec.ts` (2 tests) verifies live runtime contract links, lucide icons, custody guarantee, CTAs, trust banner, bank-grade payout, zero-crypto reassurance, and public access without login.
- `e2e/browser/saas-journey.spec.ts` verifies the complete end-to-end hackathon journey including a real browser Groth16 proof claim.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/web build
pnpm --filter @payroll/e2e test
```

## Residual Risks
- The On-Chain Contract Trust Strip renders clickable Stellar Expert contract links only when `stellar.verifier_contract_id` and `stellar.escrow_contract_id` are configured in runtime config; otherwise it shows a clear unconfigured state while batch-level transaction proof links remain available.
- Full E2E suite expects port 3100 to be free before Playwright starts its own dev server.
