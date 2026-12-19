# 03: Idempotent Fystack MPC Batch Funding & Approval Lifecycle in Escrow Lock

**What to build:** Wire Fystack MPC custody disbursement directly into the Employer Dashboard's Lock Batch Escrow workflow. When a Finance Manager locks an approved, solvent batch, the backend initiates a single lump-sum, idempotent Fystack MPC withdrawal (`X-Idempotency-Key` bound to the batch ID) for the exact batch USDC total into the Trustless Work Escrow before committing the Merkle Root on the ZK Payroll Verifier Contract. Track and expose Fystack's approval and execution lifecycle (`PENDING_APPROVAL`, `QUEUED`, `FUNDING_GAS`, `PROCESSING`, `EXECUTED`, `FAILED`, `CANCELLED`), allow polling/refreshing transfer status, surface the Fystack transfer ID, lifecycle badge, and Stellar Testnet Explorer link in the Employer Dashboard, and guarantee that individual salaries, recipient identities, and claim secrets never enter Fystack payloads and that the AI Auditor remains strictly read-only.

**Blocked by:** `02: Fystack MPC Treasury Config, Wallet Status & Live Solvency Reserve Check`

**Status:** ready-for-agent

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/fystack-mpc-treasury/fixes/03-fystack-mpc-batch-funding-and-approval-lifecycle.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [ ] Locking a batch triggers an idempotent Fystack MPC USDC withdrawal (`X-Idempotency-Key` derived deterministically from the batch ID) for the exact aggregate batch Stroops total into the Trustless Work Escrow, preventing duplicate treasury debits on retry.
- [ ] The Fystack withdrawal payload receives only the aggregate total, destination address, asset identifier, and opaque batch reference—never individual contractor labels, individual salaries, Merkle leaves, or Claim Credentials.
- [ ] The AI Auditor remains strictly read/analyze-only and has zero access to Fystack credentials, adapter instances, or withdrawal endpoints.
- [ ] Fystack transfer lifecycle states (`PENDING_APPROVAL`, `QUEUED`, `FUNDING_GAS`, `PROCESSING`, `EXECUTED`, `FAILED`, `CANCELLED`) are modeled as an exhaustive discriminated union, persisted with the batch record, and refreshable via a dedicated status polling endpoint.
- [ ] If the Fystack MPC transfer fails or is cancelled, the batch lock aborts cleanly with a structured error and does not commit a Merkle Root on Soroban or issue claim links.
- [ ] The Employer Dashboard displays the Fystack MPC funding card alongside Trustless Work Escrow and Soroban Verifier commitment details (transfer ID, idempotency key, lifecycle status badge, refresh button when pending, and Stellar Testnet Explorer link).
- [ ] Verified through Playwright API and browser E2E tests covering end-to-end Employer Audit -> Reflector FX & Fystack Solvency -> Fystack-Funded Escrow Lock -> Contractor Passkey & Real Groth16 Private Claim, idempotency protection, failed-transfer abort behavior, and zero salary/secret leakage into Fystack transfer records.
