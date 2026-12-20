import { NextResponse } from "next/server";
import { AuthDomainError, resolveSessionContext } from "@/lib/auth/service";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { DraftErrorResponseSchema } from "@/lib/drafts/schema";
import { DraftDomainError, approvePayrollDraft } from "@/lib/drafts/service";

export const runtime = "nodejs";
export const maxDuration = 60;

function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: string[],
): NextResponse {
  return NextResponse.json(
    DraftErrorResponseSchema.parse({ error: { code, message, details } }),
    { status },
  );
}

export async function POST(
  request: Request,
  routeContext: { params: Promise<{ draftId: string }> },
) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = payload ? await resolveSessionContext(payload) : null;
    if (!context) {
      return errorResponse(401, "UNAUTHENTICATED", "Sign in to approve payroll drafts");
    }
    const { draftId } = await routeContext.params;
    const draft = await approvePayrollDraft(context, draftId);
    return NextResponse.json(draft, { status: 200 });
  } catch (error) {
    if (error instanceof AuthDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof DraftDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "DRAFT_APPROVE_FAILED",
      error instanceof Error ? error.message : "Could not approve payroll draft",
    );
  }
}
