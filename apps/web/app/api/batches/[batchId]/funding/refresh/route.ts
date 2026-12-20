import { NextResponse } from "next/server";
import { BatchErrorResponseSchema } from "@/lib/batches/schema";
import { BatchDomainError, refreshPendingBatchFunding } from "@/lib/batches/lock-service";
import { FxDomainError } from "@/lib/fx/service";
import { batchOrgId } from "@/lib/batches/schema";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { recordAuditEvent, resolveRequestOrgContext } from "@/lib/auth/service";
import { getDb } from "@/lib/db/client";
import { getPendingBatchById } from "@/lib/db/repositories/batches";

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

async function handleRefresh(request: Request, batchId: string): Promise<NextResponse> {
  const db = await getDb();
  const pendingBefore = await getPendingBatchById(db, batchId);
  const payload = getSessionPayloadFromRequest(request);
  const orgContext = await resolveRequestOrgContext(payload);
  const actorEmail = orgContext.user?.email ?? "demo@confide.test";
  try {
    const result = await refreshPendingBatchFunding(batchId);
    if (pendingBefore && result.status === "completed") {
      const orgId = batchOrgId(pendingBefore);
      await recordAuditEvent({
        orgId,
        actorEmail,
        type: "MPC_FUNDING_EXECUTED",
        summary: `Fystack MPC funding transfer ${result.fystack.transferId} executed for batch ${batchId}`,
        metadata: {
          batchId,
          transferId: result.fystack.transferId,
          idempotencyKey: result.fystack.idempotencyKey,
        },
      });
      await recordAuditEvent({
        orgId,
        actorEmail,
        type: "BATCH_LOCKED",
        summary: `Locked batch ${batchId} (${result.totalUsdc} USDC) into Trustless Work escrow`,
        metadata: {
          batchId,
          totalUsdcStroops: result.totalUsdcStroops,
          fystackTransferId: result.fystack.transferId,
        },
      });
    }
    return NextResponse.json(result, { status: result.status === "pending" ? 202 : 200 });
  } catch (error) {
    if (pendingBefore) {
      await recordAuditEvent({
        orgId: batchOrgId(pendingBefore),
        actorEmail,
        type: "MPC_FUNDING_FAILED",
        summary: `Fystack MPC funding did not complete for batch ${batchId}`,
        metadata: { batchId },
      });
    }
    if (error instanceof BatchDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    if (error instanceof FxDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      error instanceof Error ? error.message : "Unexpected funding status refresh failure",
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ batchId: string }> },
): Promise<NextResponse> {
  const { batchId } = await context.params;
  return handleRefresh(request, batchId);
}

export async function GET(
  request: Request,
  context: { params: Promise<{ batchId: string }> },
): Promise<NextResponse> {
  const { batchId } = await context.params;
  return handleRefresh(request, batchId);
}
