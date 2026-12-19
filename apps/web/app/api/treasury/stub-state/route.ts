import { NextResponse } from "next/server";
import { StubStateUpdateSchema, TreasuryErrorResponseSchema } from "@/lib/fystack/schema";
import { TreasuryDomainError } from "@/lib/fystack/errors";
import { readStubTreasuryState, updateStubTreasuryState } from "@/lib/fystack/service";

export const runtime = "nodejs";

function errorResponse(status: number, code: string, message: string, details?: string[]): NextResponse {
  return NextResponse.json(
    TreasuryErrorResponseSchema.parse({ error: { code, message, details } }),
    { status },
  );
}

function handleError(error: unknown): NextResponse {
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
    "STUB_STATE_FAILED",
    error instanceof Error ? error.message : "Unexpected stub state failure",
  );
}

export async function GET() {
  try {
    return NextResponse.json(await readStubTreasuryState(), { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}

export async function PUT(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
  }
  const parsed = StubStateUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_FAILED",
      "Invalid stub treasury state update",
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  try {
    return NextResponse.json(await updateStubTreasuryState(parsed.data), { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}
