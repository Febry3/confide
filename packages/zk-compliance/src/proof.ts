/// <reference path="./snarkjs.d.ts" />
import { groth16 } from "snarkjs";
import { z } from "zod";
import { encodeClaimCredential, parseClaimCredential } from "./claim";
import type { ClaimCredential } from "./claim";
import { decimalToBytes32, recipientAddressToField } from "./fields";
import { computeNullifierHash, computePayoutLeaf, verifyMerkleProof } from "./merkle";

export const Groth16ProofSchema = z.object({
  pi_a: z.array(z.string()).min(3),
  pi_b: z.array(z.array(z.string()).min(2)).min(3),
  pi_c: z.array(z.string()).min(3),
  protocol: z.string().optional(),
  curve: z.string().optional(),
});
export type Groth16Proof = z.infer<typeof Groth16ProofSchema>;

export const PublicSignalsSchema = z.tuple([
  z.string().regex(/^\d+$/),
  z.string().regex(/^\d+$/),
  z.string().regex(/^\d+$/),
  z.string().regex(/^\d+$/),
]);
export type PublicSignals = z.infer<typeof PublicSignalsSchema>;

export const ClaimProofBundleSchema = z.object({
  proof: Groth16ProofSchema,
  publicSignals: PublicSignalsSchema,
  recipientAddress: z.string(),
  nullifierHash: z.string().regex(/^\d+$/),
  merkleRoot: z.string().regex(/^\d+$/),
  amountUsdcStroops: z.string().regex(/^\d+$/),
});
export type ClaimProofBundle = z.infer<typeof ClaimProofBundleSchema>;

export type ZkArtifacts = {
  wasm: string | Uint8Array;
  zkey: string | Uint8Array;
};

export function buildCircuitInput(credential: ClaimCredential, recipientAddress: string) {
  const parsed = parseClaimCredential(encodeClaimCredential(credential));
  const leaf = computePayoutLeaf({
    secret: parsed.secret,
    amountUsdcStroops: parsed.amountUsdcStroops,
    kycVerified: parsed.kycVerified,
    batchId: parsed.batchIdField,
  });
  if (
    !verifyMerkleProof({
      leaf,
      root: parsed.merkleRoot,
      pathElements: parsed.pathElements,
      pathIndices: parsed.pathIndices,
    })
  ) {
    throw new Error("Claim credential Merkle path is invalid");
  }
  const nullifier = computeNullifierHash(parsed.secret, parsed.batchIdField);
  const recipientField = recipientAddressToField(recipientAddress);
  return {
    merkleRoot: parsed.merkleRoot,
    nullifierHash: nullifier.toString(),
    recipientAddress: recipientField.toString(),
    amountUsdc: parsed.amountUsdcStroops,
    secret: parsed.secret,
    kycVerified: 1,
    batchId: parsed.batchIdField,
    pathElements: parsed.pathElements,
    pathIndices: parsed.pathIndices,
  };
}

export async function generateCircuitProof(
  input: Record<string, unknown>,
  artifacts: ZkArtifacts,
): Promise<{ proof: Groth16Proof; publicSignals: PublicSignals }> {
  const { proof, publicSignals } = await groth16.fullProve(
    input,
    artifacts.wasm,
    artifacts.zkey,
  );
  return {
    proof: Groth16ProofSchema.parse(proof),
    publicSignals: PublicSignalsSchema.parse(publicSignals),
  };
}

export async function generateClaimProof(params: {
  credential: ClaimCredential;
  recipientAddress: string;
  artifacts: ZkArtifacts;
}): Promise<ClaimProofBundle> {
  // Validate the credential including Merkle path before asking snarkjs for a witness.
  const token = encodeClaimCredential(params.credential);
  const credential = parseClaimCredential(token);
  if (!credential.kycVerified) throw new Error("KYC verification flag must be 1");
  const input = buildCircuitInput(credential, params.recipientAddress);
  const { proof, publicSignals } = await generateCircuitProof(input, params.artifacts);
  const bundle = {
    proof,
    publicSignals,
    recipientAddress: params.recipientAddress,
    nullifierHash: publicSignals[1],
    merkleRoot: publicSignals[0],
    amountUsdcStroops: publicSignals[3],
  };
  return ClaimProofBundleSchema.parse(bundle);
}

export async function verifyClaimProofLocally(params: {
  verificationKey: unknown;
  proof: Groth16Proof;
  publicSignals: readonly string[];
}): Promise<boolean> {
  return groth16.verify(
    params.verificationKey,
    [...params.publicSignals],
    Groth16ProofSchema.parse(params.proof),
  );
}

export function serializeProofForSoroban(proof: Groth16Proof): Uint8Array {
  const parsed = Groth16ProofSchema.parse(proof);
  const a = serializeG1(parsed.pi_a);
  const b = serializeG2(parsed.pi_b);
  const c = serializeG1(parsed.pi_c);
  const out = new Uint8Array(256);
  out.set(a, 0);
  out.set(b, 64);
  out.set(c, 192);
  return out;
}

function serializeG1(coords: readonly string[]): Uint8Array {
  const x = coords[0];
  const y = coords[1];
  if (!x || !y) throw new Error("Invalid G1 point");
  const out = new Uint8Array(64);
  out.set(decimalToBytes32(x), 0);
  out.set(decimalToBytes32(y), 32);
  return out;
}

function serializeG2(coords: readonly (readonly string[])[]): Uint8Array {
  const x = coords[0];
  const y = coords[1];
  if (!x || !y) throw new Error("Invalid G2 point");
  const xC0 = x[0];
  const xC1 = x[1];
  const yC0 = y[0];
  const yC1 = y[1];
  if (!xC0 || !xC1 || !yC0 || !yC1) throw new Error("Invalid G2 coordinates");
  // Soroban BN254 G2 layout expects high-degree component first: c1 | c0.
  const out = new Uint8Array(128);
  out.set(decimalToBytes32(xC1), 0);
  out.set(decimalToBytes32(xC0), 32);
  out.set(decimalToBytes32(yC1), 64);
  out.set(decimalToBytes32(yC0), 96);
  return out;
}

export function serializePublicInputs(publicSignals: readonly string[]): Uint8Array[] {
  return publicSignals.map((signal) => decimalToBytes32(signal));
}

export function serializeProofHex(proof: Groth16Proof): string {
  return [...serializeProofForSoroban(proof)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function serializeVerificationKeyForSoroban(vk: {
  vk_alpha_1: string[];
  vk_beta_2: string[][];
  vk_gamma_2: string[][];
  vk_delta_2: string[][];
  IC: string[][];
}): Uint8Array {
  const alpha = serializeG1(vk.vk_alpha_1);
  const beta = serializeG2(vk.vk_beta_2);
  const gamma = serializeG2(vk.vk_gamma_2);
  const delta = serializeG2(vk.vk_delta_2);
  const ic = vk.IC.map((point) => serializeG1(point));
  const out = new Uint8Array(64 + 128 + 128 + 128 + 4 + ic.length * 64);
  let offset = 0;
  out.set(alpha, offset);
  offset += 64;
  out.set(beta, offset);
  offset += 128;
  out.set(gamma, offset);
  offset += 128;
  out.set(delta, offset);
  offset += 128;
  const count = ic.length;
  out[offset] = (count >>> 24) & 0xff;
  out[offset + 1] = (count >>> 16) & 0xff;
  out[offset + 2] = (count >>> 8) & 0xff;
  out[offset + 3] = count & 0xff;
  offset += 4;
  for (const point of ic) {
    out.set(point, offset);
    offset += 64;
  }
  return out;
}
