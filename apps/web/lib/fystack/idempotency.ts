import crypto from "node:crypto";

const IDEMPOTENCY_NAMESPACE = "fystack-mpc-treasury:batch-funding:v1";

/**
 * Derives a deterministic UUID-shaped idempotency key from the opaque batch ID.
 * Retries for the same batch always send the same X-Idempotency-Key to Fystack.
 */
export function deriveFystackIdempotencyKey(batchId: string): string {
  const digest = crypto
    .createHash("sha256")
    .update(IDEMPOTENCY_NAMESPACE)
    .update("\0")
    .update(batchId)
    .digest();
  const bytes = Buffer.from(digest.subarray(0, 16));
  bytes.writeUInt8(((bytes.readUInt8(6) & 0x0f) | 0x50) & 0xff, 6);
  bytes.writeUInt8(((bytes.readUInt8(8) & 0x3f) | 0x80) & 0xff, 8);
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
