import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { SessionResponseSchema } from "@/lib/auth/schema";
import { cookieOptions, createSessionToken } from "@/lib/auth/session";
import {
  buildSessionResponse,
  demoLogin,
  recordAuditEvent,
} from "@/lib/auth/service";
import { readStore } from "@/lib/store";

export const runtime = "nodejs";

export async function POST() {
  try {
    const { user, org } = demoLogin();
    const token = createSessionToken(user.id, org.id);
    recordAuditEvent({
      orgId: org.id,
      actorEmail: user.email,
      type: "AUTH_SIGN_IN",
      summary: `${user.name} entered the demo workspace`,
      metadata: { mode: "demo" },
    });
    const store = readStore();
    const response = SessionResponseSchema.parse(buildSessionResponse(store, user, org.id));
    const next = NextResponse.json(response, { status: 200 });
    next.cookies.set(SESSION_COOKIE_NAME, token, cookieOptions());
    return next;
  } catch (error) {
    return NextResponse.json(
      {
        error: {
          code: "DEMO_LOGIN_FAILED",
          message: error instanceof Error ? error.message : "Demo login failed",
        },
      },
      { status: 500 },
    );
  }
}
