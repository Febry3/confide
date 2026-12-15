import { poseidon2, poseidon4 } from "poseidon-lite";
import { z } from "zod";
import { MERKLE_DEPTH, parseFieldInput } from "./fields";

export const PayoutLeafInputSchema = z.object({
  secret: z.union([z.bigint(), z.string()]),
  amountUsdcStroops: z.union([z.bigint(), z.string()]),
  kycVerified: z.boolean(),
  batchId: z.union([z.bigint(), z.string()]),
});

export type PayoutLeafInput = z.infer<typeof PayoutLeafInputSchema>;

export const MerkleProofSchema = z.object({
  root: z.string().regex(/^\d+$/),
  pathElements: z.array(z.string().regex(/^\d+$/)).length(MERKLE_DEPTH).or(
    z.array(z.string().regex(/^\d+$/)).min(1),
  ),
  pathIndices: z.array(z.union([z.literal(0), z.literal(1)])).min(1),
});

export type MerkleProof = z.infer<typeof MerkleProofSchema>;

export function toBigInt(value: bigint | string, label: string): bigint {
  return typeof value === "bigint" ? value : parseFieldInput(value, label);
}

export function hashPair(left: bigint, right: bigint): bigint {
  return poseidon2([left, right]);
}

export function computePayoutLeaf(input: PayoutLeafInput): bigint {
  const parsed = PayoutLeafInputSchema.parse(input);
  const secret = toBigInt(parsed.secret, "secret");
  const amount = toBigInt(parsed.amountUsdcStroops, "amountUsdcStroops");
  const batchId = toBigInt(parsed.batchId, "batchId");
  return poseidon4([secret, amount, parsed.kycVerified ? 1n : 0n, batchId]);
}

export function computeNullifierHash(secret: bigint | string, batchId: bigint | string): bigint {
  return poseidon2([toBigInt(secret, "secret"), toBigInt(batchId, "batchId")]);
}

export class PoseidonMerkleTree {
  readonly depth: number;
  readonly leaves: readonly bigint[];
  readonly root: bigint;
  private readonly zeros: readonly bigint[];
  private readonly levels: readonly (readonly bigint[])[];

  constructor(leaves: readonly (bigint | string)[], depth = MERKLE_DEPTH) {
    if (!Number.isInteger(depth) || depth < 1 || depth > 32) {
      throw new Error("Merkle depth must be between 1 and 32");
    }
    if (leaves.length === 0) throw new Error("Merkle tree requires at least one leaf");
    if (leaves.length > 2 ** depth) throw new Error("Too many leaves for Merkle depth");
    this.depth = depth;
    this.leaves = leaves.map((leaf) => toBigInt(leaf, "leaf"));

    const zeros: bigint[] = [0n];
    for (let level = 0; level < depth; level += 1) {
      const previous = zeros[level] ?? 0n;
      zeros.push(hashPair(previous, previous));
    }
    this.zeros = zeros;

    const levels: bigint[][] = [[...this.leaves]];
    for (let level = 0; level < depth; level += 1) {
      const current = levels[level] ?? [];
      const next: bigint[] = [];
      const zero = zeros[level] ?? 0n;
      for (let index = 0; index < current.length; index += 2) {
        const left = current[index] ?? zero;
        const right = current[index + 1] ?? zero;
        next.push(hashPair(left, right));
      }
      levels.push(next);
    }
    this.levels = levels;
    this.root = levels[depth]?.[0] ?? zeros[depth] ?? 0n;
  }

  getProof(leafIndex: number): {
    root: string;
    leaf: string;
    pathElements: string[];
    pathIndices: number[];
  } {
    if (!Number.isInteger(leafIndex) || leafIndex < 0 || leafIndex >= this.leaves.length) {
      throw new Error("Leaf index out of range");
    }
    const pathElements: string[] = [];
    const pathIndices: number[] = [];
    let index = leafIndex;
    for (let level = 0; level < this.depth; level += 1) {
      const current = this.levels[level] ?? [];
      const zero = this.zeros[level] ?? 0n;
      const isRight = index % 2 === 1;
      const siblingIndex = isRight ? index - 1 : index + 1;
      const sibling = current[siblingIndex] ?? zero;
      pathElements.push(sibling.toString());
      pathIndices.push(isRight ? 1 : 0);
      index = Math.floor(index / 2);
    }
    const leaf = this.leaves[leafIndex];
    if (leaf === undefined) throw new Error("Leaf index out of range");
    return {
      root: this.root.toString(),
      leaf: leaf.toString(),
      pathElements,
      pathIndices,
    };
  }
}

export function verifyMerkleProof(input: {
  leaf: bigint | string;
  root: bigint | string;
  pathElements: readonly (bigint | string)[];
  pathIndices: readonly number[];
}): boolean {
  if (input.pathElements.length !== input.pathIndices.length) return false;
  let current = toBigInt(input.leaf, "leaf");
  for (let level = 0; level < input.pathElements.length; level += 1) {
    const sibling = toBigInt(input.pathElements[level] ?? "0", "pathElement");
    const index = input.pathIndices[level];
    if (index === 0) {
      current = hashPair(current, sibling);
    } else if (index === 1) {
      current = hashPair(sibling, current);
    } else {
      return false;
    }
  }
  return current === toBigInt(input.root, "root");
}

export function buildPayoutMerkleTree(
  leaves: readonly PayoutLeafInput[],
  depth = MERKLE_DEPTH,
): PoseidonMerkleTree {
  return new PoseidonMerkleTree(
    leaves.map((leaf) => computePayoutLeaf(leaf)),
    depth,
  );
}
