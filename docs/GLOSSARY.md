# Domain Glossary

Canonical terminology for **Compliant Confidential B2B Payroll & Vendor Escrow**. Use these exact terms across specs, tickets, code, and documentation.

## Actors

- **Finance Manager (Employer):** Company operator who uploads payroll CSVs or vendor invoices, resolves AI audit anomalies, reviews Reflector FX quotes, funds the Trustless Work escrow, commits the Merkle root, and distributes private claim links.
- **Contractor / Vendor (Recipient):** Remote employee, global contractor, or B2B vendor who opens a private claim link, authenticates via Passkey Smart Wallet, generates a client-side Groth16 proof, and claims USDC privately.
- **Stellar Ecosystem Builder:** External developer consuming the reusable ZK Compliance SDK package to integrate KYC-gated confidential disbursements on Soroban.

## Intake & AI Auditing

- **AI Auditor:** Read-only structured-output extraction service (`generateObject` with Zod schema) that parses raw PDF/image invoices or multi-currency CSV payroll files. Never holds keys or signs transactions.
- **Audited Payout Item (`AuditedPayoutItem`):** Normalized payout record containing `id`, `recipientLabel`, `localCurrency`, `localAmount`, `kycVerified`, `milestone`, and `anomalies[]`.
- **Anomaly Code:** Standardized audit finding code:
  - `DUPLICATE_INVOICE` — duplicate invoice identifier detected within the batch.
  - `MATH_MISMATCH` — line-item or batch arithmetic discrepancy.
  - `MISSING_KYC` — recipient lacks required KYC/tax verification (`kycVerified` false or missing).
  - `CAP_EXCEEDED` — payout exceeds configured company policy cap.
- **Deterministic Post-Processing Validator:** Server-side TypeScript verification step executed after LLM extraction to deterministically validate totals, arithmetic math, duplicate IDs, and compliance gates.

## FX Pricing & Escrow

- **Reflector Oracle:** Stellar Soroban price feed oracle queried on Testnet to convert local-currency obligations (e.g., CLP, TRY, IDR, USD) into live USDC quotes with on-chain timestamp verification.
- **Stroops:** Smallest integer unit of a Stellar asset (`1 USDC = 10,000,000 stroops`, 7 decimal places), used for exact on-chain accounting and ZK public inputs.
- **Solvency / Reserve Check:** Pre-funding invariant verifying that total locked batch USDC equals 100% of the sum of every individual approved payout leaf.
- **Fystack MPC Treasury:** Upstream corporate XLM/USDC custody wallet managed through Fystack's MPC (Multi-Party Computation) wallet infrastructure in Sandbox mode on Stellar Testnet. It holds the company's operating treasury, enforces policy approvals and address screening, manages the USDC trustline, and funds approved payroll batches via a single aggregate, idempotent lump-sum USDC transfer. It never receives individual salaries, contractor identities, Merkle leaves, or Claim Credentials, and it is distinct from the per-batch **Trustless Work Escrow**.
- **Fystack Transfer Lifecycle:** The approval and execution state of a Fystack MPC withdrawal — `PENDING_APPROVAL`, `QUEUED`, `FUNDING_GAS`, `PROCESSING`, `EXECUTED`, `FAILED`, or `CANCELLED` — tracked per batch with a deterministic `X-Idempotency-Key` and surfaced with a Stellar Testnet Explorer transaction link once executed.
- **Trustless Work Escrow:** Non-custodial Stellar smart contract escrow integrated via `@trustless-work/escrow` supporting Deploy Escrow → Fund Escrow (USDC) → Approve / Release upon verified ZK claim. It ring-fences each approved payroll batch on-chain and is distinct from the upstream **Fystack MPC Treasury**, which only moves one aggregate lump sum into the batch escrow.
- **OpenZeppelin Relayer:** Gasless fee-sponsored transaction submission service (Channels) used by **Passkey Smart Wallets** to relay contractor-signed Stellar smart-account transactions without requiring contractors to hold XLM for network fees. It sponsors claim and onboarding transactions only; it never holds employer payroll funds or Fystack MPC Treasury credentials.

## Zero-Knowledge & Smart Wallets

- **Payout Leaf:** Private Merkle tree leaf committing to an individual approved payout: `leaf = Poseidon(secret, amount_usdc, kyc_verified_flag, batch_id)`.
- **Merkle Root (`merkleRoot`):** 32-byte commitment published on-chain to the Soroban verifier contract representing an entire approved batch without exposing individual salaries or identities.
- **Merkle Inclusion Proof:** Private witness (`pathElements[]`, `pathIndices[]`) proving a payout leaf belongs to a committed `merkleRoot`.
- **Private Claim Link / Claim Credential:** Off-chain tokenized link delivered to a contractor carrying their secret claim credential; never stored on-chain.
- **Passkey Smart Wallet:** Seedless Stellar smart account (`C...`) provisioned via WebAuthn biometrics (Face ID, Touch ID, Windows Hello) using Stellar Passkey Kit (`passkey-kit`).
- **Groth16 Proof (BN254):** Compact ~256-byte zero-knowledge proof generated client-side in the browser via `snarkjs` and verified on-chain via Stellar Protocol 25 native BN254 host functions.
- **Nullifier Hash (`nullifierHash`):** 32-byte one-time spend tag derived from `(secret, batch_id)` and stored in Soroban persistent storage (`nullifierHash -> bool`) to prevent double-claiming without revealing which leaf was spent.
- **ZK Payroll Verifier Contract:** Soroban Rust smart contract (scaffolded via `stellar-zk`) that stores batch Merkle roots, verifies Groth16 proofs, enforces `nullifierHash` anti-replay, and triggers Trustless Work escrow release.
- **ZK Compliance SDK:** Reusable internal TypeScript builder package providing Merkle tree construction, browser Groth16 proof generation, and typed Soroban verifier bindings.

## Payroll Operations

- **Payee:** Organization-scoped saved recipient record (employee, contractor or vendor) holding name, unique email, tax identifiers, KYC status, payout currency, default gross amount, optional PPh 21 tax profile, active flag and timestamps. Payee data stays only in the organization's off-chain database.
- **Payroll Draft:** Organization-scoped pre-batch entity between uploaded/roster rows and a locked batch. Stores validated payout items, source (`manual`, `invoice-import`, `payee-directory`, `schedule`), lifecycle status (`draft` → `submitted` → `approved` / `rejected` → `locked`), drafter, approver, rejection reason and an approval content hash. A locked batch consumes an approved draft; its content hash must still match at lock time.
- **Maker/Checker:** Separation-of-duties workflow in which a Finance Admin (maker) drafts and submits a Payroll Draft, and a different MPC Approver (checker) approves or rejects it. The drafter can never approve their own draft, and only a user holding the approver role can lock an approved draft. A Compliance Auditor is read-only.
- **Payroll Schedule:** Recurring weekly, biweekly or monthly payroll definition over selected payees with amounts, anchor day, time zone, status (`active` / `paused`) and `nextRunAt`. Due runs generate paper-only Payroll Drafts in `submitted` status; they never approve, lock or call Fystack transfer paths.
- **Claim Reminder:** Policy-controlled email reminder sent to a contractor whose Private Claim Link remains unclaimed past the organization's configured delay. Reminder count and last-reminded time are tracked per claim and stop once the claim is made or the configured cap is reached.
- **Batch Cancellation:** Employer-authorized cancellation of an expired batch with unclaimed leaves, enforced on-chain by the ZK Payroll Verifier Contract. Cancellation marks the batch so later claims are rejected, leaves already-claimed payouts untouched, and requests the unclaimed Trustless Work escrow refund only after the contract accepts the cancellation.
- **PPh 21 Withholding Estimator:** Optional Indonesian monthly effective-rate (TER) gross-to-net estimate for employees and 50% DPP freelancer calculation. Always labelled as an estimate; net amounts become Payout Leaves while withheld totals are tracked only as an off-chain tax liability.
