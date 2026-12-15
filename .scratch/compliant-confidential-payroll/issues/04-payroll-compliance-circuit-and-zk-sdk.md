# 04: Payroll Compliance Circom Circuit & ZK Compliance SDK

**What to build:** Deliver the compiled BN254 Groth16 Payroll Compliance circuit and the standalone reusable `ZK Compliance SDK` package. Using `circom`, `snarkjs`, and the `stellar-zk` toolchain, the circuit proves in zero knowledge that a contractor knows a private secret and `amountUsdc` forming a Poseidon `Payout Leaf` in a committed `Merkle Root`, that `kycVerified === 1`, and that `nullifierHash` is validly derived from `(secret, batch_id)`, while binding `recipientAddress` and `amountUsdc` as public inputs to prevent front-running. The `ZK Compliance SDK` exposes Poseidon Merkle tree construction, off-chain claim credential encoding/decoding, and browser-compatible Groth16 proof generation (~256-byte BN254 proofs).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/compliant-confidential-payroll/fixes/04-payroll-compliance-circuit-and-zk-sdk.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [ ] The Payroll Compliance Circom circuit compiles cleanly for Groth16 over BN254 and outputs proving/verifying artifacts suitable for both browser `snarkjs` proving and Soroban Protocol 25 verification.
- [ ] Circuit public inputs are exactly `merkleRoot` (32 bytes), `nullifierHash` (32 bytes), `recipientAddress` (bound against front-running), and `amountUsdc` (denominated in `Stroops`).
- [ ] Circuit private inputs are `secret`, `kycVerified` (strictly constrained to `=== 1`), `pathElements[]`, and `pathIndices[]`, with each leaf computed as `Poseidon(secret, amount_usdc, kyc_verified_flag, batch_id)`.
- [ ] Nullifier derivation implements `SHA256(secret, batch_id)` per the specification—or, if benchmarked browser constraint count makes SHA-256 impractical for the live demo, records an explicit ADR under `docs/adr/` documenting the hash primitive choice and keeps circuit, SDK, and verifier encoding 100% synchronized.
- [ ] The reusable `ZK Compliance SDK` provides Merkle tree building, inclusion proof extraction, claim credential serialization/parsing, and browser-compatible Groth16 proof generation with zero server-side exposure of `secret`.
- [ ] Automated cryptographic tests generate real Groth16 proofs (no mocked math) and prove: valid claim with `kycVerified === 1` verifies; `kycVerified === 0` fails constraints; invalid Merkle path fails; and tampering with `recipientAddress` or `amountUsdc` invalidates verification.
