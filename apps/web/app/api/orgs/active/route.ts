import { NextResponse } from "next/server";
import {
  ActiveOrgResponseSchema,
  AuthErrorResponseSchema,
  UpdateActiveOrganizationRequestSchema,
} from "@/lib/auth/schema";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { isAdminRole } from "@/lib/auth/roles";
import {
  AuthDomainError,
  resolveRequestOrgContext,
  updateOrganizationById,
} from "@/lib/auth/service";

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
  const context = await resolveRequestOrgContext(payload);
  return NextResponse.json(
    ActiveOrgResponseSchema.parse({ authenticated: context.authenticated, org: context.org }),
    { status: 200 },
  );
}

export async function PATCH(request: Request) {
  const payload = getSessionPayloadFromRequest(request);
  const context = payload ? await resolveRequestOrgContext(payload) : null;
  if (!context || !context.authenticated || !context.user) {
    return errorResponse(401, "UNAUTHENTICATED", "Sign in to update organization settings");
  }
  if (!context.role || !isAdminRole(context.role)) {
    return errorResponse(
      403,
      "ROLE_FORBIDDEN",
      "Organization admin role is required to update organization settings",
    );
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
  }
  const parsed = UpdateActiveOrganizationRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_FAILED",
      "Invalid organization update",
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  if (
    parsed.data.name === undefined &&
    parsed.data.legalName === undefined &&
    parsed.data.taxId === undefined &&
    parsed.data.address === undefined &&
    parsed.data.defaultPolicyCapUsd === undefined &&
    parsed.data.taxEstimatorEnabled === undefined &&
    parsed.data.reminderDelayDays === undefined &&
    parsed.data.reminderMaxCount === undefined
  ) {
    return errorResponse(400, "VALIDATION_FAILED", "Provide at least one organization field to update");
  }
  try {
    const org = await updateOrganizationById(context.org.id, parsed.data, context.user.email);
    return NextResponse.json(
      ActiveOrgResponseSchema.parse({ authenticated: true, org }),
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof AuthDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "ORG_UPDATE_FAILED",
      error instanceof Error ? error.message : "Could not update organization",
    );
  }
}
