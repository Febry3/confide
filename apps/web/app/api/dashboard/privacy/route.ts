import { NextResponse } from "next/server";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { resolveRequestOrgContext } from "@/lib/auth/service";
import { PrivacyErrorResponseSchema } from "@/lib/privacy/schema";
import { PrivacyDomainError, buildPrivacyExplorer } from "@/lib/privacy/service";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const batchId = url.searchParams.get("batchId") ?? undefined;
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = await resolveRequestOrgContext(payload);
    const data = await buildPrivacyExplorer(context.org.id, batchId || undefined);
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    if (error instanceof PrivacyDomainError) {
      return NextResponse.json(
        PrivacyErrorResponseSchema.parse({
          error: { code: error.code, message: error.message },
        }),
        { status: error.status },
      );
    }
    return NextResponse.json(
      PrivacyErrorResponseSchema.parse({
        error: {
          code: "PRIVACY_EXPLORER_FAILED",
          message: error instanceof Error ? error.message : "Could not build privacy explorer data",
        },
      }),
      { status: 500 },
    );
  }
}
