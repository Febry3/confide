import { NextResponse } from "next/server";
import {
  FxErrorResponseSchema,
  SolvencyRequestSchema,
  SolvencyResultSchema,
} from "@/lib/fx/schema";
import { FxDomainError, quoteBatch } from "@/lib/fx/service";
import { verifySolvency } from "@/lib/fx/math";
import { ensureTreasuryWallet } from "@/lib/fystack/service";
import { evaluateTreasuryCoverage } from "@/lib/fystack/solvency";
import { TreasuryDomainError } from "@/lib/fystack/errors";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      FxErrorResponseSchema.parse({
        error: { code: "INVALID_JSON", message: "Request body must be valid JSON" },
      }),
      { status: 400 },
    );
  }
  const parsed = SolvencyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      FxErrorResponseSchema.parse({
        error: {
          code: "VALIDATION_FAILED",
          message: "Invalid solvency request",
          details: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
        },
      }),
      { status: 400 },
    );
  }
  try {
    const fx = await quoteBatch(parsed.data.items);
    if (!fx.valid) {
      return NextResponse.json(
        FxErrorResponseSchema.parse({
          error: {
            code: "INVALID_FX_QUOTES",
            message: "Cannot verify solvency while FX quotes are unavailable or stale",
            details: fx.errors.map((issue) => `${issue.code}: ${issue.message}`),
          },
        }),
        { status: 422 },
      );
    }
    const solvency = SolvencyResultSchema.parse(
      verifySolvency(
        fx.quotes.map((quote) => quote.amountUsdcStroops),
        parsed.data.fundingTotalStroops,
      ),
    );
    if (!solvency.balanced) {
      return NextResponse.json(
        FxErrorResponseSchema.parse({
          error: {
            code: "SOLVENCY_MISMATCH",
            message: `Batch funding ${solvency.fundingTotalStroops} stroops does not equal leaf sum ${solvency.leafSumStroops} stroops`,
            details: [`difference: ${solvency.differenceStroops} stroops`],
            solvency,
          },
        }),
        { status: 422 },
      );
    }

    const wallet = await ensureTreasuryWallet();
    const coverage = evaluateTreasuryCoverage(wallet, solvency.fundingTotalStroops);
    const extendedSolvency = SolvencyResultSchema.parse({ ...solvency, ...coverage });

    if (!coverage.treasuryTrustlineActive) {
      return NextResponse.json(
        FxErrorResponseSchema.parse({
          error: {
            code: "TREASURY_TRUSTLINE_INACTIVE",
            message:
              "Fystack MPC Treasury USDC trustline is not active. Enable the Stellar Testnet USDC trustline before locking escrow.",
            details: [
              `treasuryWalletId: ${coverage.treasuryWalletId}`,
              `treasuryStellarAddress: ${coverage.treasuryStellarAddress}`,
              `treasuryUsdcStroops: ${coverage.treasuryUsdcStroops}`,
            ],
            solvency: extendedSolvency,
          },
        }),
        { status: 422 },
      );
    }
    if (!coverage.treasurySufficient) {
      return NextResponse.json(
        FxErrorResponseSchema.parse({
          error: {
            code: "TREASURY_INSUFFICIENT_BALANCE",
            message: `Fystack MPC Treasury USDC balance ${coverage.treasuryUsdcStroops} stroops is below the required batch total ${extendedSolvency.fundingTotalStroops} stroops (shortfall ${coverage.shortfallStroops} stroops).`,
            details: [
              `shortfallStroops: ${coverage.shortfallStroops}`,
              `treasuryUsdcStroops: ${coverage.treasuryUsdcStroops}`,
              `requiredStroops: ${extendedSolvency.fundingTotalStroops}`,
            ],
            solvency: extendedSolvency,
          },
        }),
        { status: 422 },
      );
    }
    return NextResponse.json({ solvency: extendedSolvency, treasury: wallet }, { status: 200 });
  } catch (error) {
    if (error instanceof FxDomainError) {
      return NextResponse.json(
        FxErrorResponseSchema.parse({
          error: {
            code: error.code,
            message: error.message,
            details: error.details.length > 0 ? error.details : undefined,
          },
        }),
        { status: error.status },
      );
    }
    if (error instanceof TreasuryDomainError) {
      return NextResponse.json(
        FxErrorResponseSchema.parse({
          error: {
            code: error.code,
            message: error.message,
            details: error.details.length > 0 ? error.details : undefined,
          },
        }),
        { status: error.status },
      );
    }
    return NextResponse.json(
      FxErrorResponseSchema.parse({
        error: {
          code: "INTERNAL_ERROR",
          message: error instanceof Error ? error.message : "Unexpected solvency failure",
        },
      }),
      { status: 500 },
    );
  }
}
