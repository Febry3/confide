import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ClaimCredentialError,
  PoseidonMerkleTree,
  batchIdToField,
  buildCircuitInput,
  buildPayoutMerkleTree,
  computeNullifierHash,
  computePayoutLeaf,
  createClaimCredential,
  encodeClaimCredential,
  fieldToHex,
  generateClaimProof,
  generateCircuitProof,
  parseClaimCredential,
  randomFieldElement,
  serializeProofForSoroban,
  verifyClaimProofLocally,
  verifyMerkleProof,
} from "../src";

const buildDir = path.resolve(__dirname, "../../../circom/build");
const wasmPath = path.join(buildDir, "payroll_compliance_js", "payroll_compliance.wasm");
const zkeyPath = path.join(buildDir, "payroll_compliance_final.zkey");
const vkPath = path.join(buildDir, "verification_key.json");
const artifacts = { wasm: wasmPath, zkey: zkeyPath };
const verificationKey: unknown = JSON.parse(fs.readFileSync(vkPath, "utf8"));
const recipientAddress = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";

function makeFixture() {
  const batchId = "batch-demo-2026-12-q4";
  const batchIdField = batchIdToField(batchId);
  const leaves = [0, 1, 2].map((index) => ({
    secret: randomFieldElement(),
    amountUsdcStroops: BigInt((index + 1) * 126_000_000) * 100n,
    kycVerified: true,
    batchId: batchIdField,
  }));
  const tree = buildPayoutMerkleTree(leaves);
  const index = 1;
  const leafInput = leaves[index];
  if (!leafInput) throw new Error("fixture missing leaf");
  const proof = tree.getProof(index);
  const credential = createClaimCredential({
    batchId,
    invoiceId: "INV-TEST-002",
    recipientLabel: "Test Contractor",
    amountUsdcStroops: leafInput.amountUsdcStroops,
    secret: leafInput.secret,
    merkleRoot: tree.root,
    pathElements: proof.pathElements,
    pathIndices: proof.pathIndices,
  });
  return { batchId, batchIdField, leaves, tree, credential, leafInput };
}

describe("Poseidon Merkle tree and claim credentials", () => {
  it("computes the documented leaf and nullifier and verifies inclusion paths", () => {
    const batchIdField = batchIdToField("batch-1");
    const secret = 123456789n;
    const leaf = computePayoutLeaf({
      secret,
      amountUsdcStroops: 12_600_000_000n,
      kycVerified: true,
      batchId: batchIdField,
    });
    expect(leaf).toBeGreaterThan(0n);
    expect(computePayoutLeaf({ secret, amountUsdcStroops: 12_600_000_000n, kycVerified: false, batchId: batchIdField })).not.toBe(leaf);
    expect(computeNullifierHash(secret, batchIdField)).toBe(
      computeNullifierHash(secret.toString(), batchIdField.toString()),
    );
    const tree = new PoseidonMerkleTree([leaf, 42n, 99n]);
    const proof = tree.getProof(0);
    expect(
      verifyMerkleProof({
        leaf,
        root: tree.root,
        pathElements: proof.pathElements,
        pathIndices: proof.pathIndices,
      }),
    ).toBe(true);
    expect(
      verifyMerkleProof({
        leaf: 42n,
        root: tree.root,
        pathElements: proof.pathElements,
        pathIndices: proof.pathIndices,
      }),
    ).toBe(false);
  });

  it("round-trips claim credentials and rejects malformed tokens", () => {
    const { credential } = makeFixture();
    const token = encodeClaimCredential(credential);
    const parsed = parseClaimCredential(token);
    expect(parsed).toEqual(credential);
    expect(parsed.pathElements).toHaveLength(20);
    expect(() => parseClaimCredential("not-a-valid-token!!")).toThrow(ClaimCredentialError);
    expect(() => parseClaimCredential("e30")).toThrow(ClaimCredentialError);
    const tampered = { ...credential, amountUsdcStroops: "1" };
    expect(() => encodeClaimCredential(tampered)).toThrow();
  });
});

describe("real Groth16 BN254 payroll compliance proofs", () => {
  it("generates and verifies a real proof bound to recipientAddress and amountUsdc", async () => {
    const { credential } = makeFixture();
    const bundle = await generateClaimProof({
      credential,
      recipientAddress,
      artifacts,
    });
    expect(bundle.publicSignals).toEqual([
      credential.merkleRoot,
      computeNullifierHash(credential.secret, credential.batchIdField).toString(),
      expect.stringMatching(/^\d+$/),
      credential.amountUsdcStroops,
    ]);
    const valid = await verifyClaimProofLocally({
      verificationKey,
      proof: bundle.proof,
      publicSignals: bundle.publicSignals,
    });
    expect(valid).toBe(true);
    expect(serializeProofForSoroban(bundle.proof)).toHaveLength(256);

    const tamperedAddress = [bundle.publicSignals[0], bundle.publicSignals[1], "12345", bundle.publicSignals[3]];
    expect(
      await verifyClaimProofLocally({
        verificationKey,
        proof: bundle.proof,
        publicSignals: tamperedAddress,
      }),
    ).toBe(false);

    const tamperedAmount = [bundle.publicSignals[0], bundle.publicSignals[1], bundle.publicSignals[2], "1"];
    expect(
      await verifyClaimProofLocally({
        verificationKey,
        proof: bundle.proof,
        publicSignals: tamperedAmount,
      }),
    ).toBe(false);

    const tamperedRoot = ["1", bundle.publicSignals[1], bundle.publicSignals[2], bundle.publicSignals[3]];
    expect(
      await verifyClaimProofLocally({
        verificationKey,
        proof: bundle.proof,
        publicSignals: tamperedRoot,
      }),
    ).toBe(false);
  });

  it("rejects kycVerified === 0 at circuit witness generation", async () => {
    const { credential } = makeFixture();
    const input = buildCircuitInput(credential, recipientAddress);
    await expect(
      generateCircuitProof({ ...input, kycVerified: 0 }, artifacts),
    ).rejects.toThrow();
  });

  it("rejects an invalid Merkle inclusion path", async () => {
    const { credential } = makeFixture();
    expect(() =>
      createClaimCredential({
        batchId: credential.batchId,
        invoiceId: credential.invoiceId,
        recipientLabel: credential.recipientLabel,
        amountUsdcStroops: credential.amountUsdcStroops,
        secret: credential.secret,
        merkleRoot: credential.merkleRoot,
        pathElements: credential.pathElements.map((value, index) =>
          index === 0 ? (BigInt(value) + 1n).toString() : value,
        ),
        pathIndices: credential.pathIndices,
      }),
    ).toThrow(ClaimCredentialError);

    const input = buildCircuitInput(credential, recipientAddress);
    const firstPath = input.pathElements[0];
    if (!firstPath) throw new Error("missing path element");
    const badInput = {
      ...input,
      pathElements: [firstPath, ...input.pathElements.slice(1)].map((value, index) =>
        index === 0 ? (BigInt(value) + 1n).toString() : value,
      ),
    };
    await expect(generateCircuitProof(badInput, artifacts)).rejects.toThrow();
  });
});
