import { NextResponse } from "next/server";
import {
  BatchErrorResponseSchema,
  BatchLockRequestSchema,
} from "@/lib/batches/schema";
import { BatchDomainError, lockBatch } from "@/lib/batches/lock-service";
import { FxDomainError } from "@/lib/fx/service";

export const runtime = "nodejs";

function errorResponse(status: number, code: string, message: string, details?: string[]): NextResponse {
  return NextResponse.json(
    BatchErrorResponseSchema.parse({
      error: { code, message, details },
    }),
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
  const parsed = BatchLockRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_FAILED",
      "Invalid batch lock request",
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  try {
    const result = await lockBatch(parsed.data);
    return NextResponse.json(result, { status: result.status === "pending" ? 202 : 201 });
  } catch (error) {
    if (error instanceof BatchDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof FxDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      error instanceof Error ? error.message : "Unexpected batch lock failure",
    );
  }
}
