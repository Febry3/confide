import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { AuthErrorResponseSchema, LoginRequestSchema, SessionResponseSchema } from "@/lib/auth/schema";
import { cookieOptions, createSessionToken } from "@/lib/auth/session";
import {
  authenticateCredentials,
  buildSessionResponse,
  recordAuditEvent,
} from "@/lib/auth/service";
import { readStore } from "@/lib/store";

export const runtime = "nodejs";

function errorResponse(status: number, code: string, message: string): NextResponse {
  return NextResponse.json(AuthErrorResponseSchema.parse({ error: { code, message } }), { status });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
  }
  const parsed = LoginRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_FAILED",
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "),
    );
  }
  const authenticated = authenticateCredentials(parsed.data);
  if (!authenticated) {
    return errorResponse(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }
  const { user, org } = authenticated;
  const token = createSessionToken(user.id, org.id);
  recordAuditEvent({
    orgId: org.id,
    actorEmail: user.email,
    type: "AUTH_SIGN_IN",
    summary: `${user.name} signed in`,
    metadata: { mode: "password" },
  });
  const store = readStore();
  const response = SessionResponseSchema.parse(buildSessionResponse(store, user, org.id));
  const next = NextResponse.json(response, { status: 200 });
  next.cookies.set(SESSION_COOKIE_NAME, token, cookieOptions());
  return next;
}
