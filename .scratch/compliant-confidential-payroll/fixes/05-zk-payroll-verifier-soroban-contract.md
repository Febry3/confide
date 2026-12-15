# Fix Record 05: ZK Payroll Verifier Soroban Contract & Cross-Runtime Proof Seam

- **Ticket:** `.scratch/compliant-confidential-payroll/issues/05-zk-payroll-verifier-soroban-contract.md`
- **Completed:** 2026-12-15

## Problem
The circuit and SDK proofs were not yet verifiable on Soroban, there was no persistent nullifier registry or batch root commitment contract, and no cross-runtime harness fed real SDK-generated Groth16 proofs into compiled contract logic.

## Fix
- Added `contracts/zk-payroll-verifier` (Soroban SDK 30 / Protocol 25 BN254 host functions) embedding the generated verification key via `vk_generated.rs` and compiling to a 10,329-byte optimized WASM.
- Contract APIs: `commit_batch(employer auth, batch_id, merkle_root, escrow_contract, total_amount)` storing only Merkle root + non-sensitive escrow linkage; `verify_claim(batch_id, proof, public_inputs[128], recipient)` validating committed/active root, nullifier replay storage, SHA-256 address-to-field binding, BN254 pairing proof verification, recording `nullifierHash -> true`, invoking escrow release hook `release_funds(recipient, amount, nullifier)`, and emitting claim events; plus `is_nullifier_used`, `get_batch_root`, `get_batch_info`, `verify_count`, `verification_key_len`, `__constructor`.
- Added `scripts/generate-contract-fixtures.ts` generating a committed cross-runtime fixture from real SDK Groth16 proofs plus a mock escrow contract in Rust tests verifying release invocation for the exact amount.
- Updated SDK Soroban bindings (`SorobanVerifierClient`) to encode commit args with employer auth and claim args with proof bytes, 128-byte concatenated public inputs, and bound recipient address.

## Evidence
- `cargo test` in `contracts/zk-payroll-verifier`: `9 passed` — valid claim verification + nullifier recording + exact `12,600,000,000` stroop mock escrow release, replay rejection (`NullifierAlreadyUsed`), tampered recipient rejection (`RecipientBindingMismatch` and `VerificationFailed`), tampered amount rejection, uncommitted root / unknown batch rejection, wrong input length rejection, duplicate batch commit rejection, embedded VK length 772, and fixture assertions that circuit rejected `kycVerified === 0` and invalid Merkle path.
- `stellar contract build`: WASM hash `c8d4fc302adc20bd708ca7c3903bc8537ed7b9f34a3aedd7c379d807052726d3`, 10,329 bytes, 8 exports.

## Verification Command
```bash
bash scripts/build-zk.sh
pnpm --filter @payroll/zk-compliance test
pnpm --filter @payroll/zk-compliance fixtures
cd contracts/zk-payroll-verifier && PATH="$HOME/.rustup/toolchains/stable-aarch64-apple-darwin/bin:$PATH" cargo test
cd contracts/zk-payroll-verifier && stellar contract build
```

## Residual Risks
- Trusted setup artifacts and VK/fixtures must be regenerated together (`pnpm zk:build` + `pnpm --filter @payroll/zk-compliance fixtures`) if the circuit/zkey changes.
- The escrow release hook uses a narrow `release_funds(recipient, amount, claim_ref)` interface; live Trustless Work integration composes this through the escrow adapter in Ticket 06.
- `event().publish` is currently used (deprecated warning in SDK 30 but functional); migrating to `#[contractevent]` is a non-blocking cleanup.
