import { NextResponse } from "next/server";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { resolveRequestOrgContext } from "@/lib/auth/service";
import { EmailErrorResponseSchema, SendInvoiceEmailRequestSchema } from "@/lib/email/schema";
import { EmailDomainError } from "@/lib/email/errors";
import { sendInvoiceEmail } from "@/lib/email/service";
import { InvoiceDomainError } from "@/lib/invoices/service";

export const runtime = "nodejs";
export const maxDuration = 60;

function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: string[],
): NextResponse {
  return NextResponse.json(
    EmailErrorResponseSchema.parse({ error: { code, message, details } }),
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
  const parsed = SendInvoiceEmailRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_FAILED",
      "Invalid invoice email request",
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = await resolveRequestOrgContext(payload);
    const actorEmail = context.user?.email ?? "demo@confide.test";
    const record = await sendInvoiceEmail(
      context.org.id,
      actorEmail,
      parsed.data.invoiceId,
      parsed.data.recipientEmail,
    );
    return NextResponse.json(record, { status: 201 });
  } catch (error) {
    if (error instanceof EmailDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof InvoiceDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "EMAIL_DISPATCH_FAILED",
      error instanceof Error ? error.message : "Could not dispatch invoice email",
    );
  }
}
