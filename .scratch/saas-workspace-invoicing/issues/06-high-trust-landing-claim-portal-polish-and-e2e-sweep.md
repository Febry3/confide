# 06: High-Trust Landing Page, Live Contract Trust Strip & Contractor Claim Portal Polish

**What to build:** Elevate external user and judge trust across every public entry point and perform the final full-stack verification sweep: upgrade `/` with institutional fintech polish (`lucide-react` icons, a live verifiable On-Chain Contract Trust Strip reading the deployed Stellar Testnet Verifier and Escrow Contract IDs from runtime config with direct Stellar Expert links, a plain-English Custody & Zero-Leak Guarantee card, and `Sign In` / `Open Workspace` CTAs), enhance `/claim/[token]` with an **"Escrow Verified · Funds Locked on Stellar"** trust header and plain-English zero-crypto contractor reassurance (preserving 100% of existing E2E selectors and the ZK Proof Inspector), and add/run a comprehensive end-to-end SaaS workspace Playwright verification sweep across all new and legacy journeys.

**Blocked by:** `01: Signed-Cookie Auth, Multi-Organization Workspace & App Shell`, `05: Public-vs-Private ZK Privacy Explorer, MPC Treasury Console & Org Policy Settings`

**Status:** ready-for-agent

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/saas-workspace-invoicing/fixes/06-high-trust-landing-claim-portal-polish-and-e2e-sweep.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [ ] The landing page (`/`) uses the refined institutional fintech design system with `lucide-react` icons (replacing raw 2-letter text boxes), displays a live On-Chain Contract Trust Strip populated from `/api/config` linking directly to Stellar Expert for the deployed Testnet Verifier and Escrow contracts, highlights the plain-English Custody & Zero-Leak Guarantee, and offers clear `Sign In` (`/login`) and `Open Workspace` (`/dashboard`) CTAs.
- [ ] The Contractor Claim Portal (`/claim/[token]`) displays an **"Escrow Verified · Funds Locked on Stellar"** trust banner with clickable Stellar Explorer escrow proof, bank-grade USDC payout presentation, and plain-English zero-crypto reassurance (*no browser extension, no seed phrase, $0 gas fees, unlinkable fresh Passkey Smart Wallet*), while keeping every existing button label, heading, `data-testid`, and `main[data-ready="true"]` contract intact.
- [ ] An end-to-end SaaS Playwright browser test suite verifies the full hackathon journey from `/` → `/login` (1-click Demo Workspace) → `/dashboard` → `/dashboard/invoices` (AI + manual invoice & email) → `/employer` (audit, FX, MPC solvency, lock) → `/dashboard/batches/[batchId]` (claim email dispatch & compliance attestation) → `/dashboard/emails` (rendered contractor email → `/claim/[token]` Passkey + real client-side Groth16 claim) → `/dashboard/privacy` (Public vs. Private split) → `/dashboard/treasury` → `/dashboard/settings` → Sign Out.
- [ ] `pnpm --filter @payroll/web typecheck`, `pnpm --filter @payroll/web build`, and the entire Playwright API + browser E2E suite (all legacy specs + all new SaaS specs) pass cleanly with zero errors or regressions.
