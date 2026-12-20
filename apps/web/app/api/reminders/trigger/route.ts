import { NextResponse } from "next/server";
import { ReminderErrorResponseSchema, ReminderTriggerResponseSchema } from "@/lib/reminders/schema";
import { processClaimReminders } from "@/lib/reminders/service";
import { verifySchedulerSecret } from "@/lib/security/trigger";

export const runtime = "nodejs";
export const maxDuration = 60;

async function handleTrigger(request: Request): Promise<NextResponse> {
  const auth = verifySchedulerSecret(request);
  if (!auth.ok) {
    return NextResponse.json(
      ReminderErrorResponseSchema.parse({
        error: { code: auth.code, message: auth.message },
      }),
      { status: auth.status },
    );
  }
  try {
    const result = await processClaimReminders();
    return NextResponse.json(ReminderTriggerResponseSchema.parse(result), { status: 200 });
  } catch (error) {
    return NextResponse.json(
      ReminderErrorResponseSchema.parse({
        error: {
          code: "REMINDER_TRIGGER_FAILED",
          message: error instanceof Error ? error.message : "Could not process claim reminders",
        },
      }),
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  return handleTrigger(request);
}

export async function GET(request: Request) {
  return handleTrigger(request);
}
