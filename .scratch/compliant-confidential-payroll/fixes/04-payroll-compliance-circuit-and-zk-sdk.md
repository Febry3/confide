# Fix Record 04: Payroll Compliance Circom Circuit & ZK Compliance SDK

- **Ticket:** `.scratch/compliant-confidential-payroll/issues/04-payroll-compliance-circuit-and-zk-sdk.md`
- **Completed:** 2026-12-15

## Problem
The repository had no compiled payroll compliance circuit, no trusted setup artifacts, and no reusable TypeScript SDK for Poseidon Merkle construction, claim credential encoding, browser-compatible Groth16 proving, or Soroban BN254 serialization.

## Fix
- Added `circuits/payroll_compliance.circom` (Groth16/BN254, depth 20) with exactly four public inputs (`merkleRoot`, `nullifierHash`, `recipientAddress`, `amountUsdc`), private inputs (`secret`, `kycVerified`, `batchId`, `pathElements[20]`, `pathIndices[20]`), leaf `Poseidon(secret, amountUsdc, kycVerified, batchId)`, hard constraint `kycVerified === 1`, and nullifier `Poseidon(secret, batchId)`.
- Recorded ADR `docs/adr/0001-poseidon-nullifier-and-address-binding.md` documenting the Poseidon nullifier choice (allowed by the ticket for browser constraint constraints) and Groth16 public-input address/amount binding, synchronized across circuit, SDK, and verifier encoding.
- Added `scripts/build-zk.sh` + `scripts/export-vk-bin.mjs` to compile with circom2, generate a local Powers of Tau + zkey using auto-generated local setup entropy, export `verification_key.json`, and serialize the Soroban verification key binary (`verification_key.bin`).
- Implemented reusable `@payroll/zk-compliance` SDK modules: field encoding + string-to-field mapping, Poseidon Merkle tree with sparse zero subtrees and inclusion proofs, Zod-validated base64url claim credential encode/parse, browser-safe `snarkjs` Groth16 proof generation, local verification, 256-byte proof serialization, public input serialization, Soroban VK serialization, and typed Soroban verifier bindings.
- Added Vitest real-cryptography suite (no mocked math).

## Evidence
- `scripts/build-zk.sh` compiles circuit with 5,463 non-linear constraints, 4 public inputs, depth-20 Merkle tree; exports 772-byte Soroban VK.
- `pnpm --filter @payroll/zk-compliance test`: `5 passed` including valid Groth16 proof, tampered `recipientAddress` rejection, tampered `amountUsdc` rejection, tampered `merkleRoot` rejection, `kycVerified === 0` witness rejection, invalid Merkle path rejection, credential round-trip/malformed token rejection, and 256-byte proof serialization.

## Verification Command
```bash
bash scripts/build-zk.sh
pnpm --filter @payroll/zk-compliance typecheck
pnpm --filter @payroll/zk-compliance test
```

## Residual Risks
- Trusted setup is a local single-contributor demo ceremony suitable for Testnet/hackathon verification, not a production multi-party ceremony.
- SHA-256 nullifier from the product brief was replaced with Poseidon per ADR 0001; circuit, SDK, and contract tests share the synchronized convention.
