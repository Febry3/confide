import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthDomainError, resolveSessionContext } from "@/lib/auth/service";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { ScheduleErrorResponseSchema } from "@/lib/schedules/schema";
import { ScheduleDomainError, setScheduleStatus } from "@/lib/schedules/service";

export const runtime = "nodejs";

const StatusRequestSchema = z.object({
  status: z.enum(["active", "paused"]),
});

function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: string[],
): NextResponse {
  return NextResponse.json(
    ScheduleErrorResponseSchema.parse({ error: { code, message, details } }),
    { status },
  );
}

export async function POST(
  request: Request,
  routeContext: { params: Promise<{ scheduleId: string }> },
) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = payload ? await resolveSessionContext(payload) : null;
    if (!context) {
      return errorResponse(401, "UNAUTHENTICATED", "Sign in to pause or resume schedules");
    }
    const { scheduleId } = await routeContext.params;
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
    }
    const parsed = StatusRequestSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(400, "VALIDATION_FAILED", "status must be active or paused");
    }
    const schedule = await setScheduleStatus(context, scheduleId, parsed.data.status);
    return NextResponse.json(schedule, { status: 200 });
  } catch (error) {
    if (error instanceof AuthDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof ScheduleDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "SCHEDULE_STATUS_FAILED",
      error instanceof Error ? error.message : "Could not update schedule status",
    );
  }
}
