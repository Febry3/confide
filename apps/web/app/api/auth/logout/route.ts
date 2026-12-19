import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { cookieOptions, getSessionPayloadFromRequest } from "@/lib/auth/session";
import { recordAuditEvent, resolveSessionContext } from "@/lib/auth/service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const payload = getSessionPayloadFromRequest(request);
  const context = payload ? await resolveSessionContext(payload) : null;
  if (context) {
    await recordAuditEvent({
      orgId: context.activeOrg.id,
      actorEmail: context.user.email,
      type: "AUTH_SIGN_OUT",
      summary: `${context.user.name} signed out`,
    });
  }
  const response = NextResponse.json({ ok: true }, { status: 200 });
  response.cookies.set(SESSION_COOKIE_NAME, "", { ...cookieOptions(), maxAge: 0 });
  return response;
}
