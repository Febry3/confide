import { NextResponse } from "next/server";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { resolveRequestOrgContext } from "@/lib/auth/service";
import { EmailErrorResponseSchema } from "@/lib/email/schema";
import { EmailDomainError } from "@/lib/email/errors";
import { UpdateClaimContactsRequestSchema } from "@/lib/email/schema";
import { attachClaimEmails } from "@/lib/email/service";
import { getManagedBatchDetail } from "@/lib/dashboard/service";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ batchId: string }> },
) {
  const { batchId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      EmailErrorResponseSchema.parse({
        error: { code: "INVALID_JSON", message: "Request body must be valid JSON" },
      }),
      { status: 400 },
    );
  }
  const parsed = UpdateClaimContactsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      EmailErrorResponseSchema.parse({
        error: {
          code: "VALIDATION_FAILED",
          message: "Invalid contractor contacts update",
          details: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
        },
      }),
      { status: 400 },
    );
  }
  try {
    const payload = getSessionPayloadFromRequest(request);
    const orgContext = await resolveRequestOrgContext(payload);
    await attachClaimEmails(orgContext.org.id, batchId, parsed.data.contacts);
    const detail = await getManagedBatchDetail(orgContext.org.id, batchId);
    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    if (error instanceof EmailDomainError) {
      return NextResponse.json(
        EmailErrorResponseSchema.parse({
          error: { code: error.code, message: error.message, details: error.details },
        }),
        { status: error.status },
      );
    }
    return NextResponse.json(
      EmailErrorResponseSchema.parse({
        error: {
          code: "CONTACTS_UPDATE_FAILED",
          message: error instanceof Error ? error.message : "Could not update contractor emails",
        },
      }),
      { status: 500 },
    );
  }
}
