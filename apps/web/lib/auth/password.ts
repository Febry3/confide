import crypto from "node:crypto";

const KEY_LENGTH = 64;

export function hashPasswordWithSalt(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, KEY_LENGTH).toString("hex");
}

export function hashPassword(password: string): { passwordHash: string; passwordSalt: string } {
  const passwordSalt = crypto.randomBytes(16).toString("hex");
  return {
    passwordHash: hashPasswordWithSalt(password, passwordSalt),
    passwordSalt,
  };
}

export function verifyPassword(
  password: string,
  record: { passwordHash: string; passwordSalt: string },
): boolean {
  const expected = Buffer.from(record.passwordHash, "hex");
  const actual = Buffer.from(hashPasswordWithSalt(password, record.passwordSalt), "hex");
  if (expected.length !== actual.length || expected.length === 0) return false;
  return crypto.timingSafeEqual(expected, actual);
}
