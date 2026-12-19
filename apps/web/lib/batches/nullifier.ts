import { parseClaimCredential } from "@payroll/zk-compliance/claim";
import { computeNullifierHash } from "@payroll/zk-compliance/merkle";
import type { StoredClaim } from "./schema";

export function claimNullifierHex(claim: StoredClaim): string | null {
  try {
    const credential = parseClaimCredential(claim.claimToken);
    const nullifier = computeNullifierHash(credential.secret, credential.batchIdField);
    return nullifier.toString(16).padStart(64, "0");
  } catch {
    return null;
  }
}

export function getBatchClaimNullifiers(batch: {
  readonly claims: readonly StoredClaim[];
}): string[] {
  return batch.claims
    .map((claim) => claimNullifierHex(claim))
    .filter((value): value is string => typeof value === "string");
}
