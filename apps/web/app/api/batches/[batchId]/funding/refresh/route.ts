import { NextResponse } from "next/server";
import { BatchErrorResponseSchema } from "@/lib/batches/schema";
import { BatchDomainError, refreshPendingBatchFunding } from "@/lib/batches/lock-service";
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

async function handleRefresh(batchId: string): Promise<NextResponse> {
  try {
    const result = await refreshPendingBatchFunding(batchId);
    return NextResponse.json(result, { status: result.status === "pending" ? 202 : 200 });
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
      error instanceof Error ? error.message : "Unexpected funding status refresh failure",
    );
  }
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ batchId: string }> },
): Promise<NextResponse> {
  const { batchId } = await context.params;
  return handleRefresh(batchId);
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ batchId: string }> },
): Promise<NextResponse> {
  const { batchId } = await context.params;
  return handleRefresh(batchId);
}
