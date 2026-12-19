import crypto from "node:crypto";
import { getConfig } from "../config";
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
} from "./constants";
import { SessionPayloadSchema } from "./schema";
import type { SessionPayload } from "./schema";

function resolveSigningSecret(): string {
  const configured = getConfig().app.sessionSecret.trim();
  if (configured.length >= 16) return configured;
  // Safe derived fallback for ephemeral CI/test runs where env.ini is absent.
  return crypto
    .createHash("sha256")
    .update(`confide-session-fallback:${getConfig().app.baseUrl}:${getConfig().app.dataDir}`)
    .digest("hex");
}

function sign(value: string): string {
  return crypto.createHmac("sha256", resolveSigningSecret()).update(value).digest("base64url");
}

export function createSessionToken(userId: string, orgId: string, now = Math.floor(Date.now() / 1000)): string {
  const payload: SessionPayload = SessionPayloadSchema.parse({
    userId,
    orgId,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  });
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = sign(encoded);
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSignature] = parts;
  if (!encoded || !providedSignature) return null;
  const expectedSignature = sign(encoded);
  const providedBuffer = Buffer.from(providedSignature);
  const expectedBuffer = Buffer.from(expectedSignature);
  if (providedBuffer.length !== expectedBuffer.length) return null;
  if (!crypto.timingSafeEqual(providedBuffer, expectedBuffer)) return null;
  try {
    const decoded = Buffer.from(encoded, "base64url").toString("utf8");
    const parsedJson: unknown = JSON.parse(decoded);
    const parsed = SessionPayloadSchema.safeParse(parsedJson);
    if (!parsed.success) return null;
    if (parsed.data.exp <= Math.floor(Date.now() / 1000)) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function parseCookieHeader(header: string | null | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index <= 0) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(value);
    } catch {
      result[key] = value;
    }
  }
  return result;
}

export function getSessionTokenFromRequest(request: Request): string | undefined {
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  return cookies[SESSION_COOKIE_NAME];
}

export function getSessionPayloadFromRequest(request: Request): SessionPayload | null {
  return verifySessionToken(getSessionTokenFromRequest(request));
}

export function cookieOptions() {
  const secure = getConfig().app.baseUrl.startsWith("https://");
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure,
    maxAge: SESSION_TTL_SECONDS,
  };
}
