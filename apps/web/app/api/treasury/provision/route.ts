import { NextResponse } from "next/server";
import { TreasuryErrorResponseSchema, TreasuryWalletSummarySchema } from "@/lib/fystack/schema";
import { TreasuryDomainError } from "@/lib/fystack/errors";
import { provisionTreasuryWallet } from "@/lib/fystack/service";

export const runtime = "nodejs";
export const maxDuration = 60;

function errorResponse(status: number, code: string, message: string, details?: string[]): NextResponse {
  return NextResponse.json(
    TreasuryErrorResponseSchema.parse({ error: { code, message, details } }),
    { status },
  );
}

export async function POST() {
  try {
    const wallet = TreasuryWalletSummarySchema.parse(await provisionTreasuryWallet());
    return NextResponse.json(wallet, { status: 201 });
  } catch (error) {
    if (error instanceof TreasuryDomainError) {
      return errorResponse(
        error.status,
        error.code,
        error.message,
        error.details.length > 0 ? error.details : undefined,
      );
    }
    return errorResponse(
      500,
      "TREASURY_PROVISION_FAILED",
      error instanceof Error ? error.message : "Unexpected treasury provisioning failure",
    );
  }
}
