import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthDomainError, recordAuditEvent, resolveSessionContext } from "@/lib/auth/service";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { AnalyticsErrorResponseSchema } from "@/lib/analytics/schema";
import { AnalyticsDomainError, buildAnalyticsCsv } from "@/lib/analytics/service";

export const runtime = "nodejs";

const ExportQuerySchema = z.object({
  batchId: z.string().min(1).max(64).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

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
      return errorResponse(401, "UNAUTHENTICATED", "Sign in to export payroll reports");
    }
    const url = new URL(request.url);
    const parsed = ExportQuerySchema.safeParse({
      batchId: url.searchParams.get("batchId") ?? undefined,
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
    });
    if (!parsed.success) {
      return errorResponse(
        400,
        "VALIDATION_FAILED",
        "Invalid export query parameters",
        parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
      );
    }
    const result = await buildAnalyticsCsv(context.activeOrg.id, parsed.data);
    await recordAuditEvent({
      orgId: context.activeOrg.id,
      actorEmail: context.user.email,
      actorName: context.user.name,
      type: "REPORT_EXPORTED",
      summary: `Exported payroll CSV report (${result.scope}, ${result.rowCount} batch row(s))`,
      metadata: {
        format: "csv",
        scope: result.scope,
        ...(parsed.data.batchId ? { batchId: parsed.data.batchId } : {}),
        ...(parsed.data.from ? { from: parsed.data.from } : {}),
        ...(parsed.data.to ? { to: parsed.data.to } : {}),
        rowCount: result.rowCount.toString(),
      },
    });
    return new NextResponse(result.csv, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${result.filename}"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (error) {
    if (error instanceof AuthDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof AnalyticsDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "ANALYTICS_EXPORT_FAILED",
      error instanceof Error ? error.message : "Could not export payroll report",
    );
  }
}
