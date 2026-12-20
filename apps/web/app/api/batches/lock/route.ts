import { NextResponse } from "next/server";
import {
  BatchErrorResponseSchema,
  BatchLockRequestSchema,
} from "@/lib/batches/schema";
import { BatchDomainError, lockBatch } from "@/lib/batches/lock-service";
import { DraftDomainError, lockPayrollDraft } from "@/lib/drafts/service";
import { FxDomainError } from "@/lib/fx/service";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { recordAuditEvent, resolveRequestOrgContext, resolveSessionContext } from "@/lib/auth/service";
import { isAuditorRole } from "@/lib/auth/roles";

export const runtime = "nodejs";
export const maxDuration = 60;

function errorResponse(status: number, code: string, message: string, details?: string[]): NextResponse {
  return NextResponse.json(
    BatchErrorResponseSchema.parse({
      error: { code, message, details },
    }),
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

  if (
    typeof body === "object" &&
    body !== null &&
    "draftId" in body &&
    typeof body.draftId === "string"
  ) {
    const payload = getSessionPayloadFromRequest(request);
    const context = payload ? await resolveSessionContext(payload) : null;
    if (!context) {
      return errorResponse(401, "UNAUTHENTICATED", "Sign in to lock an approved payroll draft");
    }
    try {
      const result = await lockPayrollDraft(context, body.draftId);
      return NextResponse.json(result, {
        status: result.batch.status === "pending" ? 202 : 201,
      });
    } catch (error) {
      if (error instanceof DraftDomainError) {
        return errorResponse(error.status, error.code, error.message, error.details);
      }
      if (error instanceof BatchDomainError) {
        return errorResponse(error.status, error.code, error.message, error.details);
      }
      if (error instanceof FxDomainError) {
        return errorResponse(error.status, error.code, error.message, error.details);
      }
      return errorResponse(
        500,
        "DRAFT_LOCK_FAILED",
        error instanceof Error ? error.message : "Could not lock payroll draft",
      );
    }
  }

  const parsed = BatchLockRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "VALIDATION_FAILED",
      "Invalid batch lock request",
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    );
  }
  try {
    const payload = getSessionPayloadFromRequest(request);
    const orgContext = await resolveRequestOrgContext(payload);
    if (orgContext.authenticated) {
      if (!orgContext.role || isAuditorRole(orgContext.role)) {
        return errorResponse(
          403,
          "ROLE_FORBIDDEN",
          "Compliance Auditor is read-only and cannot lock batches",
        );
      }
    }
    const result = await lockBatch(parsed.data, {
      orgId: orgContext.org.id,
      policyCapUsd: orgContext.org.defaultPolicyCapUsd,
    });
    const actorEmail = orgContext.user?.email ?? "demo@confide.test";
    await recordAuditEvent({
      orgId: orgContext.org.id,
      actorEmail,
      type: "BATCH_LOCKED",
      summary:
        result.status === "pending"
          ? `Batch ${result.batchId} created with Fystack MPC funding pending approval`
          : `Locked batch ${result.batchId} (${result.totalUsdc} USDC) into Trustless Work escrow`,
      metadata: {
        batchId: result.batchId,
        totalUsdcStroops: result.totalUsdcStroops,
        status: result.status,
        fystackTransferId: result.fystack.transferId,
        fystackIdempotencyKey: result.fystack.idempotencyKey,
        fystackStatus: result.fystack.status,
      },
    });
    if (result.status === "completed" && result.fystack.status === "EXECUTED") {
      await recordAuditEvent({
        orgId: orgContext.org.id,
        actorEmail,
        type: "MPC_FUNDING_EXECUTED",
        summary: `Fystack MPC funding transfer ${result.fystack.transferId} executed for batch ${result.batchId}`,
        metadata: {
          batchId: result.batchId,
          transferId: result.fystack.transferId,
          idempotencyKey: result.fystack.idempotencyKey,
        },
      });
    }
    return NextResponse.json(result, { status: result.status === "pending" ? 202 : 201 });
  } catch (error) {
    if (error instanceof BatchDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof FxDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      error instanceof Error ? error.message : "Unexpected batch lock failure",
    );
  }
}
