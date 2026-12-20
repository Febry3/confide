import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthDomainError, resolveSessionContext } from "@/lib/auth/service";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { MemberErrorResponseSchema, UpdateMemberRoleRequestSchema } from "@/lib/members/schema";
import { MemberDomainError, updateMemberRole } from "@/lib/members/service";

export const runtime = "nodejs";

function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: string[],
): NextResponse {
  return NextResponse.json(
    MemberErrorResponseSchema.parse({ error: { code, message, details } }),
    { status },
  );
}

export async function PATCH(
  request: Request,
  routeContext: { params: Promise<{ userId: string }> },
) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = payload ? await resolveSessionContext(payload) : null;
    if (!context) {
      return errorResponse(401, "UNAUTHENTICATED", "Sign in to change member roles");
    }
    const { userId } = await routeContext.params;
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
    }
    const parsed = UpdateMemberRoleRequestSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        400,
        "VALIDATION_FAILED",
        "Invalid role update",
        parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
      );
    }
    const member = await updateMemberRole(context, userId, parsed.data);
    return NextResponse.json(member, { status: 200 });
  } catch (error) {
    if (error instanceof AuthDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof MemberDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof z.ZodError) {
      return errorResponse(400, "VALIDATION_FAILED", "Invalid role update");
    }
    return errorResponse(
      500,
      "MEMBER_ROLE_FAILED",
      error instanceof Error ? error.message : "Could not update member role",
    );
  }
}
