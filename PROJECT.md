Product Specification: Compliant Confidential B2B Payroll & Vendor Escrow

Hackathon: Build Your Bridge: Hackathon (Stellar Chile, Stellar Türkiye, Rise In)

Submission Deadline: December 20, 2026

Target Track: Payments & Remittances (with reusable /packages/zk-compliance builder tooling)

Bonus Tools Integrated (4/4): ZK on Soroban, Trustless Work, Passkey Smart Wallets, Reflector Oracle

1. Executive Summary

Compliant Confidential B2B Payroll & Vendor Escrow is a Stellar-based B2B payment and escrow platform that enables companies to pay global contractors, remote employees, and vendors in USDC without exposing individual salaries, vendor rates, or recipient wallet graphs on a public ledger—while mathematically enforcing KYC/sanctions compliance on-chain.

Core Value Proposition

Confidentiality for Businesses & Workers: On-chain payroll normally leaks every employee's salary and vendor contract to competitors and the public. Using Groth16 Zero-Knowledge proofs on Soroban, workers claim payouts into fresh wallets without publicly linking their identity or payout amount to the employer's treasury.

On-Chain Compliance Without PII Exposure: Instead of acting like an unregulated mixer, every claim requires a ZK proof of membership in a KYC-verified, company-approved Merkle tree.

Zero Crypto Friction: Contractors authenticate using device biometrics (Passkey Smart Wallets) with no seed phrases or browser extensions.

AI-Accelerated Intake: Finance managers upload raw vendor invoice PDFs or multi-currency payroll CSVs; an AI auditor extracts structured data, catches anomalies, prices FX via Reflector, and prepares the non-custodial Trustless Work escrow batch.

2. Competitive Positioning (Hackathon Context)

Out of the initial 18 hackathon submissions:

12 projects cluster around standard freelancer escrows or basic remittance splitters.

0 projects utilize ZK on Soroban.

AI chatbots are already represented (BridgeBot, Constella), whereas structured document-to-escrow AI auditing solves a real operational bottleneck with deterministic verification.

By combining all 4 official bonus tools into one cohesive B2B workflow—and exposing the ZK compliance verifier/prover as a clean internal package (/packages/zk-compliance)—this project occupies an uncontested category.

3. End-to-End System Workflow

Phase 1: AI Invoice & Payroll Intake (Employer View)

Upload: Finance manager uploads a vendor invoice (PDF/image) or a multi-currency payroll sheet (CSV).

AI Extraction & Audit: An LLM with strict structured-output schema enforcement extracts:

Recipient name/identifier & KYC status flag

Local currency (e.g., IDR, CLP, TRY, USD) and raw amount

Milestone description & due date

Anomaly Flags: Duplicate invoice IDs, line-item math mismatches, missing tax/KYC metadata, or payouts exceeding policy thresholds.

Deterministic Validation: Backend validates the AI's JSON output using strict schema/math checks (Zod) before proceeding. Finance manager reviews, resolves any flagged rows, and approves the batch.

Phase 2: Live FX Pricing & Reserve Verification (Reflector Oracle)

FX Conversion: The system queries Reflector price feeds to convert local-currency obligations into exact USDC amounts.

Solvency / Reserve Check: Verifies that the total batch funding matches 100% of the sum of all individual payout leaves before locking funds.

Phase 3: Non-Custodial Escrow & Merkle Commitment (Trustless Work + Soroban)

Merkle Tree Construction: Each approved payout is encoded into a private Merkle leaf:
leaf = Poseidon(secret, amount_usdc, kyc_verified_flag, batch_id)

Escrow Funding: The employer locks the total USDC batch amount into a non-custodial Trustless Work escrow via its REST API / React SDK.

Root Publication: The resulting Merkle root is committed on-chain to our Soroban Verifier/Disbursement contract. Individual salaries and recipient identities never touch the blockchain.

Claim Link Distribution: Each contractor receives a private claim link containing their secret claim credential (never stored on-chain).

Phase 4: Seedless Onboarding & ZK Private Claim (Contractor View)

Passkey Authentication: The contractor opens their claim link and signs in with Face ID / Touch ID / Windows Hello via Passkey Smart Wallets—creating or accessing a fresh Stellar smart account with zero seed phrases.

In-Browser Groth16 Proof Generation: Using snarkjs in the browser, the contractor generates a compact 256-byte Groth16 proof proving:

They know a valid secret and amount_usdc corresponding to a leaf in the published Merkle root.

Their leaf's kyc_verified_flag == 1.

Their nullifier = SHA256(secret, batch_id) has not been spent.

On-Chain Verification & Payout:

The Soroban verifier contract (scaffolded via stellar-zk, leveraging Protocol 25's native BN254 host functions at ~12M CPU instructions) verifies the Groth16 proof.

The contract records the nullifier to prevent double-claiming and triggers the Trustless Work escrow release of amount_usdc directly to the contractor's fresh Passkey wallet.

4. Technical Architecture & Repository Structure

/
├── apps/
│   └── web/                      # Next.js (App Router) + TypeScript frontend & API routes
│       ├── app/
│       │   ├── employer/         # AI upload, anomaly review, Reflector FX, Trustless Work funding
│       │   ├── claim/[token]/    # Passkey login, client-side snarkjs prover, ZK proof inspector
│       │   └── api/
│       │       ├── audit/        # Structured LLM invoice/CSV parser + deterministic validator
│       │       └── fx/           # Reflector oracle rate fetcher
├── contracts/
│   └── zk-payroll-verifier/      # Soroban Rust smart contract (BN254 Groth16 verifier + nullifier registry)
├── circuits/
│   └── payroll_compliance.circom # Circom circuit (Merkle inclusion + KYC flag + nullifier derivation)
├── packages/
│   └── zk-compliance/            # Reusable Builder SDK (TypeScript prover + Soroban verifier bindings)
└── README.md                     # Setup instructions, architecture diagram, testnet contract IDs


5. Component Specifications for AI Coding Agents

A. AI Auditor (/apps/web/app/api/audit)

Constraint: Never allow the AI to sign transactions or hold keys.

Implementation: Use OpenAI / Vercel AI SDK generateObject (with Zod schema) to parse uploaded CSVs or PDFs into:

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


Always run deterministic post-processing checks on totals and duplicate IDs in TypeScript after LLM extraction.

B. ZK Circuit & Soroban Verifier (/circuits & /contracts/zk-payroll-verifier)

Toolchain: stellar-zk CLI + circom + snarkjs (Groth16 over BN254).

Public Inputs:

merkleRoot (32 bytes)

nullifierHash (32 bytes)

recipientAddress (bound to the proof to prevent front-running)

amountUsdc (denominated in stroops, released from escrow)

Private Inputs:

secret

kycVerified (constrained to === 1)

pathElements[] & pathIndices[] (Merkle proof)

Anti-Replay: Soroban persistent storage maps nullifierHash -> bool. Reject if already true.

C. Trustless Work Integration

Use @trustless-work/escrow (React SDK / REST API) on Stellar Testnet.

Lifecycle to support end-to-end: Deploy Escrow → Fund Escrow (USDC) → Approve / Release triggered upon valid ZK claim verification.

D. Passkey Smart Wallets

Integrate Stellar Passkey Kit (passkey-kit) so contractors can register/authenticate with WebAuthn and receive a Stellar smart wallet address (C...) without installing Freighter or managing keys.

E. Reflector Oracle Integration

Query Reflector's Soroban price feed contract on Testnet to fetch asset FX rates and display real-time conversion quotes (Local Currency -> USDC) with timestamp verification.

6. Hackathon Demo Script (2-Minute Judges Walkthrough)

Employer Intake: Upload sample_payroll_q4.csv (3 contractors in CLP, TRY, and IDR, with 1 intentional duplicate/missing-KYC anomaly).

AI Audit & Fix: Show the AI catching the flagged row, resolve it in one click, and view live Reflector FX conversion to total USDC.

Escrow & Merkle Commit: Click Lock Batch Escrow—fund via Trustless Work on Stellar Testnet and publish the Merkle root. Show the Stellar Explorer transaction proving individual salaries are hidden.

Contractor Private Claim: Open a contractor claim link in an incognito window. Sign in with Passkey (Face ID / Touch ID) to generate a fresh smart wallet.

Live ZK Verification: Click Generate ZK Proof & Claim. Display the generated Groth16 proof + nullifier in the UI, submit to Soroban Testnet, and show the final Explorer transaction confirming USDC payout with zero on-chain link to the employer's roster.

7. Submission Checklist (Due Dec 20, 2026)

[ ] Public GitHub repository linked to Stellar Passport builder profile.

[ ] Deployed Soroban ZK Verifier contract on Stellar Testnet (with Contract ID documented in README.md).

[ ] End-to-end working flow verified on Stellar Testnet (AI Audit → Reflector → Trustless Work → Passkey → ZK Claim).

[ ] /packages/zk-compliance documented with clear usage examples for other Stellar builders.

[ ] 2-to-3 minute demo video & pitch summary uploaded to submission portal.
