import { NextResponse } from "next/server";
import { AuditEventListResponseSchema } from "@/lib/auth/schema";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { listAuditEvents, resolveRequestOrgContext } from "@/lib/auth/service";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const payload = getSessionPayloadFromRequest(request);
  const context = await resolveRequestOrgContext(payload);
  return NextResponse.json(
    AuditEventListResponseSchema.parse({
      events: await listAuditEvents(context.org.id, 200),
    }),
    { status: 200 },
  );
}
