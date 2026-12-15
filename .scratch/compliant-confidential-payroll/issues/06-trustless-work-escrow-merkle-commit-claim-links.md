# 06: Trustless Work Escrow Funding, Merkle Root Commit & Private Claim Links

**What to build:** Complete the Employer batch-locking workflow end-to-end. Once a Finance Manager has resolved all anomalies and verified live Reflector FX quotes with 100% solvency, clicking "Lock Batch Escrow" generates unique per-recipient off-chain secrets, builds the Poseidon Merkle tree over approved leaves via the `ZK Compliance SDK`, deploys and funds a non-custodial Trustless Work USDC escrow (`@trustless-work/escrow`) for the exact batch total, and commits only the `Merkle Root` on-chain to the `ZK Payroll Verifier Contract`. The Employer Dashboard then displays funding/commitment status, a Stellar Explorer link proving individual salaries remain hidden, and copyable off-chain `Private Claim Link`s for distributing claim credentials to each contractor.

**Blocked by:** `03: Live Reflector Oracle FX Pricing & 100% Solvency Verification`, `05: ZK Payroll Verifier Soroban Contract & Cross-Runtime Proof Seam`

**Status:** ready-for-agent

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/compliant-confidential-payroll/fixes/06-trustless-work-escrow-merkle-commit-claim-links.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [ ] Clicking "Lock Batch Escrow" builds private Poseidon leaves (`Poseidon(secret, amount_usdc, kyc_verified_flag, batch_id)`) and computes the batch `merkleRoot` using the `ZK Compliance SDK`, gating execution on zero unresolved `error` anomalies, `kycVerified === true` for every leaf, and a passing 100% Solvency / Reserve Check.
- [ ] Integrates `@trustless-work/escrow` (React SDK / REST API on Stellar Testnet behind a swappable escrow adapter) to execute Deploy Escrow and Fund Escrow for the exact total batch USDC amount in `Stroops`.
- [ ] Publishes only the `merkleRoot` and non-sensitive batch/escrow linkage to the `ZK Payroll Verifier Contract` (behind a swappable Soroban RPC adapter); individual salaries, recipient labels, and secrets never touch on-chain payloads or storage.
- [ ] Generates a unique off-chain `Private Claim Link` for each approved contractor encoding their private claim credential (secret, `amountUsdc`, `batchId`, and Merkle inclusion data), with one-click copy and batch status visibility in the Employer Dashboard.
- [ ] Displays the Stellar Explorer transaction link for the locked escrow and Merkle commitment.
- [ ] Verified through the Application Workflow Seam (HTTP + browser tests with stubbed Trustless Work and Soroban RPC adapters) asserting exact batch funding total, zero on-chain salary/identity leakage, and valid claim link generation.
