import { NextResponse } from "next/server";
import { AuthDomainError, resolveSessionContext } from "@/lib/auth/service";
import { assertMakerRole } from "@/lib/auth/require";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { PayeeActiveRequestSchema, PayeeErrorResponseSchema } from "@/lib/payees/schema";
import { PayeeDomainError, setPayeeActive } from "@/lib/payees/service";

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

export async function POST(
  request: Request,
  context: { params: Promise<{ payeeId: string }> },
) {
  const payload = getSessionPayloadFromRequest(request);
  const session = payload ? await resolveSessionContext(payload) : null;
  if (!session) {
    return errorResponse(401, "UNAUTHENTICATED", "Sign in to change payee status");
  }
  try {
    assertMakerRole(session, "change payee status");
  } catch (error) {
    if (error instanceof AuthDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    throw error;
  }
  const { payeeId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
  }
  const parsed = PayeeActiveRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "VALIDATION_FAILED", "active must be a boolean");
  }
  try {
    const payee = await setPayeeActive(
      session.activeOrg.id,
      session.user.email,
      payeeId,
      parsed.data.active,
    );
    return NextResponse.json(payee, { status: 200 });
  } catch (error) {
    if (error instanceof PayeeDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof AuthDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "PAYEE_STATUS_FAILED",
      error instanceof Error ? error.message : "Could not change payee status",
    );
  }
}
