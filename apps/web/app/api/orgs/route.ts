import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import {
  AuthErrorResponseSchema,
  CreateOrganizationRequestSchema,
  SessionResponseSchema,
} from "@/lib/auth/schema";
import { cookieOptions, createSessionToken, getSessionPayloadFromRequest } from "@/lib/auth/session";
import {
  AuthDomainError,
  buildSessionResponse,
  createOrganizationForUser,
  resolveSessionContext,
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

export async function GET(request: Request) {
  const payload = getSessionPayloadFromRequest(request);
  const context = payload ? resolveSessionContext(payload) : null;
  if (!context) {
    return errorResponse(401, "UNAUTHENTICATED", "Sign in to list organizations");
  }
  const store = readStore();
  return NextResponse.json(
    SessionResponseSchema.parse(buildSessionResponse(store, context.user, context.activeOrg.id)),
    { status: 200 },
  );
}

export async function POST(request: Request) {
  const payload = getSessionPayloadFromRequest(request);
  const context = payload ? resolveSessionContext(payload) : null;
  if (!context) {
    return errorResponse(401, "UNAUTHENTICATED", "Sign in to create an organization");
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
  }
  const parsed = CreateOrganizationRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_FAILED",
      "Invalid organization request",
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  try {
    const { user, org } = createOrganizationForUser(context.user.id, parsed.data);
    const store = readStore();
    const token = createSessionToken(user.id, org.id);
    const response = NextResponse.json(
      SessionResponseSchema.parse(buildSessionResponse(store, user, org.id)),
      { status: 201 },
    );
    response.cookies.set(SESSION_COOKIE_NAME, token, cookieOptions());
    return response;
  } catch (error) {
    if (error instanceof AuthDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "ORG_CREATE_FAILED",
      error instanceof Error ? error.message : "Could not create organization",
    );
  }
}
