const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const CONTRACT_VERSION_BYTE = 2 << 3;

function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      const index = (value >>> (bits - 5)) & 31;
      output += BASE32_ALPHABET[index] ?? "A";
      bits -= 5;
    }
  }
  if (bits > 0) {
    const index = (value << (5 - bits)) & 31;
    output += BASE32_ALPHABET[index] ?? "A";
  }
  return output;
}

function crc16Xmodem(bytes: Uint8Array): [number, number] {
  let crc = 0;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return [crc & 0xff, (crc >> 8) & 0xff];
}

export function encodeContractAddress(raw32: Uint8Array): string {
  if (raw32.length !== 32) throw new Error("Contract address requires 32 raw bytes");
  const payload = new Uint8Array(33);
  payload[0] = CONTRACT_VERSION_BYTE;
  payload.set(raw32, 1);
  const checksum = crc16Xmodem(payload);
  const full = new Uint8Array(35);
  full.set(payload, 0);
  full[33] = checksum[0];
  full[34] = checksum[1];
  return base32Encode(full);
}

export function randomContractAddress(): string {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return encodeContractAddress(bytes);
}

export function isValidContractAddress(address: string): boolean {
  return /^C[A-Z2-7]{55}$/.test(address);
}
