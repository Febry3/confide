import { NextResponse } from "next/server";
import { DEMO_ORG_ID } from "@/lib/auth/constants";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { SessionResponseSchema } from "@/lib/auth/schema";
import { DemoRoleSchema } from "@/lib/auth/roles";
import { cookieOptions, createSessionToken } from "@/lib/auth/session";
import {
  buildSessionResponse,
  demoLogin,
  demoLoginForRole,
  recordAuditEvent,
} from "@/lib/auth/service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    let role: "maker" | "checker" | "auditor" | null = null;
    const url = new URL(request.url);
    const roleParam = url.searchParams.get("role");
    if (roleParam) {
      const parsed = DemoRoleSchema.safeParse(roleParam);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: {
              code: "VALIDATION_FAILED",
              message: "role must be maker, checker or auditor",
            },
          },
          { status: 400 },
        );
      }
      role = parsed.data;
    } else {
      const raw = await request.text();
      if (raw.trim() !== "") {
        try {
          const body: unknown = JSON.parse(raw);
          if (
            typeof body === "object" &&
            body !== null &&
            "role" in body &&
            body.role !== undefined &&
            body.role !== null
          ) {
            const parsed = DemoRoleSchema.safeParse(body.role);
            if (!parsed.success) {
              return NextResponse.json(
                {
                  error: {
                    code: "VALIDATION_FAILED",
                    message: "role must be maker, checker or auditor",
                  },
                },
                { status: 400 },
              );
            }
            role = parsed.data;
          }
        } catch {
          return NextResponse.json(
            { error: { code: "INVALID_JSON", message: "Request body must be valid JSON" } },
            { status: 400 },
          );
        }
      }
    }
    const { user, org } = role ? await demoLoginForRole(role) : await demoLogin();
    const token = createSessionToken(user.id, org.id);
    await recordAuditEvent({
      orgId: role ? DEMO_ORG_ID : org.id,
      actorEmail: user.email,
      actorName: user.name,
      type: "AUTH_SIGN_IN",
      summary: role
        ? `${user.name} entered the ${role} demo workspace`
        : `${user.name} entered the demo workspace`,
      metadata: { mode: role ? `demo-${role}` : "demo" },
    });
    const response = SessionResponseSchema.parse(
      await buildSessionResponse(user, org.id),
    );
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
