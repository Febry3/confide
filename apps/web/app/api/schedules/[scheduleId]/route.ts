import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthDomainError, resolveSessionContext } from "@/lib/auth/service";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import {
  ScheduleErrorResponseSchema,
  ScheduleUpdateRequestSchema,
} from "@/lib/schedules/schema";
import {
  ScheduleDomainError,
  deleteSchedule,
  getSchedule,
  updateSchedule,
} from "@/lib/schedules/service";

export const runtime = "nodejs";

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

function handleError(error: unknown): NextResponse {
  if (error instanceof AuthDomainError) {
    return errorResponse(error.status, error.code, error.message, error.details);
  }
  if (error instanceof ScheduleDomainError) {
    return errorResponse(error.status, error.code, error.message, error.details);
  }
  if (error instanceof z.ZodError) {
    return errorResponse(
      400,
      "VALIDATION_FAILED",
      "Invalid payroll schedule update",
      error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  return errorResponse(
    500,
    "SCHEDULE_FAILED",
    error instanceof Error ? error.message : "Unexpected payroll schedule failure",
  );
}

export async function GET(
  request: Request,
  routeContext: { params: Promise<{ scheduleId: string }> },
) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = payload ? await resolveSessionContext(payload) : null;
    if (!context) {
      return errorResponse(401, "UNAUTHENTICATED", "Sign in to view this schedule");
    }
    const { scheduleId } = await routeContext.params;
    return NextResponse.json(await getSchedule(context, scheduleId), { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(
  request: Request,
  routeContext: { params: Promise<{ scheduleId: string }> },
) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = payload ? await resolveSessionContext(payload) : null;
    if (!context) {
      return errorResponse(401, "UNAUTHENTICATED", "Sign in to edit schedules");
    }
    const { scheduleId } = await routeContext.params;
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
    }
    const parsed = ScheduleUpdateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        400,
        "VALIDATION_FAILED",
        "Invalid payroll schedule update",
        parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
      );
    }
    if (Object.keys(parsed.data).length === 0) {
      return errorResponse(400, "VALIDATION_FAILED", "Provide at least one schedule field to update");
    }
    const updated = await updateSchedule(context, scheduleId, parsed.data);
    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(
  request: Request,
  routeContext: { params: Promise<{ scheduleId: string }> },
) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = payload ? await resolveSessionContext(payload) : null;
    if (!context) {
      return errorResponse(401, "UNAUTHENTICATED", "Sign in to delete schedules");
    }
    const { scheduleId } = await routeContext.params;
    await deleteSchedule(context, scheduleId);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}
