import { NextResponse } from "next/server";
import { AuthDomainError, resolveSessionContext } from "@/lib/auth/service";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { ScheduleErrorResponseSchema } from "@/lib/schedules/schema";
import { listNotifications } from "@/lib/schedules/service";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = payload ? await resolveSessionContext(payload) : null;
    if (!context) {
      return NextResponse.json(
        ScheduleErrorResponseSchema.parse({
          error: { code: "UNAUTHENTICATED", message: "Sign in to view notifications" },
        }),
        { status: 401 },
      );
    }
    return NextResponse.json({ notifications: await listNotifications(context) }, { status: 200 });
  } catch (error) {
    if (error instanceof AuthDomainError) {
      return NextResponse.json(
        ScheduleErrorResponseSchema.parse({
          error: { code: error.code, message: error.message },
        }),
        { status: error.status },
      );
    }
    return NextResponse.json(
      ScheduleErrorResponseSchema.parse({
        error: {
          code: "NOTIFICATIONS_FAILED",
          message: error instanceof Error ? error.message : "Could not list notifications",
        },
      }),
      { status: 500 },
    );
  }
}
