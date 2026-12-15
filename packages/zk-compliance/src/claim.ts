import { z } from "zod";
import { MERKLE_DEPTH, fieldFromString } from "./fields";
import { computePayoutLeaf, verifyMerkleProof } from "./merkle";

const DecimalFieldSchema = z.string().regex(/^\d+$/, "Expected decimal field string");

export const ClaimCredentialSchema = z
  .object({
    v: z.literal(1),
    batchId: z.string().min(1),
    batchIdField: DecimalFieldSchema,
    invoiceId: z.string().min(1),
    recipientLabel: z.string().min(1),
    amountUsdcStroops: z.string().regex(/^\d+$/),
    secret: DecimalFieldSchema,
    merkleRoot: DecimalFieldSchema,
    pathElements: z.array(DecimalFieldSchema).min(1),
    pathIndices: z.array(z.union([z.literal(0), z.literal(1)])).min(1),
    kycVerified: z.literal(true),
  })
  .superRefine((credential, context) => {
    if (credential.pathElements.length !== credential.pathIndices.length) {
      context.addIssue({
        code: "custom",
        message: "pathElements and pathIndices must have the same length",
        path: ["pathElements"],
      });
    }
    const leaf = computePayoutLeaf({
      secret: credential.secret,
      amountUsdcStroops: credential.amountUsdcStroops,
      kycVerified: credential.kycVerified,
      batchId: credential.batchIdField,
    });
    if (
      !verifyMerkleProof({
        leaf,
        root: credential.merkleRoot,
        pathElements: credential.pathElements,
        pathIndices: credential.pathIndices,
      })
    ) {
      context.addIssue({
        code: "custom",
        message: "Merkle inclusion proof does not match merkleRoot",
        path: ["merkleRoot"],
      });
    }
  });

export type ClaimCredential = z.infer<typeof ClaimCredentialSchema>;

export class ClaimCredentialError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ClaimCredentialError";
  }
}

export function batchIdToField(batchId: string): bigint {
  return fieldFromString(batchId);
}

export function createClaimCredential(params: {
  batchId: string;
  invoiceId: string;
  recipientLabel: string;
  amountUsdcStroops: string | bigint;
  secret: string | bigint;
  merkleRoot: string | bigint;
  pathElements: readonly (string | bigint)[];
  pathIndices: readonly number[];
}): ClaimCredential {
  const credential = {
    v: 1 as const,
    batchId: params.batchId,
    batchIdField: batchIdToField(params.batchId).toString(),
    invoiceId: params.invoiceId,
    recipientLabel: params.recipientLabel,
    amountUsdcStroops: params.amountUsdcStroops.toString(),
    secret: params.secret.toString(),
    merkleRoot: params.merkleRoot.toString(),
    pathElements: params.pathElements.map((value) => value.toString()),
    pathIndices: [...params.pathIndices],
    kycVerified: true as const,
  };
  const parsed = ClaimCredentialSchema.safeParse(credential);
  if (!parsed.success) {
    throw new ClaimCredentialError(parsed.error.issues.map((issue) => issue.message).join("; "));
  }
  return parsed.data;
}

function encodeBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeBase64Url(value: string): string {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new ClaimCredentialError("Claim token contains invalid characters");
  }
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(
    Math.ceil(value.length / 4) * 4,
    "=",
  );
  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    throw new ClaimCredentialError("Claim token is not valid base64url");
  }
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeClaimCredential(credential: ClaimCredential): string {
  const parsed = ClaimCredentialSchema.parse(credential);
  return encodeBase64Url(JSON.stringify(parsed));
}

export function parseClaimCredential(token: string): ClaimCredential {
  const trimmed = token.trim();
  if (!trimmed) throw new ClaimCredentialError("Claim token is empty");
  let raw: unknown;
  try {
    raw = JSON.parse(decodeBase64Url(trimmed));
  } catch (error) {
    if (error instanceof ClaimCredentialError) throw error;
    throw new ClaimCredentialError("Claim token payload is not valid JSON");
  }
  const parsed = ClaimCredentialSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
    throw new ClaimCredentialError(`Invalid claim credential: ${details.join("; ")}`);
  }
  if (parsed.data.pathElements.length !== MERKLE_DEPTH) {
    throw new ClaimCredentialError(
      `Invalid claim credential: expected ${MERKLE_DEPTH} Merkle path elements`,
    );
  }
  return parsed.data;
}
