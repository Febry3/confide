# `@payroll/zk-compliance` — Reusable Stellar ZK Compliance SDK

Reusable TypeScript builder SDK for KYC-gated confidential disbursements on Stellar/Soroban.

It bundles:

- **Poseidon Merkle tree** construction (depth 20 sparse tree with zero subtrees) and inclusion proof extraction/verification.
- **Payout leaf encoding**: `Poseidon(secret, amountUsdcStroops, kycVerified, batchIdField)`.
- **Nullifier derivation**: `Poseidon(secret, batchIdField)` (see ADR 0001 in the monorepo; synchronized across circuit, SDK, and Soroban verifier).
- **Claim credential** Zod validation and base64url serialization/parsing.
- **Browser-compatible Groth16 proving** via `snarkjs` (`generateClaimProof`) with zero server-side exposure of `secret`.
- **Soroban BN254 serialization** (256-byte proof layout `A|B|C`, G2 `c1|c0` order, verification-key binary format, public input field encoding).
- **Typed Soroban verifier bindings** (`SorobanVerifierClient`, argument encoders for `commit_batch` / `verify_claim` / `is_nullifier_used` / `get_batch_root`).

## Install / Workspace Usage

Inside this repository `@payroll/zk-compliance` is a workspace package:

```ts
import {
  PoseidonMerkleTree,
  buildPayoutMerkleTree,
  computePayoutLeaf,
  computeNullifierHash,
  createClaimCredential,
  encodeClaimCredential,
  parseClaimCredential,
  generateClaimProof,
  verifyClaimProofLocally,
  serializeProofForSoroban,
  serializeVerificationKeyForSoroban,
  SorobanVerifierClient,
} from "@payroll/zk-compliance";

// Browser-safe subpaths (no @stellar/stellar-sdk / Node-only imports):
import { parseClaimCredential } from "@payroll/zk-compliance/claim";
import { generateClaimProof } from "@payroll/zk-compliance/proof";
```

External builders can copy `packages/zk-compliance` or depend on it via workspace/path; the runtime dependencies are `@noble/hashes`, `poseidon-lite`, `snarkjs`, `zod`, and `@stellar/stellar-sdk` (only for top-level `soroban.ts` bindings).

## Circuit Specification

`circuits/payroll_compliance.circom` (Groth16 over BN254, Merkle depth 20):

**Public inputs (order used by Soroban verifier):**

1. `merkleRoot` — decimal field string, encoded as 32-byte big-endian in `public_inputs[0..32]`
2. `nullifierHash` — `Poseidon(secret, batchIdField)`, bytes `[32..64]`
3. `recipientAddress` — `recipientAddressToField(stellarAddress)` = SHA-256(UTF-8 address) mod BN254 field, bytes `[64..96]`
4. `amountUsdc` — exact payout stroops (integer, 7 decimals), bytes `[96..128]`

**Private inputs:** `secret`, `kycVerified` (constrained `=== 1`), `batchId`, `pathElements[20]`, `pathIndices[20]`.

## Quick Start: Build, Encode, Prove, Verify

### 1. Build a Merkle tree and claim credentials

```ts
import {
  batchIdToField,
  buildPayoutMerkleTree,
  createClaimCredential,
  encodeClaimCredential,
  randomFieldElement,
} from "@payroll/zk-compliance";

const batchId = "batch-2026-12-q4";
const batchIdField = batchIdToField(batchId);

const payouts = [
  { invoiceId: "INV-001", recipientLabel: "Ana", amountStroops: 12_600_000_000n },
  { invoiceId: "INV-002", recipientLabel: "Emre", amountStroops: 12_180_000_000n },
];

// Generate one random secret per leaf; never store secrets on-chain.
const leaves = payouts.map((payout) => ({
  secret: randomFieldElement(),
  amountUsdcStroops: payout.amountStroops,
  kycVerified: true,
  batchId: batchIdField,
}));

const tree = buildPayoutMerkleTree(leaves);

const claimToken = payouts.map((payout, index) => {
  const proof = tree.getProof(index);
  const leaf = leaves[index];
  if (!leaf) throw new Error("Missing leaf");
  const credential = createClaimCredential({
    batchId,
    invoiceId: payout.invoiceId,
    recipientLabel: payout.recipientLabel,
    amountUsdcStroops: payout.amountStroops,
    secret: leaf.secret,
    merkleRoot: tree.root,
    pathElements: proof.pathElements,
    pathIndices: proof.pathIndices,
  });
  return encodeClaimCredential(credential); // put in private claim link
});
```

### 2. Generate a client-side Groth16 proof (browser or Node)

```ts
import { generateClaimProof, parseClaimCredential } from "@payroll/zk-compliance";

const credential = parseClaimCredential(claimToken);
const bundle = await generateClaimProof({
  credential,
  recipientAddress: "C...freshPasskeySmartWallet", // fresh C... address
  artifacts: {
    // Browser URLs (Next.js API routes shown) or Node filesystem paths
    wasm: "/api/zk/artifacts/wasm",
    zkey: "/api/zk/artifacts/zkey",
  },
});

console.log(bundle.publicSignals); // [merkleRoot, nullifierHash, recipientField, amountUsdc]
console.log(bundle.nullifierHash);
```

The `secret` stays inside the browser/witness generator; only `proof` and `publicSignals` are sent to the verifier endpoint.

### 3. Verify locally / serialize for Soroban

```ts
import fs from "node:fs";
import {
  verifyClaimProofLocally,
  serializeProofForSoroban,
  serializeVerificationKeyForSoroban,
} from "@payroll/zk-compliance";

const vk = JSON.parse(fs.readFileSync("circom/build/verification_key.json", "utf8"));
const ok = await verifyClaimProofLocally({
  verificationKey: vk,
  proof: bundle.proof,
  publicSignals: bundle.publicSignals,
});

const proofBytes = serializeProofForSoroban(bundle.proof); // Uint8Array(256)
const vkBytes = serializeVerificationKeyForSoroban(vk);     // Soroban binary VK (772 bytes for this circuit)
```

### 4. Typed Soroban verifier bindings

```ts
import { SorobanVerifierClient } from "@payroll/zk-compliance";

const client = new SorobanVerifierClient({
  rpcUrl: "https://soroban-testnet.stellar.org",
  networkPassphrase: "Test SDF Network ; September 2015",
  contractId: "CDXJPJ2YHBQYMZ4XTMJOYVSCYQ47B6ZIJRM3C3WUG7U2C5CMDXB5DR6S",
  sourcePublicKey: "G...",
});

const used = await client.isNullifierUsed("...64-hex-nullifier...");
const commitArgs = client.getCommitArgs({
  employerAddress: "G...",
  batchId: "batch-2026-12-q4",
  merkleRootHex: "64-hex-merkle-root",
  escrowContractId: "C...",
  totalAmountStroops: "36435000000",
});
const claimArgs = client.getClaimArgs({
  batchId: "batch-2026-12-q4",
  proof: bundle.proof,
  publicSignals: bundle.publicSignals,
  recipientAddress: "C...",
});
```

Soroban contract interface (`contracts/zk-payroll-verifier`):

- `__constructor()` — stores embedded BN254 verifying key
- `commit_batch(employer, batch_id, merkle_root, escrow_contract, total_amount)` — employer auth; stores only non-sensitive root/escrow linkage
- `verify_claim(batch_id, proof, public_inputs, recipient)` — verifies committed root, nullifier anti-replay, recipient binding, BN254 Groth16 proof; records nullifier; calls escrow release hook `release_funds(recipient, amount, claim_ref)`
- `is_nullifier_used(nullifier)`, `get_batch_root(batch_id)`, `get_batch_info(batch_id)`, `verify_count()`, `verification_key_len()`

## Build Artifacts

From repository root:

```bash
pnpm zk:build
pnpm --filter @payroll/zk-compliance test
pnpm --filter @payroll/zk-compliance fixtures
```

Generated files under `circom/build/` are gitignored except the generated Rust verifying-key constant (`contracts/zk-payroll-verifier/src/vk_generated.rs`) and cross-runtime fixture JSON. Run `pnpm zk:build` after changing the circuit.

## Testing

`packages/zk-compliance/test/zk.spec.ts` generates **real Groth16 proofs** (no mocked math) and verifies:

- Valid claim with `kycVerified === 1` verifies.
- `kycVerified === 0` fails circuit constraints.
- Invalid Merkle inclusion path fails.
- Tampering `recipientAddress`, `amountUsdc`, or `merkleRoot` public inputs invalidates verification.
- Claim credential round-trip and malformed token rejection.
- Soroban-proof serialization is 256 bytes.

## Hash Convention / ADR

The product brief initially mentioned `SHA256(secret, batch_id)` for nullifiers. To keep browser proving fast and compact within the hackathon milestone, the nullifier uses Poseidon(secret, batchId), synchronized across circuit, SDK, and verifier contract tests. See `docs/adr/0001-poseidon-nullifier-and-address-binding.md`. Any change to hash primitive or field encoding must be updated in the circuit, SDK, verifier contract, and fixtures together.
