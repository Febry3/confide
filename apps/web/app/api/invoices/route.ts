import { NextResponse } from "next/server";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { resolveRequestOrgContext } from "@/lib/auth/service";
import { InvoiceCreateRequestSchema, InvoiceErrorResponseSchema } from "@/lib/invoices/schema";
import {
  InvoiceDomainError,
  createInvoiceForOrg,
  listInvoicesForOrg,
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

export async function GET(request: Request) {
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = await resolveRequestOrgContext(payload);
    return NextResponse.json(await listInvoicesForOrg(context.org.id), { status: 200 });
  } catch (error) {
    return errorResponse(
      500,
      "INVOICE_LIST_FAILED",
      error instanceof Error ? error.message : "Could not list invoices",
    );
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
  }
  const parsed = InvoiceCreateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_FAILED",
      "Invalid invoice request",
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = await resolveRequestOrgContext(payload);
    const actorEmail = context.user?.email ?? "demo@confide.test";
    const invoice = await createInvoiceForOrg(context.org.id, actorEmail, parsed.data);
    return NextResponse.json(invoice, { status: 201 });
  } catch (error) {
    if (error instanceof InvoiceDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "INVOICE_CREATE_FAILED",
      error instanceof Error ? error.message : "Could not create invoice",
    );
  }
}
