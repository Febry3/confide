import { NextResponse } from "next/server";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { resolveRequestOrgContext } from "@/lib/auth/service";
import { DashboardErrorResponseSchema } from "@/lib/dashboard/schema";
import { getDashboardSummary } from "@/lib/dashboard/service";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = await resolveRequestOrgContext(payload);
    const summary = await getDashboardSummary(context.org.id);
    return NextResponse.json(summary, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      DashboardErrorResponseSchema.parse({
        error: {
          code: "DASHBOARD_SUMMARY_FAILED",
          message: error instanceof Error ? error.message : "Could not build dashboard summary",
        },
      }),
      { status: 500 },
    );
  }
}
