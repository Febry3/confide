import { NextResponse } from "next/server";
import { ScheduleErrorResponseSchema, ScheduleTriggerResponseSchema } from "@/lib/schedules/schema";
import { processDueSchedules } from "@/lib/schedules/service";
import { verifySchedulerSecret } from "@/lib/security/trigger";

export const runtime = "nodejs";
export const maxDuration = 60;

async function handleTrigger(request: Request): Promise<NextResponse> {
  const auth = verifySchedulerSecret(request);
  if (!auth.ok) {
    return NextResponse.json(
      ScheduleErrorResponseSchema.parse({
        error: { code: auth.code, message: auth.message },
      }),
      { status: auth.status },
    );
  }
  try {
    const result = await processDueSchedules();
    return NextResponse.json(ScheduleTriggerResponseSchema.parse(result), { status: 200 });
  } catch (error) {
    return NextResponse.json(
      ScheduleErrorResponseSchema.parse({
        error: {
          code: "SCHEDULE_TRIGGER_FAILED",
          message: error instanceof Error ? error.message : "Could not process due schedules",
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
