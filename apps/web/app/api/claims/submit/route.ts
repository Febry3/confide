import { NextResponse } from "next/server";
import {
  ClaimErrorResponseSchema,
  ClaimSubmitRequestSchema,
} from "@/lib/claims/schema";
import { ClaimDomainError, submitClaim } from "@/lib/claims/service";
import { FxDomainError } from "@/lib/fx/service";

export const runtime = "nodejs";
export const maxDuration = 60;

function errorResponse(status: number, code: string, message: string): NextResponse {
  return NextResponse.json(
    ClaimErrorResponseSchema.parse({ error: { code, message } }),
    { status },
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
  }
  const parsed = ClaimSubmitRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_FAILED",
      parsed.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; "),
    );
  }
  try {
    const result = await submitClaim(parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof ClaimDomainError) {
      return errorResponse(error.status, error.code, error.message);
    }
    if (error instanceof FxDomainError) {
      return errorResponse(error.status, error.code, error.message);
    }
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      error instanceof Error ? error.message : "Unexpected claim failure",
    );
  }
}
