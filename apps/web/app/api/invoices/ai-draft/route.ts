import { NextResponse } from "next/server";
import { AiDraftRequestSchema, InvoiceErrorResponseSchema } from "@/lib/invoices/schema";
import { InvoiceDomainError, generateInvoiceDraft } from "@/lib/invoices/service";

export const runtime = "nodejs";
export const maxDuration = 60;

function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: string[],
): NextResponse {
  return NextResponse.json(
    InvoiceErrorResponseSchema.parse({ error: { code, message, details } }),
    { status },
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
  }
  const parsed = AiDraftRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_FAILED",
      "Invalid AI draft request",
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  try {
    const response = await generateInvoiceDraft(parsed.data.prompt);
    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    if (error instanceof InvoiceDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "AI_DRAFT_FAILED",
      error instanceof Error ? error.message : "Could not generate invoice draft",
    );
  }
}
