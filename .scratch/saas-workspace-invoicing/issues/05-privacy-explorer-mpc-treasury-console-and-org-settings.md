# 05: Public-vs-Private ZK Privacy Explorer, MPC Treasury Console & Org Policy Settings

**What to build:** Deliver Confide's flagship visual proof of zero-knowledge confidentiality alongside dedicated enterprise treasury and governance consoles: build `/dashboard/privacy` with an interactive per-batch **Public Stellar Blockchain vs. Private Organization Vault** split-screen diff (live Redact / Reveal toggle, `0 bytes of salary/PII leaked` verification badge, clickable live Stellar Testnet contract links, and a 6-layer custody & cryptographic invariants matrix), build `/dashboard/treasury` (dedicated Fystack MPC Treasury corporate custody console + Aggregate Lump-Sum Funding Transfer Ledger across batches), and build `/dashboard/settings` (editable organization profile and default AI policy cap USD automatically synced into `/employer`, separation-of-duties team governance roles, full Compliance Audit Log viewer, and Sign Out).

**Blocked by:** `02: Executive Dashboard, Persistent Batch Ledger & Compliance Audit Log`

**Status:** ready-for-agent

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/saas-workspace-invoicing/fixes/05-privacy-explorer-mpc-treasury-console-and-org-settings.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [ ] `/dashboard/privacy` lets Finance Managers or judges select any committed organization batch and inspect a side-by-side comparison: the **Public Stellar Blockchain** pane displays only aggregate USDC lump sum, 32-byte `merkleRoot`, `escrowContractId`, `verifierContractId`, spent `nullifierHash`es, and 256-byte Groth16 Proof metadata with a `0 bytes of salary/PII leaked` badge and live Stellar Expert links, while the **Private Organization Vault** pane shows off-chain recipients, individual payouts, KYC flag = 1, and invoice IDs with a working Redact / Reveal toggle and Compliance Attestation JSON export.
- [ ] `/dashboard/privacy` displays the 6-layer non-overlapping custody and cryptographic invariants matrix (Fystack MPC Treasury, Reflector Oracle, Trustless Work Escrow, ZK Payroll Verifier Contract, Passkey Smart Wallet, and OpenZeppelin Relayer).
- [ ] `/dashboard/treasury` provides a dedicated Fystack MPC Treasury console (provision/refresh wallet, Stellar address, XLM & USDC balances in bank-grade currency + Stroops, USDC trustline badge) plus an Aggregate Lump-Sum Funding Transfer Ledger listing every batch funding transfer (`transferId`, `X-Idempotency-Key`, amount, status, and Stellar Explorer link).
- [ ] `/dashboard/settings` allows updating the active organization's name, legal entity metadata, and default AI policy cap USD (persisted via `PATCH /api/orgs/active`, logged in the Compliance Audit Log, and automatically applied as the default policy cap on `/employer`), displays separation-of-duties team roles (*Finance Admin*, *MPC Approver*, *Compliance Auditor*), renders the full organization Compliance Audit Log, and provides Sign Out.
- [ ] Playwright API and browser tests verify the Privacy Explorer Redact/Reveal toggle and zero-leak boundary, the MPC Treasury Funding Ledger, and updating the organization policy cap in `/dashboard/settings` reflected on `/employer`, while `tsc --noEmit` and existing E2E tests pass with zero regressions.
