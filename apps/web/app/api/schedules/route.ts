import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthDomainError, resolveSessionContext } from "@/lib/auth/service";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import {
  ScheduleCreateRequestSchema,
  ScheduleErrorResponseSchema,
} from "@/lib/schedules/schema";
import { ScheduleDomainError, createSchedule, listSchedules } from "@/lib/schedules/service";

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
      "Invalid payroll schedule request",
      error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  return errorResponse(
    500,
    "SCHEDULE_FAILED",
    error instanceof Error ? error.message : "Unexpected payroll schedule failure",
  );
}

export async function GET(request: Request) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = payload ? await resolveSessionContext(payload) : null;
    if (!context) {
      return errorResponse(401, "UNAUTHENTICATED", "Sign in to view recurring payroll schedules");
    }
    return NextResponse.json({ schedules: await listSchedules(context) }, { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = payload ? await resolveSessionContext(payload) : null;
    if (!context) {
      return errorResponse(401, "UNAUTHENTICATED", "Sign in to create recurring schedules");
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
    }
    const parsed = ScheduleCreateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        400,
        "VALIDATION_FAILED",
        "Invalid payroll schedule request",
        parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
      );
    }
    const schedule = await createSchedule(context, parsed.data);
    return NextResponse.json(schedule, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
