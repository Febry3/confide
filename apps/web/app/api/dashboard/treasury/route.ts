import { NextResponse } from "next/server";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { resolveRequestOrgContext } from "@/lib/auth/service";
import { TreasuryConsoleErrorResponseSchema } from "@/lib/treasury-console/schema";
import { getTreasuryConsoleData } from "@/lib/treasury-console/service";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = await resolveRequestOrgContext(payload);
    const data = await getTreasuryConsoleData(context.org.id);
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      TreasuryConsoleErrorResponseSchema.parse({
        error: {
          code: "TREASURY_CONSOLE_FAILED",
          message: error instanceof Error ? error.message : "Could not load treasury console",
        },
      }),
      { status: 500 },
    );
  }
}
