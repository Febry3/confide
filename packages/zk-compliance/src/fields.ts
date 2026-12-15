import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";

export const BN254_FIELD_MODULUS =
  21888242871839275222246405745257275088548364400416034343698204186575808495617n;
export const MERKLE_DEPTH = 20;
export const STROOPS_PER_USDC = 10_000_000n;

export function modField(value: bigint): bigint {
  const result = value % BN254_FIELD_MODULUS;
  return result >= 0n ? result : result + BN254_FIELD_MODULUS;
}

export function randomFieldElement(): bigint {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  // Clear top byte to stay well within the BN254 scalar field.
  const first = bytes[0] ?? 0;
  bytes[0] = first & 0x1f;
  const hex = bytesToHex(bytes);
  return modField(BigInt(`0x${hex}`));
}

export function fieldToHex(field: bigint): string {
  if (field < 0n || field >= BN254_FIELD_MODULUS) {
    throw new Error("Field element out of range");
  }
  return `0x${field.toString(16).padStart(64, "0")}`;
}

export function hexToField(hex: string): bigint {
  const normalized = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (!/^[0-9a-fA-F]+$/.test(normalized)) throw new Error("Invalid field hex");
  return modField(BigInt(`0x${normalized}`));
}

export function fieldToBytes32(field: bigint): Uint8Array {
  const hex = field.toString(16).padStart(64, "0");
  if (hex.length > 64) throw new Error("Field element exceeds 32 bytes");
  return hexToBytes(hex);
}

export function bytes32ToField(bytes: Uint8Array): bigint {
  if (bytes.length !== 32) throw new Error("Expected 32 bytes");
  return modField(BigInt(`0x${bytesToHex(bytes)}`));
}

export function decimalToBytes32(value: string): Uint8Array {
  if (!/^\d+$/.test(value)) throw new Error(`Invalid decimal field value: ${value}`);
  return fieldToBytes32(BigInt(value));
}

export function fieldFromString(value: string): bigint {
  const digest = sha256(new TextEncoder().encode(value));
  return modField(BigInt(`0x${bytesToHex(digest)}`));
}

/**
 * Maps a Stellar smart-wallet address string to the BN254 public input field.
 * The contract computes the same mapping over the address UTF-8 bytes.
 */
export function recipientAddressToField(address: string): bigint {
  if (!address || address.trim() !== address) {
    throw new Error("Invalid recipient address");
  }
  return fieldFromString(address);
}

export function parseFieldInput(value: string, label: string): bigint {
  if (!/^\d+$/.test(value)) throw new Error(`Invalid decimal field for ${label}`);
  const parsed = BigInt(value);
  if (parsed >= BN254_FIELD_MODULUS) throw new Error(`${label} exceeds BN254 field modulus`);
  return parsed;
}
