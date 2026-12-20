import { NextResponse } from "next/server";
import { AuthDomainError, resolveSessionContext } from "@/lib/auth/service";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { BatchErrorResponseSchema } from "@/lib/batches/schema";
import {
  CancellationDomainError,
  cancelExpiredBatch,
} from "@/lib/batches/cancellation-service";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(
  request: Request,
  routeContext: { params: Promise<{ batchId: string }> },
) {
  const payload = getSessionPayloadFromRequest(request);
  const context = payload ? await resolveSessionContext(payload) : null;
  if (!context) {
    return NextResponse.json(
      BatchErrorResponseSchema.parse({
        error: { code: "UNAUTHENTICATED", message: "Sign in to cancel an expired batch" },
      }),
      { status: 401 },
    );
  }
  const { batchId } = await routeContext.params;
  try {
    const detail = await cancelExpiredBatch(context, batchId);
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
          code: "BATCH_CANCEL_FAILED",
          message: error instanceof Error ? error.message : "Could not cancel expired batch",
        },
      }),
      { status: 500 },
    );
  }
}
