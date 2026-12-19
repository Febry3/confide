import { NextResponse } from "next/server";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { resolveRequestOrgContext } from "@/lib/auth/service";
import { getBatchListForOrg } from "@/lib/dashboard/service";
import { DashboardErrorResponseSchema } from "@/lib/dashboard/schema";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = await resolveRequestOrgContext(payload);
    const response = await getBatchListForOrg(context.org.id);
    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      DashboardErrorResponseSchema.parse({
        error: {
          code: "BATCH_LIST_FAILED",
          message: error instanceof Error ? error.message : "Could not list batches",
        },
      }),
      { status: 500 },
    );
  }
}
