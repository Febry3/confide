import { NextResponse } from "next/server";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { resolveRequestOrgContext } from "@/lib/auth/service";
import { EmailErrorResponseSchema } from "@/lib/email/schema";
import { listEmailsForOrg } from "@/lib/email/service";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = await resolveRequestOrgContext(payload);
    return NextResponse.json(await listEmailsForOrg(context.org.id), { status: 200 });
  } catch (error) {
    return NextResponse.json(
      EmailErrorResponseSchema.parse({
        error: {
          code: "EMAIL_LIST_FAILED",
          message: error instanceof Error ? error.message : "Could not list emails",
        },
      }),
      { status: 500 },
    );
  }
}
