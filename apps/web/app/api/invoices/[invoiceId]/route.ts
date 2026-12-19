import { NextResponse } from "next/server";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { resolveRequestOrgContext } from "@/lib/auth/service";
import {
  InvoiceErrorResponseSchema,
  InvoiceUpdateRequestSchema,
} from "@/lib/invoices/schema";
import {
  InvoiceDomainError,
  getInvoiceForOrg,
  updateInvoiceForOrg,
} from "@/lib/invoices/service";

export const runtime = "nodejs";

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

export async function GET(
  request: Request,
  context: { params: Promise<{ invoiceId: string }> },
) {
  const { invoiceId } = await context.params;
  try {
    const payload = getSessionPayloadFromRequest(request);
    const orgContext = await resolveRequestOrgContext(payload);
    return NextResponse.json(await getInvoiceForOrg(orgContext.org.id, decodeURIComponent(invoiceId)), {
      status: 200,
    });
  } catch (error) {
    if (error instanceof InvoiceDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "INVOICE_READ_FAILED",
      error instanceof Error ? error.message : "Could not read invoice",
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ invoiceId: string }> },
) {
  const { invoiceId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
  }
  const parsed = InvoiceUpdateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_FAILED",
      "Invalid invoice update",
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  try {
    const payload = getSessionPayloadFromRequest(request);
    const orgContext = await resolveRequestOrgContext(payload);
    const invoice = await updateInvoiceForOrg(
      orgContext.org.id,
      decodeURIComponent(invoiceId),
      parsed.data,
    );
    return NextResponse.json(invoice, { status: 200 });
  } catch (error) {
    if (error instanceof InvoiceDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "INVOICE_UPDATE_FAILED",
      error instanceof Error ? error.message : "Could not update invoice",
    );
  }
}
