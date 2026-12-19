import { NextResponse } from "next/server";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { resolveRequestOrgContext } from "@/lib/auth/service";
import { DashboardErrorResponseSchema } from "@/lib/dashboard/schema";
import { getBatchListForOrg } from "@/lib/dashboard/service";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = await resolveRequestOrgContext(payload);
    return NextResponse.json(await getBatchListForOrg(context.org.id), { status: 200 });
  } catch (error) {
    return NextResponse.json(
      DashboardErrorResponseSchema.parse({
        error: {
          code: "BATCH_LIST_FAILED",
          message: error instanceof Error ? error.message : "Could not list batches",
        },
      }),
      { status: 500 },
    );
  }
}
