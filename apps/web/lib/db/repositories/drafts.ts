import { and, desc, eq } from "drizzle-orm";
import type { AppDbClient } from "../client";
import { payrollDrafts } from "../schema";
import type {
  DraftActor,
  DraftAuditSummary,
  DraftPayoutItem,
  DraftSource,
  DraftStatus,
} from "../../drafts/schema";
import type { DraftTaxSummary } from "../../tax/schema";
import type { FxQuoteResponse } from "../../fx/schema";

type DraftRow = typeof payrollDrafts.$inferSelect;

export type PayrollDraftRecord = {
  id: string;
  orgId: string;
  source: DraftSource;
  status: DraftStatus;
  items: DraftPayoutItem[];
  fundingTotalStroops: string;
  quoteSnapshot: FxQuoteResponse | null;
  auditSummary: DraftAuditSummary;
  taxSummary: DraftTaxSummary | null;
  contentHash: string;
  approvedContentHash: string | null;
  draftedBy: DraftActor;
  approver: Omit<DraftActor, "name"> | null;
  rejectionReason: string | null;
  submittedAt: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  lockedAt: string | null;
  batchId: string | null;
  createdAt: string;
  updatedAt: string;
};

export function mapDraftRow(row: DraftRow): PayrollDraftRecord {
  return {
    id: row.id,
    orgId: row.organizationId,
    source: row.source,
    status: row.status,
    items: row.items,
    fundingTotalStroops: row.fundingTotalStroops,
    quoteSnapshot: row.quoteSnapshot ?? null,
    auditSummary: row.auditSummary,
    taxSummary: row.taxSummary ?? null,
    contentHash: row.contentHash,
    approvedContentHash: row.approvedContentHash ?? null,
    draftedBy: row.draftedBy,
    approver: row.approver ?? null,
    rejectionReason: row.rejectionReason ?? null,
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
    rejectedAt: row.rejectedAt ? row.rejectedAt.toISOString() : null,
    lockedAt: row.lockedAt ? row.lockedAt.toISOString() : null,
    batchId: row.batchId ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listDraftsForOrg(
  db: AppDbClient,
  orgId: string,
  status?: DraftStatus,
): Promise<PayrollDraftRecord[]> {
  const conditions = [eq(payrollDrafts.organizationId, orgId)];
  if (status) conditions.push(eq(payrollDrafts.status, status));
  const rows = await db
    .select()
    .from(payrollDrafts)
    .where(and(...conditions))
    .orderBy(desc(payrollDrafts.createdAt), desc(payrollDrafts.id));
  return rows.map(mapDraftRow);
}

export async function findDraftById(
  db: AppDbClient,
  orgId: string,
  draftId: string,
): Promise<PayrollDraftRecord | null> {
  const [row] = await db
    .select()
    .from(payrollDrafts)
    .where(and(eq(payrollDrafts.organizationId, orgId), eq(payrollDrafts.id, draftId)))
    .limit(1);
  return row ? mapDraftRow(row) : null;
}

export async function insertDraftRow(
  db: AppDbClient,
  record: PayrollDraftRecord,
): Promise<PayrollDraftRecord> {
  const [row] = await db
    .insert(payrollDrafts)
    .values({
      id: record.id,
      organizationId: record.orgId,
      source: record.source,
      status: record.status,
      items: record.items,
      fundingTotalStroops: record.fundingTotalStroops,
      quoteSnapshot: record.quoteSnapshot,
      auditSummary: record.auditSummary,
      taxSummary: record.taxSummary,
      contentHash: record.contentHash,
      approvedContentHash: record.approvedContentHash,
      draftedBy: record.draftedBy,
      approver: record.approver,
      rejectionReason: record.rejectionReason,
      submittedAt: record.submittedAt ? new Date(record.submittedAt) : null,
      approvedAt: record.approvedAt ? new Date(record.approvedAt) : null,
      rejectedAt: record.rejectedAt ? new Date(record.rejectedAt) : null,
      lockedAt: record.lockedAt ? new Date(record.lockedAt) : null,
      batchId: record.batchId,
      createdAt: new Date(record.createdAt),
      updatedAt: new Date(record.updatedAt),
    })
    .returning();
  if (!row) throw new Error(`Failed to insert payroll draft ${record.id}`);
  return mapDraftRow(row);
}

export async function updateDraftRow(
  db: AppDbClient,
  orgId: string,
  draftId: string,
  patch: Partial<{
    source: DraftSource;
    status: DraftStatus;
    items: DraftPayoutItem[];
    fundingTotalStroops: string;
    quoteSnapshot: FxQuoteResponse | null;
    auditSummary: DraftAuditSummary;
    taxSummary: DraftTaxSummary | null;
    contentHash: string;
    approvedContentHash: string | null;
    approver: Omit<DraftActor, "name"> | null;
    rejectionReason: string | null;
    submittedAt: string | null;
    approvedAt: string | null;
    rejectedAt: string | null;
    lockedAt: string | null;
    batchId: string | null;
    updatedAt: string;
  }>,
): Promise<PayrollDraftRecord | null> {
  const values: Partial<typeof payrollDrafts.$inferInsert> = {};
  if (patch.source !== undefined) values.source = patch.source;
  if (patch.status !== undefined) values.status = patch.status;
  if (patch.items !== undefined) values.items = patch.items;
  if (patch.fundingTotalStroops !== undefined) {
    values.fundingTotalStroops = patch.fundingTotalStroops;
  }
  if (patch.quoteSnapshot !== undefined) values.quoteSnapshot = patch.quoteSnapshot;
  if (patch.auditSummary !== undefined) values.auditSummary = patch.auditSummary;
  if (patch.taxSummary !== undefined) values.taxSummary = patch.taxSummary;
  if (patch.contentHash !== undefined) values.contentHash = patch.contentHash;
  if (patch.approvedContentHash !== undefined) {
    values.approvedContentHash = patch.approvedContentHash;
  }
  if (patch.approver !== undefined) values.approver = patch.approver;
  if (patch.rejectionReason !== undefined) values.rejectionReason = patch.rejectionReason;
  if (patch.submittedAt !== undefined) {
    values.submittedAt = patch.submittedAt ? new Date(patch.submittedAt) : null;
  }
  if (patch.approvedAt !== undefined) {
    values.approvedAt = patch.approvedAt ? new Date(patch.approvedAt) : null;
  }
  if (patch.rejectedAt !== undefined) {
    values.rejectedAt = patch.rejectedAt ? new Date(patch.rejectedAt) : null;
  }
  if (patch.lockedAt !== undefined) {
    values.lockedAt = patch.lockedAt ? new Date(patch.lockedAt) : null;
  }
  if (patch.batchId !== undefined) values.batchId = patch.batchId;
  values.updatedAt = new Date(patch.updatedAt ?? new Date().toISOString());
  const [row] = await db
    .update(payrollDrafts)
    .set(values)
    .where(and(eq(payrollDrafts.organizationId, orgId), eq(payrollDrafts.id, draftId)))
    .returning();
  return row ? mapDraftRow(row) : null;
}
