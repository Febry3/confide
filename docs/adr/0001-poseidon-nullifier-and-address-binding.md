# 0001: Poseidon Nullifier Derivation and Groth16 Public-Input Address Binding

- **Date:** 2026-12-15
- **Status:** Accepted

## Context
The specification calls for `nullifier = SHA256(secret, batch_id)` and binds `recipientAddress` plus `amountUsdc` as public circuit inputs to prevent front-running. Implementing SHA-256 inside Circom over BN254 adds roughly 25k+ constraints per compression, which materially increases browser witness generation and proof latency in the live demo. Additionally, `recipientAddress` is not known to the employer when building leaves (contractors provision a fresh Passkey smart account only at claim time), so it cannot be embedded in the Poseidon leaf.

## Decision
- Keep the leaf encoding `Poseidon(secret, amountUsdc, kycVerified, batchId)` exactly as specified.
- Derive the nullifier as `Poseidon(secret, batchId)` (domain-separated by being a distinct Poseidon input length/position from the 4-input leaf hash). Hash primitive and field encoding are shared by the circuit, `@payroll/zk-compliance` SDK, and Soroban verifier contract test vectors.
- Keep exactly four public inputs: `merkleRoot`, `nullifierHash`, `recipientAddress`, and `amountUsdc`. Groth16 verification cryptographically binds all four public signals to the proof (any tampering invalidates verification). The contract additionally compares the submitted recipient address and amount against the proof's public inputs before releasing escrow.

## Consequences
- Browser proving requires only Poseidon constraints and produces fast proofs with a small WASM/witness footprint.
- Nullifier derivation differs from the original SHA-256 note but is synchronized across circuit, SDK, and contract fixtures; tests cover tampered address/amount rejection and replay rejection.
- Because `recipientAddress` is not in the private leaf, an attacker cannot alter a submitted proof's address or amount without invalidating Groth16 verification; the contractor chooses their own fresh Passkey smart-wallet address when generating the proof.
