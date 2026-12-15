# 07: Contractor Passkey Smart Wallet Onboarding & Client-Side ZK Private Claim

**What to build:** Deliver the complete Contractor Claim Portal end-to-end. A contractor opens their `Private Claim Link` in a fresh or incognito browser (no Freighter or seed phrases), reviews their payout summary (USDC amount and batch reference), and authenticates with device biometrics (Face ID, Touch ID, or Windows Hello) via `Passkey Smart Wallet` (`passkey-kit`) to obtain a fresh Stellar smart account (`C...`). Clicking "Generate ZK Proof & Claim" computes the compact 256-byte Groth16 proof locally in the browser using `snarkjs` via the `ZK Compliance SDK`, renders a transparent ZK Proof Inspector (proof payload, public inputs, and `nullifierHash`), submits on-chain verification to the `ZK Payroll Verifier Contract`, triggers Trustless Work escrow approve/release of the exact USDC amount directly into the contractor's fresh Passkey wallet, blocks double-claims, and displays a Stellar Explorer confirmation link.

**Blocked by:** `06: Trustless Work Escrow Funding, Merkle Root Commit & Private Claim Links`

**Status:** ready-for-agent

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/compliant-confidential-payroll/fixes/07-passkey-onboarding-and-zk-private-claim.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [ ] Opening a valid `Private Claim Link` in a clean/incognito browser loads the claim summary (USDC payout amount and batch reference) without requiring Freighter, browser wallet extensions, or seed phrases; invalid or malformed claim tokens show a clear error state.
- [ ] Integrates Stellar Passkey Kit (`passkey-kit`, behind a swappable WebAuthn/Passkey adapter) so contractors can register or sign in with biometrics and receive a fresh `C...` Stellar smart wallet address.
- [ ] Clicking "Generate ZK Proof & Claim" generates a real 256-byte Groth16 BN254 proof strictly client-side in the browser via `snarkjs` (`ZK Compliance SDK`) binding `merkleRoot`, `nullifierHash`, the contractor's fresh `recipientAddress`, and exact `amountUsdc`—never transmitting `secret` to any backend or blockchain.
- [ ] The Claim Portal includes a ZK Proof Inspector clearly displaying the generated Groth16 proof, public inputs (`merkleRoot`, `nullifierHash`, `recipientAddress`, `amountUsdc`), and verification/payout status.
- [ ] Submitting the proof invokes the `ZK Payroll Verifier Contract` and completes the Trustless Work escrow approve/release of `amountUsdc` directly to the contractor's fresh Passkey wallet, surfacing the final Stellar Explorer payout link.
- [ ] Attempting to claim a second time with an already-spent `nullifierHash` is cleanly rejected with a clear "Already claimed" state.
- [ ] Verified through the Application Workflow Seam (browser E2E with real client-side Groth16 proof generation and swappable Passkey, Soroban RPC, and Trustless Work adapters), covering fresh claim success, ZK Proof Inspector visibility, and double-claim replay rejection.
