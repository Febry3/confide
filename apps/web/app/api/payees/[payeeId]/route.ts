import { NextResponse } from "next/server";
import { AuthDomainError, resolveSessionContext } from "@/lib/auth/service";
import { assertMakerRole } from "@/lib/auth/require";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { PayeeErrorResponseSchema, PayeeUpdateRequestSchema } from "@/lib/payees/schema";
import { PayeeDomainError, getPayee, updatePayee } from "@/lib/payees/service";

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

async function requireOrg(request: Request) {
  const payload = getSessionPayloadFromRequest(request);
  return payload ? resolveSessionContext(payload) : null;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ payeeId: string }> },
) {
  const session = await requireOrg(request);
  if (!session) return errorResponse(401, "UNAUTHENTICATED", "Sign in to view this payee");
  const { payeeId } = await context.params;
  const payee = await getPayee(session.activeOrg.id, payeeId);
  if (!payee) {
    return errorResponse(404, "PAYEE_NOT_FOUND", `Payee ${payeeId} was not found`);
  }
  return NextResponse.json(payee, { status: 200 });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ payeeId: string }> },
) {
  const session = await requireOrg(request);
  if (!session) return errorResponse(401, "UNAUTHENTICATED", "Sign in to update this payee");
  const { payeeId } = await context.params;
  try {
    assertMakerRole(session, "update payees");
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
  const parsed = PayeeUpdateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_FAILED",
      "Invalid payee update",
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  if (Object.keys(parsed.data).length === 0) {
    return errorResponse(400, "VALIDATION_FAILED", "Provide at least one payee field to update");
  }
  try {
    const updated = await updatePayee(
      session.activeOrg.id,
      session.user.email,
      payeeId,
      parsed.data,
    );
    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    if (error instanceof PayeeDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof AuthDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "PAYEE_UPDATE_FAILED",
      error instanceof Error ? error.message : "Could not update payee",
    );
  }
}
