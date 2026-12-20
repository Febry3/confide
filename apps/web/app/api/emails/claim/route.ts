import { NextResponse } from "next/server";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { resolveRequestOrgContext } from "@/lib/auth/service";
import {
  BulkEmailDispatchResponseSchema,
  EmailErrorResponseSchema,
  SendClaimEmailRequestSchema,
} from "@/lib/email/schema";
import { EmailDomainError } from "@/lib/email/errors";
import { sendClaimEmails } from "@/lib/email/service";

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
  const parsed = SendClaimEmailRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_FAILED",
      "Invalid claim email request",
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  try {
    const payload = getSessionPayloadFromRequest(request);
    const context = await resolveRequestOrgContext(payload);
    const actorEmail = context.user?.email ?? "demo@confide.test";
    const result = await sendClaimEmails(context.org.id, actorEmail, parsed.data);
    if (parsed.data.invoiceId) {
      const single = result.emails[0];
      if (!single) {
        return errorResponse(500, "EMAIL_DISPATCH_FAILED", "No claim email was dispatched");
      }
      return NextResponse.json(single, { status: 201 });
    }
    return NextResponse.json(
      BulkEmailDispatchResponseSchema.parse({
        count: result.emails.length,
        emails: result.emails,
        dispatched: result.emails,
      }),
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof EmailDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "EMAIL_DISPATCH_FAILED",
      error instanceof Error ? error.message : "Could not dispatch claim emails",
    );
  }
}
