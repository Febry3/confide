import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthDomainError, resolveSessionContext } from "@/lib/auth/service";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { DraftErrorResponseSchema, DraftUpdateRequestSchema } from "@/lib/drafts/schema";
import { DraftDomainError, editPayrollDraft, getPayrollDraft } from "@/lib/drafts/service";

export const runtime = "nodejs";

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

function handleError(error: unknown): NextResponse {
  if (error instanceof AuthDomainError) {
    return errorResponse(error.status, error.code, error.message, error.details);
  }
  if (error instanceof DraftDomainError) {
    return errorResponse(error.status, error.code, error.message, error.details);
  }
  if (error instanceof z.ZodError) {
    return errorResponse(
      400,
      "VALIDATION_FAILED",
      "Invalid payroll draft update",
      error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  return errorResponse(
    500,
    "DRAFT_FAILED",
    error instanceof Error ? error.message : "Unexpected payroll draft failure",
  );
}

export async function GET(
  request: Request,
  routeContext: { params: Promise<{ draftId: string }> },
) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = payload ? await resolveSessionContext(payload) : null;
    if (!context) {
      return errorResponse(401, "UNAUTHENTICATED", "Sign in to view this payroll draft");
    }
    const { draftId } = await routeContext.params;
    const draft = await getPayrollDraft(context.activeOrg.id, draftId);
    return NextResponse.json(draft, { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(
  request: Request,
  routeContext: { params: Promise<{ draftId: string }> },
) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = payload ? await resolveSessionContext(payload) : null;
    if (!context) {
      return errorResponse(401, "UNAUTHENTICATED", "Sign in to edit this payroll draft");
    }
    const { draftId } = await routeContext.params;
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
    }
    const parsed = DraftUpdateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        400,
        "VALIDATION_FAILED",
        "Invalid payroll draft update",
        parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
      );
    }
    const draft = await editPayrollDraft(context, draftId, parsed.data);
    return NextResponse.json(draft, { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}
