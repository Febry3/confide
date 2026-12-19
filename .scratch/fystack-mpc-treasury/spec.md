# Spec: Fystack MPC Treasury Custody & Live Stellar Testnet Readiness

**Status:** ready-for-agent
**Labels:** enhancement, ready-for-agent
**Tracker Path:** `.scratch/fystack-mpc-treasury/spec.md`

## Problem Statement

Compliant Confidential B2B Payroll & Vendor Escrow already satisfies the core *Build your Bridge* Stellar hackathon workflow (AI Auditor, Reflector Oracle FX pricing, Trustless Work Escrow, ZK on Soroban, and Passkey Smart Wallets), but three gaps prevent the project from winning both *Build your Bridge* and the *Stellar Payments with Fystack & Gaian* track with full live Stellar Testnet credibility:

1. **Single-Key Employer Treasury Risk & Missing Track-2 Integration:** Corporate payroll funding currently relies on a single hot Stellar keypair rather than enterprise MPC custody, and neither Fystack nor Gaian is integrated—making the project ineligible for the *Stellar Payments with Fystack & Gaian* challenge.
2. **Incomplete Treasury Reserve Verification:** The pre-funding Solvency / Reserve Check verifies that batch funding matches 100% of the sum of approved Payout Leaves, but does not verify that the company's actual Stellar USDC treasury holds sufficient balance and an active USDC trustline before locking a Trustless Work Escrow.
3. **Live Testnet Web Signing Defect & Workspace Residue:** In live Stellar Testnet mode, the web Soroban verifier adapter invokes `verify_claim` without signing the source fee-payer transaction (causing live RPC submissions from the web app to fail even though the CLI verification script succeeds), an unused Gaian SDK dependency was accidentally added during brainstorming, and operators lack a single step-by-step guide for activating all free Stellar Testnet credentials (Fystack Sandbox, Trustless Work Devnet, OpenZeppelin Relayer Channels for Passkey Smart Wallets, and Reflector Pulse).

## Solution

Integrate **Fystack MPC Treasury Custody** upstream on the Employer Dashboard—paired cleanly with the existing **Trustless Work Escrow**, **Reflector Oracle**, **ZK Payroll Verifier Contract**, and **Passkey Smart Wallet** (+ **OpenZeppelin Relayer**) layers—while fixing live Testnet claim signing and cleaning up the workspace:

1. **Clean Workspace & Live Soroban Claim Signing Fix:** Remove the unused Gaian package from the workspace, fix the live Soroban verifier adapter so `verify_claim` signs transactions with the configured Testnet fee-payer, and establish canonical terminology for Fystack MPC Treasury and OpenZeppelin Relayer in the domain glossary.
2. **Fystack MPC Treasury Custody & Live Reserve Solvency Check:** Introduce a strictly Sandbox/Testnet-guarded Fystack configuration and swappable MPC Treasury Adapter (`stub` for deterministic E2E testing, `live` via the official Fystack SDK in Sandbox mode for Stellar Testnet XLM and USDC). Finance Managers can provision or inspect the company's Stellar MPC Treasury wallet (Stellar address, XLM gas balance, USDC balance, and USDC trustline status) and must pass both `sum(Payout Leaves) === fundingTotal` and `mpcUsdcBalance >= fundingTotal` before locking a batch.
3. **Idempotent Lump-Sum MPC Funding Into Trustless Work Escrow:** When the Finance Manager clicks Lock Batch Escrow, the backend triggers a single aggregate, idempotent Fystack MPC transfer (`X-Idempotency-Key` scoped to the batch ID) for the exact batch USDC total into the Trustless Work Escrow, surfaces Fystack's policy approval and execution lifecycle (`PENDING_APPROVAL`, `QUEUED`, `PROCESSING`, `EXECUTED`, `FAILED`, `CANCELLED`), and links directly to the Stellar Testnet Explorer transaction. Because Fystack only ever sees the aggregate lump-sum transfer, zero individual salaries, contractor identities, or Claim Credentials leak to the custody layer—and the AI Auditor remains strictly read-only.
4. **Dual-Track Free Testnet Activation & Demo Readiness:** Document the clear separation of concerns across every layer (**Fystack Corporate MPC Treasury -> Reflector Oracle FX -> Trustless Work Per-Batch Escrow -> ZK Payroll Verifier Contract -> Passkey Smart Wallet + OpenZeppelin Relayer**), provide copy-pasteable free Testnet onboarding steps for every service, and add an optional live Fystack Sandbox smoke check.

## User Stories

### Workspace Hygiene & Live Soroban Claim Verification

1. As a repository maintainer, I want unused exploratory dependencies removed from the workspace manifest and lockfile, so that the project ships with clean, intentional dependencies only.
2. As a contractor claiming a payout on live Stellar Testnet through the web Claim Portal, I want the backend Soroban verifier adapter to sign the fee-payer transaction envelope before submitting `verify_claim`, so that valid Groth16 proofs succeed on live Stellar Testnet RPC rather than failing with an unsigned transaction error.
3. As a developer or autonomous coding agent reading the domain glossary, I want canonical definitions for Fystack MPC Treasury and OpenZeppelin Relayer, so that all specs, UI copy, and code use consistent ubiquitous language.

### Fystack MPC Treasury Configuration & Testnet-Only Guard

4. As a platform operator, I want a dedicated sectioned configuration block for Fystack supporting `stub` and `live` adapter modes alongside `process.env` overrides, so that deterministic tests run offline while live Testnet demos use real Fystack Sandbox credentials.
5. As a security-conscious developer, I want the typed Zod configuration loader to strictly require the Fystack Sandbox environment and reject Production environment values or URLs at runtime, so that no transaction can ever target Stellar Mainnet or live customer funds.
6. As a platform operator, I want clear validation errors when `live` Fystack mode is enabled without required Sandbox API credentials or wallet/asset identifiers, so that misconfiguration fails fast with actionable guidance.
7. As a repository maintainer, I want all Fystack API keys and secrets kept strictly inside gitignored local configuration or environment variables and never exposed to browser bundles or client API responses, so that treasury credentials cannot leak.

### Employer MPC Treasury Provisioning & Solvency Reserve Check

8. As a Finance Manager, I want to view my company's connected Fystack MPC Treasury wallet inside the Employer Dashboard before locking a payroll batch, so that I know which enterprise MPC wallet is funding the disbursement.
9. As a Finance Manager, I want to provision a new Stellar Testnet MPC Treasury wallet through Fystack if none is configured yet, so that I can set up enterprise custody without managing raw seed phrases.
10. As a Finance Manager, I want to see the MPC Treasury's Stellar Testnet `G...` address, XLM balance (for network fees/reserves), USDC balance (in human-readable USDC and exact integer Stroops), and USDC trustline readiness status, so that I can confirm the treasury is operationally ready.
11. As a Finance Manager, I want the Solvency / Reserve Check to verify both that the batch total equals 100% of the sum of approved Payout Leaves and that the Fystack MPC Treasury USDC balance covers 100% of the batch total, so that underfunded payroll runs are caught before any on-chain contract call is attempted.
12. As a Finance Manager, I want a clear blocking error with the exact USDC shortfall whenever the MPC Treasury balance is lower than the required batch total or the USDC trustline is inactive, so that I know how much Testnet USDC to fund (or which trustline to enable) before retrying.
13. As a Finance Manager, I want to refresh the MPC Treasury balance on demand in the Employer Dashboard after funding the wallet via Friendbot or Circle Testnet Faucet, so that the solvency check updates immediately without reloading the entire batch.

### Idempotent MPC Batch Funding & Approval Lifecycle

14. As a Finance Manager, I want clicking Lock Batch Escrow to initiate a single lump-sum USDC transfer from my Fystack MPC Treasury to fund the Trustless Work Escrow, so that company payroll funds move under MPC threshold security rather than a single hot private key.
15. As a Finance Manager, I want every Fystack batch funding withdrawal to attach a deterministic `X-Idempotency-Key` tied to the batch ID, so that network retries or duplicate submissions can never double-fund or double-debit the corporate treasury.
16. As a Finance Manager, I want to see the Fystack withdrawal ID, idempotency reference, and real-time policy approval and execution lifecycle status (`PENDING_APPROVAL`, `QUEUED`, `PROCESSING`, `EXECUTED`, `FAILED`, `CANCELLED`), so that finance approvers can track custody sign-off transparently.
17. As a Finance Manager, I want to refresh or poll a pending Fystack transfer status until it reaches a terminal state, so that multi-approver MPC policies work cleanly without timing out the UI.
18. As a Finance Manager, I want the batch lock response and Employer Dashboard to display both the Fystack MPC funding transfer details (including Stellar Testnet Explorer link once executed) and the Trustless Work Escrow + Soroban Merkle Root commitment details, so that I have a complete end-to-end audit trail.
19. As a Finance Manager, I want a failed or cancelled Fystack MPC transfer to leave the batch unlocked and surface a clear, actionable error without committing a Merkle Root on Soroban, so that unbacked claim links are never issued.

### Confidentiality, Non-Custodial AI & Privacy Preservation

20. As a compliance officer, I want Fystack MPC Treasury API calls to receive only the single aggregate batch USDC total, destination address, and opaque batch reference—never individual contractor names, individual salaries, Merkle leaves, or Claim Credentials—so that ZK payroll confidentiality remains 100% intact.
21. As a compliance officer, I want the AI Auditor to remain strictly read/analyze-only with zero access to Fystack credentials or withdrawal endpoints, so that AI can never initiate custody transfers or sign transactions.
22. As a Contractor / Vendor, I want my Private Claim Link, Passkey Smart Wallet onboarding (fee-sponsored via OpenZeppelin Relayer), client-side Groth16 Proof generation, and anti-replay `nullifierHash` verification to continue working identically with zero employer-to-contractor wallet linkage, so that adding Fystack custody never weakens recipient privacy.

### Dual-Track Documentation & Free Testnet Demo Readiness

23. As a hackathon judge evaluating *Build your Bridge* and *Stellar Payments with Fystack & Gaian*, I want the landing page and README to clearly articulate the non-overlapping role of every integrated tool (**Fystack MPC Treasury**, **Reflector Oracle**, **Trustless Work Escrow**, **ZK on Soroban**, **Passkey Smart Wallets**, and **OpenZeppelin Relayer**), so that the architectural value of each integration is immediately obvious.
24. As a hackathon judge or developer reproducing the demo, I want step-by-step instructions for obtaining free Stellar Testnet credentials for Fystack Sandbox, Trustless Work Devnet, and OpenZeppelin Relayer Channels (plus Friendbot XLM and Circle Testnet USDC), so that the entire live stack can be run at zero cost.
25. As a developer with Fystack Sandbox credentials, I want an optional non-destructive live Sandbox smoke-test command that validates MPC wallet lookup/creation and balance inspection on Stellar Testnet, so that I can record verifiable Testnet evidence before demo submission.

## Implementation Decisions

### Architectural Layering & Non-Overlapping Responsibilities

- **Corporate Treasury vs. Per-Batch Escrow Separation:** Fystack operates strictly upstream as the company's operating XLM/USDC MPC custody wallet (policy approvals, address screening, USDC trustline management, reserve verification, and lump-sum batch funding). Trustless Work remains the dedicated per-batch non-custodial escrow vault that ring-fences approved payroll obligations for contractors until valid Groth16 proofs verify on the ZK Payroll Verifier Contract.
- **Zero Privacy Regression:** The Fystack Treasury Adapter accepts only aggregate batch metadata (`batchId`, `totalStroops`, destination address, optional memo) and never receives line-item payout rows, recipient labels, or claim secrets.
- **Exact Financial Arithmetic:** All Fystack USDC treasury balances and withdrawal totals are represented and compared in exact integer Stroops (`bigint` internally, validated integer strings at JSON boundaries, converted to formatted decimal strings only at the Fystack SDK/HTTP boundary).

### Typed Configuration & Testnet-Only Enforcement

- **Fystack Configuration Section:** Extend the single Zod-validated configuration module with a `fystack` object (`adapterMode`, `environment`, `apiUrl`, `apiKey`, `apiSecret`, `workspaceId`, `walletId`, `usdcAssetId`, `xlmAssetId`) with `process.env` overrides and matching placeholders in the example `.ini` template.
- **Strict Sandbox Guard:** The Zod schema restricts `fystack.environment` to the literal `"sandbox"` and rejects any production host or environment string at runtime, upholding the repository's strict Stellar Testnet-only policy.
- **Public Config Projection:** The public client configuration endpoint exposes only non-sensitive Fystack status metadata (such as `fystackAdapterMode` and whether a treasury wallet is configured), never `apiKey` or `apiSecret`.

### Port-Based Fystack MPC Treasury Adapter

- **Narrow Adapter Interface:** Introduce a `FystackTreasuryAdapter` port with methods for fetching treasury wallet status (address, XLM/USDC balances in Stroops, trustline readiness), provisioning a Stellar MPC wallet, creating an idempotent lump-sum USDC withdrawal (`X-Idempotency-Key`), and polling withdrawal status.
- **Stub Mode (Default for CI & Deterministic E2E):** Provides a deterministic Stellar Testnet `G...` MPC treasury wallet with configurable/seeded XLM and USDC balances (and deterministic test triggers for insufficient balance, inactive trustline, or pending/failed approval states) persisted in the local store so browser and API E2E tests are 100% repeatable without third-party network calls.
- **Live Sandbox Mode:** Uses the official Fystack TypeScript SDK configured exclusively for Sandbox (`Environment.Sandbox`) targeting Stellar Testnet XLM and USDC, mapping Fystack's decimal balances to exact integer Stroops and forwarding `X-Idempotency-Key` on every withdrawal request.

### Fystack Transfer Lifecycle Schema

- **Explicit Discriminated Statuses** *(modeled from Fystack API withdrawal lifecycle)*:

```ts
type FystackTransferStatus =
  | "PENDING_APPROVAL"
  | "QUEUED"
  | "FUNDING_GAS"
  | "PROCESSING"
  | "EXECUTED"
  | "FAILED"
  | "CANCELLED";
```

- **Backend API Contracts:**
  - Treasury read/provision endpoint returning validated wallet summary (`adapter`, `walletId`, `stellarAddress`, `xlmBalanceStroops`, `usdcBalanceStroops`, `usdcBalance`, `usdcTrustlineActive`, `network: "testnet"`).
  - Solvency check response extended to include treasury coverage check (`treasurySufficient`, `treasuryUsdcStroops`, `shortfallStroops`) alongside the existing 100% Payout Leaf sum invariant.
  - Batch lock orchestration runs Fystack lump-sum funding before committing the Merkle Root on Soroban, storing the Fystack transfer record (`transferId`, `idempotencyKey`, `status`, `amountStroops`, `txHash`, `explorerUrl`) on the batch and exposing a transfer status refresh endpoint for polling pending approvals.
- **Live Soroban Verifier Signing Fix:** Update the live Soroban verifier adapter so `verify_claim` signs its prepared transaction with the configured Testnet deployer/fee-payer keypair, matching the verified Testnet demonstration flow.

## Testing Decisions

- **Behavior-First Testing Principle:** Tests assert only externally observable behavior through HTTP responses, persisted store invariants, and browser UI workflows—never mocking internal helper functions or asserting private adapter internals.
- **Application Workflow Seam (Primary — Playwright API + Browser E2E):**
  - Prior art: existing Playwright API tests (`audit`, `fx`, `batches`, `claims`) and browser E2E journeys (`employer`, `fx`, `lock-batch`, `claim`).
  - API tests cover treasury wallet read/create, solvency rejection when MPC USDC balance is insufficient or trustline is inactive, idempotent batch funding (`X-Idempotency-Key` replay safety), transfer status polling, failure handling (batch remains uncommitted if Fystack transfer fails), and verification that Fystack funding payloads contain zero salary/secret leakage.
  - Browser E2E tests cover the full Employer Dashboard journey (AI audit -> Reflector FX + Fystack MPC Treasury Solvency Check -> Fystack-funded Lock Batch Escrow displaying transfer lifecycle & explorer link -> Contractor Private Claim with real client-side Groth16 proof).
- **Configuration & Live-Adapter Boundary Seam (Secondary):**
  - Verifies Zod rejection of non-sandbox Fystack settings and non-testnet Stellar settings.
  - Verifies that live Soroban `verify_claim` invocation signs with the configured fee-payer keypair and that all existing SDK, Soroban contract, and Playwright tests remain green.

## Out of Scope

- **Gaian Network Integration:** Gaian local QR/bank off-ramp integration is intentionally out of scope for this milestone (only one of Fystack or Gaian is required for the challenge, and Fystack aligns cleanly with global B2B CLP/TRY/IDR payroll and Passkey Smart Wallets).
- **Replacing Trustless Work With a Custom USDC Escrow Contract:** Trustless Work remains the designated non-custodial escrow layer to retain all 4/4 *Build your Bridge* ecosystem tools.
- **Stellar Mainnet / Production Custody:** Production Fystack workspaces, Mainnet XLM/USDC transfers, and multi-party production trusted setup ceremonies are strictly excluded.
- **Automated Live Third-Party Credential Tests in CI:** Live Fystack Sandbox, live Trustless Work Devnet, and live OpenZeppelin Relayer calls require external account credentials and are verified via optional manual smoke runs rather than headless CI.

## Further Notes

- All four *Build your Bridge* tools (ZK on Soroban, Reflector Oracle, Trustless Work, Passkey Kit + OpenZeppelin Relayer Channels) plus Fystack Sandbox are free to use on Stellar Testnet.
- This spec supersedes the earlier brainstorming draft ticket in the previous feature tracker; agents should execute the tickets published under `.scratch/fystack-mpc-treasury/issues/` in dependency order and write a matching fix record under `.scratch/fystack-mpc-treasury/fixes/` for each completed ticket.
