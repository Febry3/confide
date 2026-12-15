import { NextResponse } from "next/server";
import { ClaimErrorResponseSchema, ClaimStatusResponseSchema } from "@/lib/claims/schema";
import { ClaimDomainError, isClaimNullifierUsed } from "@/lib/claims/service";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const batchId = url.searchParams.get("batchId") ?? "";
  const nullifierHex = url.searchParams.get("nullifierHex") ?? "";
  if (!batchId || !nullifierHex) {
    return NextResponse.json(
      ClaimErrorResponseSchema.parse({
        error: { code: "VALIDATION_FAILED", message: "batchId and nullifierHex are required" },
      }),
      { status: 400 },
    );
  }
  try {
    const used = await isClaimNullifierUsed(batchId, nullifierHex);
    return NextResponse.json(ClaimStatusResponseSchema.parse({ used }), { status: 200 });
  } catch (error) {
    if (error instanceof ClaimDomainError) {
      return NextResponse.json(
        ClaimErrorResponseSchema.parse({ error: { code: error.code, message: error.message } }),
        { status: error.status },
      );
    }
    return NextResponse.json(
      ClaimErrorResponseSchema.parse({
        error: {
          code: "INTERNAL_ERROR",
          message: error instanceof Error ? error.message : "Unexpected claim status failure",
        },
      }),
      { status: 500 },
    );
  }
}
