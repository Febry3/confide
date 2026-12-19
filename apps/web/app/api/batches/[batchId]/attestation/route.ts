import { NextResponse } from "next/server";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { recordAuditEvent, resolveRequestOrgContext } from "@/lib/auth/service";
import { DashboardErrorResponseSchema } from "@/lib/dashboard/schema";
import {
  DashboardDomainError,
  getComplianceAttestation,
} from "@/lib/dashboard/service";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ batchId: string }> },
) {
  const { batchId } = await context.params;
  try {
    const payload = getSessionPayloadFromRequest(request);
    const orgContext = await resolveRequestOrgContext(payload);
    const attestation = await getComplianceAttestation(orgContext.org.id, batchId);
    await recordAuditEvent({
      orgId: orgContext.org.id,
      actorEmail: orgContext.user?.email ?? "demo@confide.test",
      type: "COMPLIANCE_ATTESTATION_EXPORTED",
      summary: `Exported Zero-PII Compliance Attestation for batch ${batchId}`,
      metadata: { batchId, spentNullifierCount: attestation.spentNullifierCount.toString() },
    });
    return new NextResponse(`${JSON.stringify(attestation, null, 2)}\n`, {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="confide-compliance-attestation-${batchId}.json"`,
      },
    });
  } catch (error) {
    if (error instanceof DashboardDomainError) {
      return NextResponse.json(
        DashboardErrorResponseSchema.parse({
          error: { code: error.code, message: error.message, details: error.details },
        }),
        { status: error.status },
      );
    }
    return NextResponse.json(
      DashboardErrorResponseSchema.parse({
        error: {
          code: "ATTESTATION_FAILED",
          message: error instanceof Error ? error.message : "Could not export compliance attestation",
        },
      }),
      { status: 500 },
    );
  }
}
