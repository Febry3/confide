import { NextResponse } from "next/server";
import { SessionResponseSchema } from "@/lib/auth/schema";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { buildSessionResponse, resolveSessionContext } from "@/lib/auth/service";
import { readStore } from "@/lib/store";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const payload = getSessionPayloadFromRequest(request);
  const context = payload ? resolveSessionContext(payload) : null;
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
  const store = readStore();
  const response = buildSessionResponse(store, context.user, context.activeOrg.id);
  return NextResponse.json(response, { status: 200 });
}
