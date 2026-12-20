import { NextResponse } from "next/server";
import { AuthDomainError, resolveSessionContext } from "@/lib/auth/service";
import { assertMakerRole } from "@/lib/auth/require";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import {
  PayeeCreateRequestSchema,
  PayeeErrorResponseSchema,
} from "@/lib/payees/schema";
import { PayeeDomainError, createPayee, listPayees } from "@/lib/payees/service";

export const runtime = "nodejs";

function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: string[],
): NextResponse {
  return NextResponse.json(
    PayeeErrorResponseSchema.parse({ error: { code, message, details } }),
    { status },
  );
}

export async function GET(request: Request) {
  const payload = getSessionPayloadFromRequest(request);
  const context = payload ? await resolveSessionContext(payload) : null;
  if (!context) {
    return errorResponse(401, "UNAUTHENTICATED", "Sign in to view payees");
  }
  const url = new URL(request.url);
  const search = url.searchParams.get("search") ?? url.searchParams.get("q") ?? undefined;
  const activeParam = url.searchParams.get("active");
  const active =
    activeParam === "true" ? true : activeParam === "false" ? false : undefined;
  const payees = await listPayees(context.activeOrg.id, { search, active });
  return NextResponse.json({ payees }, { status: 200 });
}

export async function POST(request: Request) {
  const payload = getSessionPayloadFromRequest(request);
  const context = payload ? await resolveSessionContext(payload) : null;
  if (!context) {
    return errorResponse(401, "UNAUTHENTICATED", "Sign in to manage payees");
  }
  try {
    assertMakerRole(context, "add payees");
  } catch (error) {
    if (error instanceof AuthDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    throw error;
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
  }
  const parsed = PayeeCreateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_FAILED",
      "Invalid payee payload",
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  try {
    const payee = await createPayee(context.activeOrg.id, context.user.email, parsed.data);
    return NextResponse.json(payee, { status: 201 });
  } catch (error) {
    if (error instanceof PayeeDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof AuthDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "PAYEE_CREATE_FAILED",
      error instanceof Error ? error.message : "Could not create payee",
    );
  }
}
