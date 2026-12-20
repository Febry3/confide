import { NextResponse } from "next/server";
import { AuthDomainError, resolveSessionContext } from "@/lib/auth/service";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { BatchErrorResponseSchema } from "@/lib/batches/schema";
import {
  BatchExpiryRequestSchema,
  CancellationDomainError,
  setBatchExpiry,
} from "@/lib/batches/cancellation-service";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  routeContext: { params: Promise<{ batchId: string }> },
) {
  const payload = getSessionPayloadFromRequest(request);
  const context = payload ? await resolveSessionContext(payload) : null;
  if (!context) {
    return NextResponse.json(
      BatchErrorResponseSchema.parse({
        error: { code: "UNAUTHENTICATED", message: "Sign in to set batch expiry" },
      }),
      { status: 401 },
    );
  }
  const { batchId } = await routeContext.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      BatchErrorResponseSchema.parse({
        error: { code: "INVALID_JSON", message: "Request body must be valid JSON" },
      }),
      { status: 400 },
    );
  }
  const parsed = BatchExpiryRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      BatchErrorResponseSchema.parse({
        error: {
          code: "VALIDATION_FAILED",
          message: "expiresAt must be an ISO timestamp or null",
          details: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
        },
      }),
      { status: 400 },
    );
  }
  try {
    const detail = await setBatchExpiry(context, batchId, parsed.data);
    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    if (error instanceof AuthDomainError) {
      return NextResponse.json(
        BatchErrorResponseSchema.parse({
          error: { code: error.code, message: error.message, details: error.details },
        }),
        { status: error.status },
      );
    }
    if (error instanceof CancellationDomainError) {
      return NextResponse.json(
        BatchErrorResponseSchema.parse({
          error: { code: error.code, message: error.message, details: error.details },
        }),
        { status: error.status },
      );
    }
    return NextResponse.json(
      BatchErrorResponseSchema.parse({
        error: {
          code: "BATCH_EXPIRY_FAILED",
          message: error instanceof Error ? error.message : "Could not update batch expiry",
        },
      }),
      { status: 500 },
    );
  }
}
