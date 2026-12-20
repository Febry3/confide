import crypto from "node:crypto";
import { getDb } from "../db/client";
import { recordAuditEvent, getOrganizationById } from "../auth/service";
import type { SessionContext } from "../auth/service";
import { isApproverRole, isMakerRole, roleLabel } from "../auth/roles";
import { validateAuditItems } from "../audit/validator";
import { countAnomalies } from "../audit/validator";
import type { AuditedPayoutItem, ExtractedPayoutItem } from "../audit/schema";
import { quoteBatch, FxDomainError } from "../fx/service";
import { formatStroops } from "../fx/math";
import { getReflectorAdapter } from "../fx/reflector-adapter";
import type { ReflectorOracleAdapter } from "../fx/reflector-adapter";
import { getEscrowAdapter } from "../adapters/escrow-adapter";
import { getSorobanVerifierAdapter } from "../adapters/soroban-verifier-adapter";
import { getFystackTreasuryAdapter } from "../adapters/fystack-treasury-adapter";
import { BatchDomainError, lockBatch } from "../batches/lock-service";
import type { BatchLockResult } from "../batches/schema";
import { findPayeeById } from "../db/repositories/payees";
import { findInvoiceForOrg } from "../db/repositories/invoices";
import { invoiceToPayoutItem } from "../invoices/mapping";
import { applyTaxEstimatorToItems } from "../tax/integration";
import {
  findDraftById,
  insertDraftRow,
  listDraftsForOrg,
  updateDraftRow,
} from "../db/repositories/drafts";
import type { PayrollDraftRecord } from "../db/repositories/drafts";
import {
  DraftCreateRequestSchema,
  DraftRejectRequestSchema,
  DraftUpdateRequestSchema,
  PayrollDraftSchema,
} from "./schema";
import type {
  DraftAuditSummary,
  DraftPayoutItem,
  DraftSource,
  DraftStatus,
  PayrollDraft,
} from "./schema";

export class DraftDomainError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: string[];

  constructor(code: string, message: string, status = 400, details: string[] = []) {
    super(message);
    this.name = "DraftDomainError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((entry) => stableStringify(entry)).join(",")}]`;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys
    .filter((key) => record[key] !== undefined)
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(",")}}`;
}

export function computeDraftContentHash(input: {
  orgId: string;
  source: DraftSource;
  items: readonly DraftPayoutItem[];
  fundingTotalStroops: string;
}): string {
  const canonical = stableStringify({
    orgId: input.orgId,
    source: input.source,
    fundingTotalStroops: input.fundingTotalStroops,
    items: input.items.map((item) => ({
      id: item.id,
      recipientLabel: item.recipientLabel,
      recipientEmail: item.recipientEmail ?? null,
      localCurrency: item.localCurrency.toUpperCase(),
      localAmount: item.localAmount,
      kycVerified: item.kycVerified,
      taxId: item.taxId ?? "",
      milestone: item.milestone,
      dueDate: item.dueDate ?? null,
      lineItems: item.lineItems ?? null,
      grossLocalAmount: item.grossLocalAmount ?? null,
      taxWithheldLocalAmount: item.taxWithheldLocalAmount ?? null,
      taxCategory: item.taxCategory ?? null,
    })),
  });
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

function summarizeAudit(items: readonly AuditedPayoutItem[], policyCapUsd: number): DraftAuditSummary {
  const counts = countAnomalies(items);
  const anomalyCounts: Record<string, number> = {};
  for (const item of items) {
    for (const anomaly of item.anomalies) {
      anomalyCounts[anomaly.code] = (anomalyCounts[anomaly.code] ?? 0) + 1;
    }
  }
  return {
    errorCount: counts.errors,
    warningCount: counts.warnings,
    policyCapUsd,
    anomalyCounts,
  };
}

function validateDraftItems(
  items: readonly ExtractedPayoutItem[],
  policyCapUsd: number,
): { audited: AuditedPayoutItem[]; summary: DraftAuditSummary } {
  const audited = validateAuditItems(items, { policyCapUsd });
  return { audited, summary: summarizeAudit(audited, policyCapUsd) };
}

async function resolvePolicyCap(orgId: string): Promise<number> {
  const org = await getOrganizationById(orgId);
  return org?.defaultPolicyCapUsd ?? 10000;
}

function payeeToDraftItem(payee: {
  id: string;
  name: string;
  email: string;
  kycVerified: boolean;
  taxId: string;
  payoutCurrency: string;
  defaultGrossAmount: string;
}): DraftPayoutItem {
  const amount = Number(payee.defaultGrossAmount);
  return {
    payeeId: payee.id,
    id: `PAY-${payee.id}`,
    recipientLabel: payee.name,
    recipientEmail: payee.email,
    localCurrency: payee.payoutCurrency.toUpperCase(),
    localAmount: Number.isFinite(amount) && amount > 0 ? amount : 0.01,
    kycVerified: payee.kycVerified,
    taxId: payee.taxId,
    milestone: "Payroll run",
  };
}

async function resolveDraftItems(
  orgId: string,
  input: ReturnType<typeof DraftCreateRequestSchema.parse>,
): Promise<{ items: DraftPayoutItem[]; source: DraftSource }> {
  if (input.items) {
    return {
      items: input.items,
      source: input.source,
    };
  }
  const db = await getDb();
  if (input.payeeIds) {
    const items: DraftPayoutItem[] = [];
    for (const payeeId of [...new Set(input.payeeIds)]) {
      const payee = await findPayeeById(db, orgId, payeeId);
      if (!payee) {
        throw new DraftDomainError("PAYEE_NOT_FOUND", `Payee ${payeeId} was not found`, 404);
      }
      if (!payee.active) {
        throw new DraftDomainError(
          "PAYEE_INACTIVE",
          `Payee ${payee.name} (${payee.id}) is inactive and cannot be added to a draft`,
          400,
        );
      }
      items.push(payeeToDraftItem(payee));
    }
    return {
      items,
      source: input.source === "manual" ? "payee-directory" : input.source,
    };
  }
  if (input.invoiceIds) {
    const items: DraftPayoutItem[] = [];
    for (const invoiceId of [...new Set(input.invoiceIds)]) {
      const invoice = await findInvoiceForOrg(db, orgId, invoiceId);
      if (!invoice) {
        throw new DraftDomainError(
          "INVOICE_NOT_FOUND",
          `Invoice ${invoiceId} was not found in this organization`,
          404,
        );
      }
      items.push(invoiceToPayoutItem(invoice));
    }
    return {
      items,
      source: input.source === "manual" ? "invoice-import" : input.source,
    };
  }
  throw new DraftDomainError("VALIDATION_FAILED", "No draft items were provided", 400);
}

function mapDraft(record: PayrollDraftRecord): PayrollDraft {
  const totalStroops = BigInt(record.fundingTotalStroops || "0");
  const currencies = [...new Set(record.items.map((item) => item.localCurrency.toUpperCase()))];
  const nowSeconds = Math.floor(Date.now() / 1000);
  const fxQuoteAgeSeconds = record.quoteSnapshot
    ? Math.max(0, nowSeconds - record.quoteSnapshot.oracle.fetchedAt)
    : null;
  const approvalValid =
    record.status === "approved" &&
    record.approvedContentHash !== null &&
    record.approvedContentHash === record.contentHash;
  return PayrollDraftSchema.parse({
    id: record.id,
    orgId: record.orgId,
    source: record.source,
    status: record.status,
    items: record.items,
    totalUsdcStroops: totalStroops.toString(),
    totalUsdc: formatStroops(totalStroops),
    currencies,
    quoteSnapshot: record.quoteSnapshot,
    fxQuoteAgeSeconds,
    solvencyBalanced: record.quoteSnapshot ? record.quoteSnapshot.solvency.balanced : null,
    auditSummary: record.auditSummary,
    taxSummary: record.taxSummary,
    contentHash: record.contentHash,
    approvedContentHash: record.approvedContentHash,
    approvalValid,
    draftedBy: record.draftedBy,
    approver: record.approver,
    rejectionReason: record.rejectionReason,
    submittedAt: record.submittedAt,
    approvedAt: record.approvedAt,
    rejectedAt: record.rejectedAt,
    lockedAt: record.lockedAt,
    batchId: record.batchId,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  });
}

export async function listPayrollDrafts(
  orgId: string,
  status?: DraftStatus,
): Promise<PayrollDraft[]> {
  const db = await getDb();
  const rows = await listDraftsForOrg(db, orgId, status);
  return rows.map(mapDraft);
}

export async function getPayrollDraft(orgId: string, draftId: string): Promise<PayrollDraft> {
  const db = await getDb();
  const record = await findDraftById(db, orgId, draftId);
  if (!record) {
    throw new DraftDomainError("DRAFT_NOT_FOUND", `Payroll draft ${draftId} was not found`, 404);
  }
  return mapDraft(record);
}

export async function createPayrollDraft(
  context: SessionContext,
  rawInput: unknown,
): Promise<PayrollDraft> {
  if (!isMakerRole(context.role)) {
    throw new DraftDomainError(
      "ROLE_FORBIDDEN",
      `Finance Admin (maker) role is required to create a payroll draft (current role: ${roleLabel(context.role)})`,
      403,
    );
  }
  const input = DraftCreateRequestSchema.parse(rawInput);
  const orgId = context.activeOrg.id;
  const policyCapUsd = await resolvePolicyCap(orgId);
  const { items: grossItems, source } = await resolveDraftItems(orgId, input);
  const { summary } = validateDraftItems(grossItems, policyCapUsd);
  const { items, taxSummary } = await applyTaxEstimatorToItems(orgId, grossItems);
  const now = new Date().toISOString();
  const id = `draft_${crypto.randomBytes(6).toString("hex")}`;
  const contentHash = computeDraftContentHash({
    orgId,
    source,
    items,
    fundingTotalStroops: "0",
  });
  const record: PayrollDraftRecord = {
    id,
    orgId,
    source,
    status: "draft",
    items,
    fundingTotalStroops: "0",
    quoteSnapshot: null,
    auditSummary: summary,
    taxSummary,
    contentHash,
    approvedContentHash: null,
    draftedBy: {
      userId: context.user.id,
      email: context.user.email,
      name: context.user.name,
    },
    approver: null,
    rejectionReason: null,
    submittedAt: null,
    approvedAt: null,
    rejectedAt: null,
    lockedAt: null,
    batchId: null,
    createdAt: now,
    updatedAt: now,
  };
  const db = await getDb();
  const inserted = await insertDraftRow(db, record);
  await recordAuditEvent({
    orgId,
    actorEmail: context.user.email,
    actorName: context.user.name,
    type: "DRAFT_CREATED",
    summary: `Created payroll draft ${id} from ${source} with ${items.length} item(s)`,
    metadata: { draftId: id, source, itemCount: items.length.toString() },
  });
  return mapDraft(inserted);
}

export async function editPayrollDraft(
  context: SessionContext,
  draftId: string,
  rawInput: unknown,
): Promise<PayrollDraft> {
  if (!isMakerRole(context.role)) {
    throw new DraftDomainError(
      "ROLE_FORBIDDEN",
      "Finance Admin (maker) role is required to edit a payroll draft",
      403,
    );
  }
  const input = DraftUpdateRequestSchema.parse(rawInput);
  const db = await getDb();
  const orgId = context.activeOrg.id;
  const existing = await findDraftById(db, orgId, draftId);
  if (!existing) {
    throw new DraftDomainError("DRAFT_NOT_FOUND", `Payroll draft ${draftId} was not found`, 404);
  }
  if (existing.status === "locked") {
    throw new DraftDomainError("DRAFT_LOCKED", "A locked payroll draft cannot be edited", 409);
  }
  const policyCapUsd = await resolvePolicyCap(orgId);
  const source = input.source ?? existing.source;
  const { summary } = validateDraftItems(input.items, policyCapUsd);
  const { items: taxedItems, taxSummary } = await applyTaxEstimatorToItems(orgId, input.items);
  const wasApproved = existing.status === "approved" || existing.approvedContentHash !== null;
  const contentHash = computeDraftContentHash({
    orgId,
    source,
    items: taxedItems,
    fundingTotalStroops: "0",
  });
  const updated = await updateDraftRow(db, orgId, draftId, {
    source,
    status: "draft",
    items: taxedItems,
    fundingTotalStroops: "0",
    quoteSnapshot: null,
    auditSummary: summary,
    taxSummary,
    contentHash,
    approvedContentHash: null,
    approver: null,
    rejectionReason: null,
    submittedAt: null,
    approvedAt: null,
    rejectedAt: null,
    lockedAt: null,
    batchId: null,
    updatedAt: new Date().toISOString(),
  });
  if (!updated) {
    throw new DraftDomainError("DRAFT_NOT_FOUND", `Payroll draft ${draftId} was not found`, 404);
  }
  await recordAuditEvent({
    orgId,
    actorEmail: context.user.email,
    actorName: context.user.name,
    type: "DRAFT_EDITED",
    summary: `Edited payroll draft ${draftId} (${input.items.length} item(s))`,
    metadata: { draftId, itemCount: input.items.length.toString() },
  });
  if (wasApproved) {
    await recordAuditEvent({
      orgId,
      actorEmail: context.user.email,
      actorName: context.user.name,
      type: "DRAFT_APPROVAL_INVALIDATED",
      summary: `Approval invalidated for payroll draft ${draftId} after contents changed`,
      metadata: { draftId, previousStatus: existing.status },
    });
  }
  return mapDraft(updated);
}

export async function submitPayrollDraft(
  context: SessionContext,
  draftId: string,
  dependencies: { reflectorAdapter?: ReflectorOracleAdapter } = {},
): Promise<PayrollDraft> {
  if (!isMakerRole(context.role)) {
    throw new DraftDomainError(
      "ROLE_FORBIDDEN",
      "Finance Admin (maker) role is required to submit a payroll draft",
      403,
    );
  }
  const db = await getDb();
  const orgId = context.activeOrg.id;
  const existing = await findDraftById(db, orgId, draftId);
  if (!existing) {
    throw new DraftDomainError("DRAFT_NOT_FOUND", `Payroll draft ${draftId} was not found`, 404);
  }
  if (existing.status === "submitted") {
    throw new DraftDomainError("DRAFT_ALREADY_SUBMITTED", "Payroll draft is already submitted", 409);
  }
  if (existing.status === "approved" || existing.status === "locked") {
    throw new DraftDomainError(
      "DRAFT_NOT_SUBMITTABLE",
      `Payroll draft in status ${existing.status} cannot be submitted`,
      409,
    );
  }
  const policyCapUsd = await resolvePolicyCap(orgId);
  const { audited, summary } = validateDraftItems(existing.items, policyCapUsd);
  if (summary.errorCount > 0) {
    throw new DraftDomainError(
      "BLOCKING_ANOMALIES",
      "Resolve all blocking audit errors before submitting this payroll draft",
      400,
      audited.flatMap((item) =>
        item.anomalies
          .filter((anomaly) => anomaly.severity === "error")
          .map((anomaly) => `${item.id}: ${anomaly.code} — ${anomaly.message}`),
      ),
    );
  }
  const adapter = dependencies.reflectorAdapter ?? getReflectorAdapter();
  const fx = await quoteBatch(existing.items, adapter);
  if (!fx.valid) {
    throw new DraftDomainError(
      "INVALID_FX_QUOTES",
      "Cannot submit payroll draft while Reflector FX quotes are unavailable or stale",
      422,
      fx.errors.map((issue) => `${issue.code}: ${issue.message}`),
    );
  }
  const contentHash = computeDraftContentHash({
    orgId,
    source: existing.source,
    items: existing.items,
    fundingTotalStroops: fx.totalUsdcStroops,
  });
  const now = new Date().toISOString();
  const updated = await updateDraftRow(db, orgId, draftId, {
    status: "submitted",
    quoteSnapshot: fx,
    fundingTotalStroops: fx.totalUsdcStroops,
    auditSummary: summary,
    contentHash,
    approvedContentHash: null,
    approver: null,
    rejectionReason: null,
    submittedAt: now,
    approvedAt: null,
    rejectedAt: null,
    lockedAt: null,
    batchId: null,
    updatedAt: now,
  });
  if (!updated) {
    throw new DraftDomainError("DRAFT_NOT_FOUND", `Payroll draft ${draftId} was not found`, 404);
  }
  await recordAuditEvent({
    orgId,
    actorEmail: context.user.email,
    actorName: context.user.name,
    type: "DRAFT_SUBMITTED",
    summary: `Submitted payroll draft ${draftId} for approval (${fx.totalUsdc} USDC)`,
    metadata: {
      draftId,
      totalUsdcStroops: fx.totalUsdcStroops,
      contentHash,
      draftedBy: context.user.id,
    },
  });
  return mapDraft(updated);
}

export async function approvePayrollDraft(
  context: SessionContext,
  draftId: string,
): Promise<PayrollDraft> {
  if (!isApproverRole(context.role)) {
    throw new DraftDomainError(
      "ROLE_FORBIDDEN",
      "MPC Approver (checker) role is required to approve a payroll draft",
      403,
    );
  }
  const db = await getDb();
  const orgId = context.activeOrg.id;
  const existing = await findDraftById(db, orgId, draftId);
  if (!existing) {
    throw new DraftDomainError("DRAFT_NOT_FOUND", `Payroll draft ${draftId} was not found`, 404);
  }
  if (existing.status !== "submitted") {
    throw new DraftDomainError(
      "DRAFT_NOT_SUBMITTED",
      `Payroll draft must be in submitted status to approve (current: ${existing.status})`,
      409,
    );
  }
  if (existing.draftedBy.userId === context.user.id) {
    throw new DraftDomainError(
      "SELF_APPROVAL_FORBIDDEN",
      "The drafter of a payroll draft cannot approve their own draft",
      403,
    );
  }
  const recomputedHash = computeDraftContentHash({
    orgId,
    source: existing.source,
    items: existing.items,
    fundingTotalStroops: existing.fundingTotalStroops,
  });
  if (recomputedHash !== existing.contentHash) {
    throw new DraftDomainError(
      "DRAFT_CONTENT_CHANGED",
      "Payroll draft contents do not match the submitted content hash",
      409,
    );
  }
  const now = new Date().toISOString();
  const updated = await updateDraftRow(db, orgId, draftId, {
    status: "approved",
    approvedContentHash: existing.contentHash,
    approver: { userId: context.user.id, email: context.user.email },
    approvedAt: now,
    updatedAt: now,
  });
  if (!updated) {
    throw new DraftDomainError("DRAFT_NOT_FOUND", `Payroll draft ${draftId} was not found`, 404);
  }
  await recordAuditEvent({
    orgId,
    actorEmail: context.user.email,
    actorName: context.user.name,
    type: "DRAFT_APPROVED",
    summary: `Approved payroll draft ${draftId} (${mapDraft(updated).totalUsdc} USDC)`,
    metadata: {
      draftId,
      approvedContentHash: existing.contentHash,
      draftedBy: existing.draftedBy.email,
    },
  });
  return mapDraft(updated);
}

export async function rejectPayrollDraft(
  context: SessionContext,
  draftId: string,
  rawInput: unknown,
): Promise<PayrollDraft> {
  if (!isApproverRole(context.role)) {
    throw new DraftDomainError(
      "ROLE_FORBIDDEN",
      "MPC Approver (checker) role is required to reject a payroll draft",
      403,
    );
  }
  const input = DraftRejectRequestSchema.parse(rawInput);
  const db = await getDb();
  const orgId = context.activeOrg.id;
  const existing = await findDraftById(db, orgId, draftId);
  if (!existing) {
    throw new DraftDomainError("DRAFT_NOT_FOUND", `Payroll draft ${draftId} was not found`, 404);
  }
  if (existing.status !== "submitted") {
    throw new DraftDomainError(
      "DRAFT_NOT_SUBMITTED",
      `Payroll draft must be in submitted status to reject (current: ${existing.status})`,
      409,
    );
  }
  const now = new Date().toISOString();
  const updated = await updateDraftRow(db, orgId, draftId, {
    status: "rejected",
    approver: { userId: context.user.id, email: context.user.email },
    rejectionReason: input.reason.trim(),
    rejectedAt: now,
    updatedAt: now,
  });
  if (!updated) {
    throw new DraftDomainError("DRAFT_NOT_FOUND", `Payroll draft ${draftId} was not found`, 404);
  }
  await recordAuditEvent({
    orgId,
    actorEmail: context.user.email,
    actorName: context.user.name,
    type: "DRAFT_REJECTED",
    summary: `Rejected payroll draft ${draftId}: ${input.reason.trim()}`,
    metadata: { draftId, reason: input.reason.trim() },
  });
  return mapDraft(updated);
}

export async function lockPayrollDraft(
  context: SessionContext,
  draftId: string,
  dependencies: {
    reflectorAdapter?: ReflectorOracleAdapter;
  } = {},
): Promise<{ draft: PayrollDraft; batch: BatchLockResult }> {
  if (!isApproverRole(context.role)) {
    throw new DraftDomainError(
      "ROLE_FORBIDDEN",
      "MPC Approver (checker) role is required to lock an approved payroll draft",
      403,
    );
  }
  const db = await getDb();
  const orgId = context.activeOrg.id;
  const existing = await findDraftById(db, orgId, draftId);
  if (!existing) {
    throw new DraftDomainError("DRAFT_NOT_FOUND", `Payroll draft ${draftId} was not found`, 404);
  }
  if (existing.status === "locked") {
    throw new DraftDomainError("DRAFT_ALREADY_LOCKED", "Payroll draft is already locked", 409);
  }
  if (existing.status !== "approved") {
    throw new DraftDomainError(
      "DRAFT_NOT_APPROVED",
      `Payroll draft must be approved before locking (current: ${existing.status})`,
      409,
    );
  }
  if (!existing.approvedContentHash) {
    throw new DraftDomainError(
      "DRAFT_APPROVAL_INVALID",
      "Payroll draft has no recorded approval content hash",
      409,
    );
  }
  const recomputedHash = computeDraftContentHash({
    orgId,
    source: existing.source,
    items: existing.items,
    fundingTotalStroops: existing.fundingTotalStroops,
  });
  if (
    recomputedHash !== existing.contentHash ||
    existing.approvedContentHash !== recomputedHash
  ) {
    throw new DraftDomainError(
      "DRAFT_APPROVAL_INVALID",
      "Payroll draft contents changed after approval; re-submit for fresh approval",
      409,
    );
  }
  const policyCapUsd = await resolvePolicyCap(orgId);
  const lockItems: ExtractedPayoutItem[] = existing.items.map((item) => ({
    id: item.id,
    recipientLabel: item.recipientLabel,
    ...(item.recipientEmail ? { recipientEmail: item.recipientEmail } : {}),
    localCurrency: item.localCurrency,
    localAmount: item.localAmount,
    kycVerified: item.kycVerified,
    ...(item.taxId !== undefined ? { taxId: item.taxId } : {}),
    milestone: item.milestone,
    ...(item.dueDate ? { dueDate: item.dueDate } : {}),
    ...(item.lineItems ? { lineItems: item.lineItems } : {}),
  }));
  const batchId = `batch-${existing.id.replace(/^draft_/, "")}`;
  let batch: BatchLockResult;
  try {
    batch = await lockBatch(
      {
        items: lockItems,
        fundingTotalStroops: existing.fundingTotalStroops,
        batchId,
      },
      {
        orgId,
        policyCapUsd,
        ...(dependencies.reflectorAdapter
          ? { reflectorAdapter: dependencies.reflectorAdapter }
          : {}),
      },
    );
  } catch (error) {
    if (error instanceof BatchDomainError) {
      throw new DraftDomainError(error.code, error.message, error.status, error.details);
    }
    if (error instanceof FxDomainError) {
      throw new DraftDomainError(error.code, error.message, error.status, error.details);
    }
    throw error;
  }
  const now = new Date().toISOString();
  const updated = await updateDraftRow(db, orgId, draftId, {
    status: "locked",
    lockedAt: now,
    batchId: batch.batchId,
    updatedAt: now,
  });
  if (!updated) {
    throw new DraftDomainError("DRAFT_NOT_FOUND", `Payroll draft ${draftId} was not found`, 404);
  }
  await recordAuditEvent({
    orgId,
    actorEmail: context.user.email,
    actorName: context.user.name,
    type: "DRAFT_LOCKED",
    summary: `Locked approved payroll draft ${draftId} as batch ${batch.batchId}`,
    metadata: {
      draftId,
      batchId: batch.batchId,
      status: batch.status,
      approvedContentHash: existing.approvedContentHash,
    },
  });
  await recordAuditEvent({
    orgId,
    actorEmail: context.user.email,
    actorName: context.user.name,
    type: "BATCH_LOCKED",
    summary:
      batch.status === "pending"
        ? `Batch ${batch.batchId} created with Fystack MPC funding pending approval`
        : `Locked batch ${batch.batchId} (${batch.totalUsdc} USDC) into Trustless Work escrow`,
    metadata: {
      draftId,
      batchId: batch.batchId,
      totalUsdcStroops: batch.totalUsdcStroops,
      status: batch.status,
      fystackTransferId: batch.fystack.transferId,
      fystackIdempotencyKey: batch.fystack.idempotencyKey,
      fystackStatus: batch.fystack.status,
    },
  });
  return { draft: mapDraft(updated), batch };
}

export function draftRoleCanCreate(role: SessionContext["role"]): boolean {
  return isMakerRole(role);
}

export const draftDependencies = {
  escrowAdapter: getEscrowAdapter,
  sorobanAdapter: getSorobanVerifierAdapter,
  treasuryAdapter: getFystackTreasuryAdapter,
};
