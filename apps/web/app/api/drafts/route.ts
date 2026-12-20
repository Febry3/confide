import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthDomainError, resolveSessionContext } from "@/lib/auth/service";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import {
  DraftCreateRequestSchema,
  DraftErrorResponseSchema,
  DraftStatusSchema,
} from "@/lib/drafts/schema";
import { DraftDomainError, createPayrollDraft, listPayrollDrafts } from "@/lib/drafts/service";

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
      "Invalid payroll draft request",
      error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  return errorResponse(
    500,
    "DRAFT_FAILED",
    error instanceof Error ? error.message : "Unexpected payroll draft failure",
  );
}

export async function GET(request: Request) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = payload ? await resolveSessionContext(payload) : null;
    if (!context) {
      return errorResponse(401, "UNAUTHENTICATED", "Sign in to view payroll drafts");
    }
    const url = new URL(request.url);
    const statusParam = url.searchParams.get("status");
    const parsedStatus = statusParam ? DraftStatusSchema.safeParse(statusParam) : null;
    if (statusParam && parsedStatus && !parsedStatus.success) {
      return errorResponse(400, "VALIDATION_FAILED", "Invalid draft status filter");
    }
    const drafts = await listPayrollDrafts(
      context.activeOrg.id,
      parsedStatus?.success ? parsedStatus.data : undefined,
    );
    return NextResponse.json({ drafts }, { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = payload ? await resolveSessionContext(payload) : null;
    if (!context) {
      return errorResponse(401, "UNAUTHENTICATED", "Sign in to create payroll drafts");
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
    }
    const parsed = DraftCreateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        400,
        "VALIDATION_FAILED",
        "Invalid payroll draft request",
        parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
      );
    }
    const draft = await createPayrollDraft(context, parsed.data);
    return NextResponse.json(draft, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
