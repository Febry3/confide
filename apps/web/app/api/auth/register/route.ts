import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { AuthErrorResponseSchema, RegisterRequestSchema, SessionResponseSchema } from "@/lib/auth/schema";
import { cookieOptions, createSessionToken } from "@/lib/auth/session";
import {
  AuthDomainError,
  buildSessionResponse,
  recordAuditEvent,
  registerUserAndOrganization,
} from "@/lib/auth/service";
import { readStore } from "@/lib/store";

export const runtime = "nodejs";

function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: string[],
): NextResponse {
  return NextResponse.json(
    AuthErrorResponseSchema.parse({ error: { code, message, details } }),
    { status },
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
  }
  const parsed = RegisterRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_FAILED",
      "Invalid registration request",
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  try {
    const { user, org } = registerUserAndOrganization(parsed.data);
    recordAuditEvent({
      orgId: org.id,
      actorEmail: user.email,
      type: "AUTH_SIGN_IN",
      summary: `${user.name} registered and signed in`,
      metadata: { mode: "register" },
    });
    const token = createSessionToken(user.id, org.id);
    const store = readStore();
    const response = SessionResponseSchema.parse(buildSessionResponse(store, user, org.id));
    const next = NextResponse.json(response, { status: 201 });
    next.cookies.set(SESSION_COOKIE_NAME, token, cookieOptions());
    return next;
  } catch (error) {
    if (error instanceof AuthDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "REGISTRATION_FAILED",
      error instanceof Error ? error.message : "Registration failed",
    );
  }
}
