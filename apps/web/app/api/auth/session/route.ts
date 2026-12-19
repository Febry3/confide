import { NextResponse } from "next/server";
import { SessionResponseSchema } from "@/lib/auth/schema";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { buildSessionResponse, resolveSessionContext } from "@/lib/auth/service";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const payload = getSessionPayloadFromRequest(request);
  const context = payload ? await resolveSessionContext(payload) : null;
  if (!context) {
    return NextResponse.json(
      SessionResponseSchema.parse({
        authenticated: false,
        user: null,
        activeOrg: null,
        organizations: [],
      }),
      { status: 200 },
    );
  }
  const response = await buildSessionResponse(context.user, context.activeOrg.id);
  return NextResponse.json(response, { status: 200 });
}
