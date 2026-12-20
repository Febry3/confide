import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthDomainError, resolveSessionContext } from "@/lib/auth/service";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import {
  ManualReminderRequestSchema,
  ManualReminderResponseSchema,
  ReminderErrorResponseSchema,
} from "@/lib/reminders/schema";
import { ReminderDomainError, sendManualBatchReminders } from "@/lib/reminders/service";

export const runtime = "nodejs";
export const maxDuration = 60;

function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: string[],
): NextResponse {
  return NextResponse.json(
    ReminderErrorResponseSchema.parse({ error: { code, message, details } }),
    { status },
  );
}

export async function POST(
  request: Request,
  routeContext: { params: Promise<{ batchId: string }> },
) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = payload ? await resolveSessionContext(payload) : null;
    if (!context) {
      return errorResponse(401, "UNAUTHENTICATED", "Sign in to send claim reminders");
    }
    const { batchId } = await routeContext.params;
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
    }
    const parsed = ManualReminderRequestSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        400,
        "VALIDATION_FAILED",
        "Invalid reminder request",
        parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
      );
    }
    const result = await sendManualBatchReminders(context, batchId, parsed.data);
    return NextResponse.json(ManualReminderResponseSchema.parse(result), { status: 200 });
  } catch (error) {
    if (error instanceof AuthDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof ReminderDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof z.ZodError) {
      return errorResponse(
        400,
        "VALIDATION_FAILED",
        error.issues.map((issue) => issue.message).join("; "),
      );
    }
    return errorResponse(
      500,
      "REMINDER_SEND_FAILED",
      error instanceof Error ? error.message : "Could not send claim reminder",
    );
  }
}
