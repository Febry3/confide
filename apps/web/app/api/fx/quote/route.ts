import { NextResponse } from "next/server";
import { FxErrorResponseSchema, FxQuoteRequestSchema } from "@/lib/fx/schema";
import { FxDomainError, quoteBatch } from "@/lib/fx/service";

export const runtime = "nodejs";
export const maxDuration = 60;

function fxError(error: FxDomainError): NextResponse {
  return NextResponse.json(
    FxErrorResponseSchema.parse({
      error: {
        code: error.code,
        message: error.message,
        details: error.details.length > 0 ? error.details : undefined,
        solvency: error.solvency,
      },
    }),
    { status: error.status },
  );
}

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
  const parsed = FxQuoteRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      FxErrorResponseSchema.parse({
        error: {
          code: "VALIDATION_FAILED",
          message: "Invalid FX quote request",
          details: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
        },
      }),
      { status: 400 },
    );
  }
  try {
    const response = await quoteBatch(parsed.data.items);
    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    if (error instanceof FxDomainError) return fxError(error);
    return NextResponse.json(
      FxErrorResponseSchema.parse({
        error: {
          code: "INTERNAL_ERROR",
          message: error instanceof Error ? error.message : "Unexpected FX pricing failure",
        },
      }),
      { status: 500 },
    );
  }
}
