import { NextResponse } from "next/server";
import { AuthDomainError, resolveSessionContext } from "@/lib/auth/service";
import { assertMakerRole } from "@/lib/auth/require";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { PayeeErrorResponseSchema, StartPayrollRunRequestSchema } from "@/lib/payees/schema";
import { PayeeDomainError, startPayrollRunFromPayees } from "@/lib/payees/service";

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

export async function POST(request: Request) {
  const payload = getSessionPayloadFromRequest(request);
  const session = payload ? await resolveSessionContext(payload) : null;
  if (!session) {
    return errorResponse(401, "UNAUTHENTICATED", "Sign in to start a payroll run");
  }
  try {
    assertMakerRole(session, "start a payroll run");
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
  const parsed = StartPayrollRunRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_FAILED",
      "Select at least one payee",
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  try {
    const result = await startPayrollRunFromPayees(
      session.activeOrg.id,
      parsed.data.payeeIds,
    );
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof PayeeDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof AuthDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "PAYEE_RUN_FAILED",
      error instanceof Error ? error.message : "Could not start payroll run from payees",
    );
  }
}
