import crypto from "node:crypto";
import { getConfig } from "../config";

export type TriggerAuthResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly status: number; readonly code: string; readonly message: string };

function timingSafeEqualText(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left, "utf8");
  const rightBuffer = Buffer.from(right, "utf8");
  if (leftBuffer.length !== rightBuffer.length) return false;
  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

export function extractSchedulerSecret(request: Request): string {
  const headerSecret = request.headers.get("x-scheduler-secret");
  if (headerSecret !== null && headerSecret.trim() !== "") return headerSecret.trim();
  const authorization = request.headers.get("authorization");
  if (authorization) {
    const match = /^Bearer\s+(.+)$/i.exec(authorization.trim());
    if (match?.[1]) return match[1].trim();
  }
  return "";
}

export function verifySchedulerSecret(request: Request): TriggerAuthResult {
  const configured = getConfig().scheduler.secret.trim();
  if (configured === "") {
    return {
      ok: false,
      status: 503,
      code: "SCHEDULER_NOT_CONFIGURED",
      message: "scheduler.secret is not configured; set SCHEDULER_SECRET in .env or the environment",
    };
  }
  const provided = extractSchedulerSecret(request);
  if (provided === "") {
    return {
      ok: false,
      status: 401,
      code: "MISSING_SCHEDULER_SECRET",
      message: "X-Scheduler-Secret header is required for secured trigger endpoints",
    };
  }
  if (!timingSafeEqualText(provided, configured)) {
    return {
      ok: false,
      status: 401,
      code: "INVALID_SCHEDULER_SECRET",
      message: "Scheduler secret is invalid",
    };
  }
  return { ok: true };
}
