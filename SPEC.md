# Spec: Compliant Confidential B2B Payroll & Vendor Escrow

**Status:** ready-for-agent
**Labels:** enhancement, ready-for-agent
**Tracker Path:** `.scratch/compliant-confidential-payroll/spec.md`

## Problem Statement

Companies paying global contractors, remote employees, and vendors in stablecoins on a public blockchain face three compounding blockers:

1. **Public Salary & Commercial Leakage:** Standard on-chain payroll and vendor escrow flows expose individual salaries, contractor rates, treasury totals per recipient, and recipient wallet graphs on the public ledger—leaking sensitive HR and commercial data to competitors, coworkers, and the public.
2. **Compliance vs. Privacy Trade-off:** Privacy-preserving payout tools that behave like unregulated mixers are unusable by legitimate businesses that must enforce KYC and sanctions compliance before disbursing funds.
3. **Operational & Onboarding Friction:** Finance managers manually reconcile messy multi-currency vendor invoices (PDFs/images) and payroll CSVs across currencies like CLP, TRY, and IDR—risking duplicate payouts, math errors, FX discrepancies, and missing KYC—while global contractors struggle with crypto wallets, browser extensions, and seed phrases just to claim their pay.

## Solution

Compliant Confidential B2B Payroll & Vendor Escrow is a Stellar-based B2B payment and non-custodial escrow platform that lets finance teams pay global contractors and vendors in USDC confidentially while mathematically enforcing KYC compliance on-chain and eliminating crypto wallet friction for recipients:

1. **AI-Accelerated Intake with Deterministic Auditing:** Finance managers upload raw vendor invoices (PDFs or images) or multi-currency payroll spreadsheets (CSVs). A structured-output AI auditor extracts payout records and flags anomalies (duplicate invoices, math mismatches, missing KYC, or policy cap violations), backed by deterministic server-side validation so the finance manager can review, resolve issues in one click, and approve a clean batch without ever giving AI access to keys or transaction signing.
2. **Live FX Pricing & Solvency Verification:** The platform queries live Reflector Oracle price feeds on Stellar to convert local-currency obligations (e.g., CLP, TRY, IDR, USD) into exact USDC amounts with timestamp verification, and enforces a 100% solvency check ensuring batch escrow funding equals the exact sum of every approved payout leaf.
3. **Non-Custodial Escrow & Private Merkle Commitment:** Approved payouts are encoded into private Poseidon Merkle leaves containing per-recipient secrets, USDC amounts, KYC flags, and batch identifiers. The employer funds the total batch into a non-custodial Trustless Work USDC escrow and publishes only the Merkle root on Soroban—keeping individual salaries and recipient identities off-chain—then distributes private claim links to contractors.
4. **Seedless Passkey Onboarding & Zero-Knowledge Private Claim:** Each contractor opens their private claim link, authenticates with device biometrics (Face ID, Touch ID, or Windows Hello) via Passkey Smart Wallets to receive a fresh Stellar smart account with zero seed phrases, and generates a compact Groth16 zero-knowledge proof in their browser. The Soroban BN254 verifier contract confirms Merkle membership, verifies that the recipient's KYC flag is active, binds the recipient address and payout amount against front-running, records a one-time nullifier to prevent double-claiming, and triggers Trustless Work escrow release of USDC directly to the contractor's fresh wallet with no on-chain link to the employer's roster.
5. **Reusable ZK Compliance Tooling:** The prover utilities and Soroban verifier bindings are exposed as a clean internal builder SDK package so other Stellar developers can adopt compliant confidential disbursements.

## User Stories

### Employer Intake & AI Auditing

1. As a finance manager, I want to upload a multi-currency payroll CSV file in the employer workspace, so that I can prepare a batch of global contractor payouts without manual data entry.
2. As a finance manager, I want to upload a vendor invoice as a PDF or image file, so that I can turn unstructured billing documents into structured payout entries.
3. As a finance manager, I want the system to extract each recipient's name or identifier, KYC verification status, local currency, local amount, milestone description, and due date using strict structured output, so that every payout follows a consistent schema.
4. As a finance manager, I want the system to flag duplicate invoice IDs automatically, so that I do not accidentally pay the same invoice twice.
5. As a finance manager, I want the system to flag line-item math mismatches automatically, so that I catch arithmetic errors in vendor invoices or payroll sheets before locking funds.
6. As a finance manager, I want the system to flag missing tax or KYC metadata automatically, so that unverified recipients are blocked from confidential payout inclusion.
7. As a finance manager, I want the system to flag payouts exceeding configured company policy thresholds, so that unusually large disbursements require explicit review.
8. As a finance manager, I want every AI extraction to pass through deterministic server-side schema and math validation after LLM parsing, so that totals and duplicate checks are guaranteed accurate rather than relying solely on probabilistic model output.
9. As a finance manager, I want anomaly flags clearly categorized by severity (`warning` vs. `error`) with human-readable explanations, so that I know which issues must be fixed before proceeding and which only need confirmation.
10. As a finance manager, I want to review all extracted payout rows and anomalies in an interactive audit table, so that I can inspect every line item prior to batch approval.
11. As a finance manager, I want to resolve flagged rows inline or in one click (such as removing a duplicate row, correcting an amount, or updating verified KYC status), so that I can clean up a payroll batch quickly.
12. As a finance manager, I want the system to prevent batch approval while unresolved blocking (`error`) anomalies remain—especially missing KYC verification—so that non-compliant payouts can never enter the Merkle tree.
13. As a finance manager, I want a guarantee that the AI auditor never holds private keys or signs blockchain transactions, so that treasury custody remains strictly under my explicit approval.

### Live FX Pricing & Reserve Verification

14. As a finance manager, I want the system to query Reflector Oracle price feeds on Stellar Testnet for each payout's local currency (including CLP, TRY, IDR, and USD), so that obligations are priced using verifiable on-chain oracle data.
15. As a finance manager, I want to see the live conversion rate, exact calculated USDC payout per recipient, total batch USDC amount, and oracle price timestamp, so that I can verify quote freshness before funding escrow.
16. As a finance manager, I want local-currency amounts converted precisely into USDC stroops for on-chain settlement, so that rounding discrepancies cannot break escrow accounting.
17. As a finance manager, I want the system to verify that the total batch funding amount equals 100% of the sum of all individual approved payout leaves before locking funds, so that every contractor is guaranteed solvent disbursement.
18. As a finance manager, I want clear feedback if an oracle quote is unavailable or stale, so that I do not lock funds at an invalid exchange rate.

### Non-Custodial Escrow, Merkle Commitment & Claim Distribution

19. As a finance manager, I want the system to construct a private Merkle tree over all approved batch payouts where each leaf commits to a unique secret, USDC amount, KYC verification flag, and batch ID using Poseidon hashing, so that payout details remain private while being provably committed.
20. As a finance manager, I want to lock the total batch USDC amount into a non-custodial Trustless Work escrow on Stellar Testnet, so that funds are secured in smart contract escrow rather than held by a centralized intermediary.
21. As a finance manager, I want only the Merkle root (and batch metadata required for verification) published to the Soroban verifier contract, so that individual salaries, vendor rates, and recipient identities never appear on the public blockchain.
22. As a finance manager, I want to inspect the resulting Stellar Explorer transaction after locking a batch, so that I can verify the escrow funding and Merkle commitment while confirming individual payouts are hidden.
23. As a finance manager, I want the platform to generate a unique private claim link for each approved contractor containing their off-chain claim credential, so that I can distribute claim access securely without storing secrets on-chain.
24. As a finance manager, I want to view the funding and commitment status of my batch and easily copy individual contractor claim links, so that I can track distribution and verify batch readiness.

### Contractor Seedless Onboarding (Passkey Smart Wallets)

25. As a contractor, I want to open my private claim link in any modern browser (including a fresh or incognito window) without installing Freighter or any browser extension, so that I can claim my payout with zero crypto setup friction.
26. As a contractor, I want to register or sign in using my device biometrics (Face ID, Touch ID, or Windows Hello) via Passkey Smart Wallets, so that I never have to write down or manage a seed phrase.
27. As a contractor, I want Passkey authentication to provision or recover a fresh Stellar smart wallet address (`C...`), so that I can receive USDC into an unlinkable smart account I control.
28. As a contractor, I want to see my verified claim summary (payout amount in USDC and batch reference) once my private link is loaded, so that I know what I am about to claim before submitting a transaction.

### Zero-Knowledge Proof Generation & Private Claim

29. As a contractor, I want my browser to generate a compact 256-byte Groth16 zero-knowledge proof locally using my private claim credential, so that my secret never leaves my device or gets exposed on-chain.
30. As a contractor, I want the ZK proof to mathematically prove that my leaf belongs to the employer's published Merkle root, that my KYC verification flag equals 1, and that my nullifier is validly derived from my secret and batch ID, so that the contract can authorize my payout without learning my identity.
31. As a contractor, I want my fresh Passkey wallet address and exact payout amount bound as public inputs to the ZK proof, so that no observer or relayer can front-run my transaction and redirect my funds or alter the payout amount.
32. As a contractor, I want a ZK Proof Inspector in the claim UI showing the generated Groth16 proof payload, public inputs, and nullifier hash, so that I (and auditors or judges) can transparently verify what is being submitted on-chain.
33. As a contractor, I want to submit my proof with one action ("Generate ZK Proof & Claim") to the Soroban verifier contract on Stellar Testnet, so that verification and payout happen seamlessly.
34. As a contractor, I want the Soroban verifier contract to verify my Groth16 proof using Stellar Protocol 25 native BN254 host functions, record my nullifier in persistent storage, and trigger release of my exact USDC amount from the Trustless Work escrow directly into my Passkey smart wallet, so that I receive funds trustlessly and privately.
35. As a contractor, I want to see confirmation of my payout along with a link to the Stellar Explorer transaction, so that I can confirm my USDC arrived with no on-chain link to my employer's payroll roster.

### Security, Compliance & Anti-Replay Enforcement

36. As a compliance officer, I want the ZK circuit to reject proof generation and on-chain verification if a leaf's KYC verification flag is not strictly equal to 1, so that unverified parties can never claim funds from a confidential escrow.
37. As a finance manager, I want the Soroban verifier contract to reject any claim whose nullifier hash has already been recorded in persistent storage, so that a contractor cannot double-claim their payout.
38. As a contractor, I want the Soroban verifier contract to reject any transaction that modifies the recipient address or USDC amount relative to the proof's public inputs, so that my payout cannot be front-run in transit.
39. As a compliance officer, I want claims referencing an unknown Merkle root or invalid Merkle inclusion path to be rejected on-chain, so that unauthorized claims cannot drain escrow funds.
40. As an external observer inspecting the Stellar ledger, I should be unable to correlate an employer's batch funding transaction or roster with any individual contractor's fresh Passkey wallet payout, while still being able to verify that every release passed on-chain Groth16 compliance verification.

### Reusable Builder Tooling & Hackathon Readiness

41. As a Stellar ecosystem developer, I want the TypeScript Groth16 prover utilities, Merkle tree builder, and Soroban verifier bindings packaged as a clean reusable ZK Compliance SDK module, so that I can integrate KYC-gated confidential disbursements into my own Stellar application.
42. As a Stellar ecosystem developer, I want clear setup documentation, an architecture diagram, deployed Stellar Testnet contract IDs, and concrete SDK usage examples, so that I can reproduce the build and adopt the package quickly.
43. As a hackathon judge, I want a pre-built sample Q4 payroll CSV containing 3 contractors in CLP, TRY, and IDR with 1 intentional duplicate or missing-KYC anomaly, so that I can run the full 2-minute end-to-end demo on Stellar Testnet from AI audit through private Passkey ZK claim.

## Implementation Decisions

### Monorepo & Module Boundaries

- **Web Application Module:** Built with Next.js (App Router) and TypeScript, hosting two primary user workspaces—the Employer Dashboard (invoice/CSV upload, anomaly review, live Reflector FX quotes, solvency check, Trustless Work funding, and Merkle root commitment) and the Contractor Claim Portal (tokenized claim view, Passkey onboarding, client-side proof generation, ZK Proof Inspector, and claim submission)—alongside backend API routes for AI auditing and Reflector FX pricing.
- **ZK Compliance Builder SDK Module:** A standalone TypeScript package within the workspace exporting Merkle tree construction (Poseidon leaf encoding and inclusion path generation), claim credential serialization/parsing, browser-compatible `snarkjs` Groth16 proof generation and public-input formatting, and typed Soroban verifier client bindings for reuse by both the Web Application and external Stellar builders.
- **Payroll Compliance Circuit Module:** A Circom circuit compiled for Groth16 over the BN254 curve using `circom`, `snarkjs`, and the `stellar-zk` toolchain.
- **ZK Payroll Verifier Contract Module:** A Soroban Rust smart contract scaffolded with `stellar-zk`, leveraging Stellar Protocol 25 native BN254 host functions (targeting ~12M CPU instructions) to verify Groth16 proofs, maintain a persistent nullifier registry, and coordinate escrow disbursement.

### AI Auditor Architecture & Contract

- **Strict Non-Custodial AI Boundary:** The AI Auditor backend endpoint is strictly read/analyze-only; it never holds private keys, constructs signed XDR envelopes, or executes on-chain transactions.
- **Structured Extraction + Deterministic Post-Processing:** The audit endpoint uses Vercel AI SDK / OpenAI `generateObject` constrained by a strict Zod schema to parse uploaded CSVs, PDFs, or images into typed payout records, followed immediately by deterministic TypeScript post-processing that independently verifies arithmetic totals, detects duplicate invoice IDs across the batch, validates required KYC/tax fields, and checks configured policy payout caps.
- **Audited Payout Item Schema** *(sourced from the initial product specification)*:

```ts
interface AuditedPayoutItem {
  id: string;
  recipientLabel: string;
  localCurrency: string;
  localAmount: number;
  kycVerified: boolean;
  milestone: string;
  anomalies: Array<{
    severity: "warning" | "error";
    code: "DUPLICATE_INVOICE" | "MATH_MISMATCH" | "MISSING_KYC" | "CAP_EXCEEDED";
    message: string;
  }>;
}
```

- **Approval Gate:** The batch approval workflow blocks transition to escrow funding while any active row carries an unresolved `error` anomaly (such as `MISSING_KYC`, `DUPLICATE_INVOICE`, or `MATH_MISMATCH`).

### FX Pricing & Solvency Contract (Reflector Oracle)

- **Oracle Data Source:** The FX API module queries Reflector Oracle's Soroban price feed contract on Stellar Testnet to retrieve live exchange rates for supported local currencies (e.g., CLP, TRY, IDR, USD) relative to USDC, returning both the conversion quote and the oracle's on-chain timestamp for freshness verification.
- **Precision & Solvency Invariant:** Each approved payout's USDC value is converted into integer stroops (7 decimal places) prior to leaf construction. Before escrow deployment and funding, a deterministic solvency check asserts that `totalBatchUsdcStroops === sum(leaf.amountUsdcStroops)` (100% reserve match).

### Cryptographic Circuit & Soroban Verifier Contract

- **Merkle Leaf & Nullifier Encoding:**
  - Each approved payout leaf is encoded off-chain as `leaf = Poseidon(secret, amount_usdc, kyc_verified_flag, batch_id)`.
  - Each recipient's anti-replay nullifier is derived from their secret and batch identifier (`nullifier = SHA256(secret, batch_id)` per the initial product specification; circuit and SDK must share identical field encoding and byte-ordering conventions).
- **Circuit Public Inputs (4):**
  1. `merkleRoot` (32 bytes) — matches a committed batch root stored in the Soroban verifier contract.
  2. `nullifierHash` (32 bytes) — unique per-claim spend tag checked against on-chain persistent storage.
  3. `recipientAddress` — Stellar smart wallet address bound into the proof to prevent front-running.
  4. `amountUsdc` — exact USDC payout denominated in stroops released from escrow.
- **Circuit Private Inputs:**
  - `secret` (claim credential secret, never stored on-chain or sent to the verifier).
  - `kycVerified` (constrained inside the circuit to strictly equal `1`).
  - `pathElements[]` and `pathIndices[]` (Merkle inclusion proof siblings and directions).
- **On-Chain State & Anti-Replay:**
  - The Soroban verifier stores committed batch Merkle roots (associated with their batch/escrow identifiers) and maps `nullifierHash -> bool` in Soroban persistent storage.
  - On claim submission, the contract validates that `merkleRoot` is active/known, rejects if `nullifierHash` is already `true`, verifies the 256-byte BN254 Groth16 proof against the verifying key and public inputs, marks `nullifierHash -> true`, and triggers release of `amountUsdc` to `recipientAddress`.
- **Client-Side Proving:** Proof generation runs entirely inside the contractor's browser via `snarkjs` (loading circuit WASM and proving key artifacts) so secrets remain client-side.

### Trustless Work Escrow & Passkey Smart Wallet Integration

- **Trustless Work Lifecycle:** Integrates `@trustless-work/escrow` (React SDK / REST API) on Stellar Testnet to support the complete lifecycle: deploy non-custodial escrow for a batch, fund escrow with the exact total USDC batch amount, and approve/release `amountUsdc` to the verified contractor wallet upon valid ZK claim verification.
- **Passkey Smart Wallets:** Integrates Stellar Passkey Kit (`passkey-kit`) in the contractor claim workspace so recipients register/authenticate via WebAuthn biometrics and receive a fresh Stellar smart account address (`C...`) with zero seed phrases or browser wallet extensions.
- **Off-Chain Claim Links:** Each claim link encodes the contractor's private claim credential (secret, amount, batch ID, and Merkle proof data or lookup handle for non-secret path siblings) strictly off-chain; private credentials are never written to Soroban storage.

### External Boundary Ports for Testability

- External dependencies—LLM provider, Reflector Oracle RPC, Trustless Work API/SDK, WebAuthn Passkey authenticator, and Soroban RPC—are accessed through thin adapter interfaces so application-level tests can swap external boundaries deterministically without altering domain logic.

## Testing Decisions

### What Makes a Good Test

- Tests must verify **external observable behavior and invariants** (HTTP responses, user workflow outcomes, proof acceptance/rejection, ledger state transitions, solvency checks, and anti-replay guarantees)—never internal helper calls, private component state, or mocked cryptographic math.
- Keep the number of testing seams minimal (two seams total, matching the two runtimes) and place each seam at the highest practical boundary.

### Seam 1: Application Workflow Seam (Web App & API Boundary)

- **Modules Covered:** Web Application (Employer Dashboard, Contractor Claim Portal, AI Auditor API, FX Pricing API) integrated with the ZK Compliance SDK.
- **Harness & Location:** Playwright E2E suite in `e2e/`, using Playwright `APIRequestContext` (`request`) for backend HTTP endpoint tests and Playwright browser automation for frontend user journeys.
- **Approach:** Drive complete end-to-end user journeys through the Next.js App Router UI and API boundaries:
  - Uploading multi-currency CSVs (including the sample Q4 payroll scenario with CLP, TRY, IDR and intentional duplicate/missing-KYC anomalies) and vendor invoice PDFs/images; verifying structured extraction, deterministic post-processing flags (`DUPLICATE_INVOICE`, `MATH_MISMATCH`, `MISSING_KYC`, `CAP_EXCEEDED`), blocking of unresolved errors, and one-click resolution.
  - Fetching Reflector FX quotes with timestamps and verifying 100% solvency enforcement prior to escrow lock.
  - Locking a Trustless Work batch escrow, publishing only the Merkle root (confirming no salary or identity leaks), and generating off-chain claim links.
  - Opening a claim link, authenticating via Passkey, generating a proof in the claim UI, inspecting proof/nullifier output, and completing payout.
- **Isolation:** Swap only external service adapters (LLM provider, Reflector Oracle RPC, Trustless Work API, WebAuthn authenticator, and Soroban RPC) at their boundary interfaces for deterministic automated runs, supplemented by a live Stellar Testnet end-to-end smoke verification prior to submission.

### Seam 2: ZK Proof & Verifier Contract Seam (Prover SDK → Soroban Contract Harness)

- **Modules Covered:** Payroll Compliance Circom circuit, ZK Compliance SDK prover/Merkle builder, and ZK Payroll Verifier Soroban Rust contract.
- **Approach:** Generate **real Groth16 BN254 proofs** through the compiled circuit and SDK, and execute them directly against the compiled Soroban verifier contract inside the Soroban SDK test harness (`Env`)—with zero mocking of circuit constraints or BN254 verification.
- **Behaviors Verified:**
  - Valid claim proof with `kycVerified == 1`, valid Merkle path, committed root, and bound `recipientAddress`/`amountUsdc` succeeds, records `nullifierHash` in persistent storage, and triggers escrow release for the exact amount.
  - Replaying an already-used `nullifierHash` is rejected by persistent storage anti-replay enforcement.
  - Attempting to prove or submit with `kycVerified == 0` fails circuit constraints / verification.
  - Modifying `recipientAddress` (front-running attempt) or `amountUsdc` relative to the proof fails verification.
  - Submitting an invalid Merkle inclusion path or uncommitted `merkleRoot` fails verification.

### Prior Art

- This is a greenfield repository (no existing test suite or prior art yet). These two seams establish the initial testing architecture for the project.

## Out of Scope

- **Mainnet Deployment & Real Funds:** Initial deployment and verification target Stellar Testnet only; mainnet production key management, audits, and fiat on/off-ramps are out of scope.
- **Identity Provider / Live KYC Verification Engine:** The system consumes and enforces KYC verification status flags from employer payroll/invoice intake and proves `kycVerified == 1` in zero knowledge; building a full third-party KYC/AML document verification provider (e.g., passport/sanctions screening backend) is out of scope.
- **Autonomous AI Treasury Execution:** The AI auditor will never sign transactions, manage wallets, or autonomously release escrowed funds without explicit employer action.
- **Conversational AI Chatbot UX:** Free-form payroll chat assistants are out of scope; AI is strictly scoped to deterministic document/CSV extraction and anomaly auditing.
- **Multi-Hop Mixing or Arbitrary DeFi Yield on Escrowed Funds:** Escrowed USDC remains strictly 1:1 reserved for committed payroll/vendor leaves rather than deployed into yield strategies or generic mixing pools.
- **Recurring Automated Scheduled Payroll Cron Execution:** Batch creation and funding are employer-initiated per payroll/invoice run for this hackathon milestone.

## Further Notes

- **Hackathon Context & Deadline:** Built for *Build Your Bridge: Hackathon* (Stellar Chile, Stellar Türkiye, Rise In), due **December 20, 2026**, targeting the **Payments & Remittances** track with reusable ZK Compliance builder tooling and integrating all **4/4 official bonus tools** (ZK on Soroban, Trustless Work, Passkey Smart Wallets, Reflector Oracle).
- **2-Minute Judges Demo Walkthrough:**
  1. Upload sample Q4 payroll CSV (3 contractors in CLP, TRY, and IDR with 1 intentional duplicate/missing-KYC anomaly).
  2. Show AI + deterministic audit flagging the anomaly, resolve it in one click, and view live Reflector FX conversion to total USDC.
  3. Lock batch escrow via Trustless Work on Stellar Testnet and publish the Merkle root; show Stellar Explorer confirming individual salaries are hidden.
  4. Open a contractor claim link in an incognito window and sign in with Passkey (Face ID / Touch ID) to create a fresh smart wallet.
  5. Click "Generate ZK Proof & Claim", show the Groth16 proof and nullifier in the UI, submit to Soroban Testnet, and confirm USDC payout on Stellar Explorer with zero on-chain link to the employer roster.
- **Circuit Hash Alignment Note:** The initial product specification specifies `Poseidon` for the Merkle leaf (`Poseidon(secret, amount_usdc, kyc_verified_flag, batch_id)`) and `SHA256` for the nullifier (`SHA256(secret, batch_id)`). During circuit implementation, confirm constraint count and browser proving time for SHA-256 inside BN254 Circom (~25k+ constraints per SHA-256 compression) vs. Poseidon if browser latency becomes a bottleneck on the demo flow—any change to the nullifier hash primitive must stay synchronized across the circuit, SDK, and verifier contract.
- **Submission Deliverables Checklist:**
  - Public GitHub repository linked to Stellar Passport builder profile.
  - Deployed Soroban ZK Verifier contract on Stellar Testnet with Contract ID documented.
  - End-to-end verified flow on Stellar Testnet (AI Audit → Reflector → Trustless Work → Passkey → ZK Claim).
  - Documented reusable ZK Compliance SDK with clear usage examples for Stellar builders.
  - 2-to-3 minute demo video and pitch summary uploaded to the submission portal.
