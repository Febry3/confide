import { NextResponse } from "next/server";
import { AuthDomainError, recordAuditEvent, resolveSessionContext } from "@/lib/auth/service";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { AnalyticsErrorResponseSchema } from "@/lib/analytics/schema";
import { AnalyticsDomainError, getPayrollAnalytics } from "@/lib/analytics/service";

export const runtime = "nodejs";

function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: string[],
): NextResponse {
  return NextResponse.json(
    AnalyticsErrorResponseSchema.parse({ error: { code, message, details } }),
    { status },
  );
}

export async function GET(request: Request) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = payload ? await resolveSessionContext(payload) : null;
    if (!context) {
      return errorResponse(401, "UNAUTHENTICATED", "Sign in to view payroll analytics");
    }
    const analytics = await getPayrollAnalytics(context.activeOrg.id);
    const url = new URL(request.url);
    if (url.searchParams.get("print") === "1") {
      await recordAuditEvent({
        orgId: context.activeOrg.id,
        actorEmail: context.user.email,
        actorName: context.user.name,
        type: "REPORT_EXPORTED",
        summary: `Opened print-ready payroll report for ${context.activeOrg.name}`,
        metadata: { format: "print", scope: "organization", batches: analytics.totals.totalBatches.toString() },
      });
    }
    return NextResponse.json(analytics, { status: 200 });
  } catch (error) {
    if (error instanceof AuthDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof AnalyticsDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "ANALYTICS_FAILED",
      error instanceof Error ? error.message : "Could not compute payroll analytics",
    );
  }
}
