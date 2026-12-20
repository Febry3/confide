import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthDomainError, resolveSessionContext } from "@/lib/auth/service";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { BatchDomainError } from "@/lib/batches/lock-service";
import { DraftErrorResponseSchema } from "@/lib/drafts/schema";
import { DraftDomainError, lockPayrollDraft } from "@/lib/drafts/service";
import { FxDomainError } from "@/lib/fx/service";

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
      return errorResponse(401, "UNAUTHENTICATED", "Sign in to lock payroll drafts");
    }
    const { draftId } = await routeContext.params;
    const result = await lockPayrollDraft(context, draftId);
    return NextResponse.json(result, {
      status: result.batch.status === "pending" ? 202 : 201,
    });
  } catch (error) {
    if (error instanceof AuthDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof DraftDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof BatchDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof FxDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof z.ZodError) {
      return errorResponse(400, "VALIDATION_FAILED", error.message);
    }
    return errorResponse(
      500,
      "DRAFT_LOCK_FAILED",
      error instanceof Error ? error.message : "Could not lock payroll draft",
    );
  }
}
