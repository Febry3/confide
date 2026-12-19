import { NextResponse } from "next/server";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { resolveRequestOrgContext } from "@/lib/auth/service";
import { DashboardErrorResponseSchema } from "@/lib/dashboard/schema";
import { DashboardDomainError, getManagedBatchDetail } from "@/lib/dashboard/service";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ batchId: string }> },
) {
  const { batchId } = await context.params;
  try {
    const payload = getSessionPayloadFromRequest(request);
    const orgContext = await resolveRequestOrgContext(payload);
    const detail = await getManagedBatchDetail(orgContext.org.id, batchId);
    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    if (error instanceof DashboardDomainError) {
      return NextResponse.json(
        DashboardErrorResponseSchema.parse({
          error: { code: error.code, message: error.message, details: error.details },
        }),
        { status: error.status },
      );
    }
    return NextResponse.json(
      DashboardErrorResponseSchema.parse({
        error: {
          code: "BATCH_DETAIL_FAILED",
          message: error instanceof Error ? error.message : "Could not load batch detail",
        },
      }),
      { status: 500 },
    );
  }
}
