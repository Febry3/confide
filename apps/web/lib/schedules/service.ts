import crypto from "node:crypto";
import { getConfig } from "../config";
import { getDb } from "../db/client";
import { isUniqueViolation } from "../db/errors";
import { getOrganizationById, recordAuditEvent } from "../auth/service";
import type { SessionContext } from "../auth/service";
import { isApproverRole, isMakerRole } from "../auth/roles";
import { listMembersForOrg } from "../db/repositories/members";
import { findPayeeById } from "../db/repositories/payees";
import {
  deleteScheduleRow,
  findScheduleById,
  findScheduleRunByIdempotencyKey,
  getLatestRunForSchedule,
  insertScheduleRow,
  insertScheduleRunRow,
  listDueSchedules,
  listSchedulesForOrg,
  mapScheduleRow,
  toPayrollSchedule,
  updateScheduleRow,
} from "../db/repositories/schedules";
import type { ScheduleRecord } from "../db/repositories/schedules";
import { insertNotificationRow, listNotificationsForOrg } from "../db/repositories/notifications";
import { insertDraftRow } from "../db/repositories/drafts";
import type { PayrollDraftRecord } from "../db/repositories/drafts";
import { computeDraftContentHash } from "../drafts/service";
import { applyTaxEstimatorToItems } from "../tax/integration";
import type { DraftAuditSummary, DraftPayoutItem, PayrollDraft } from "../drafts/schema";
import { validateAuditItems } from "../audit/validator";
import { countAnomalies } from "../audit/validator";
import { quoteBatch } from "../fx/service";
import { getReflectorAdapter } from "../fx/reflector-adapter";
import type { ReflectorOracleAdapter } from "../fx/reflector-adapter";
import { getFystackTreasuryAdapter } from "../adapters/fystack-treasury-adapter";
import type { FystackTreasuryAdapter } from "../adapters/fystack-treasury-adapter";
import { ensureTreasuryWallet } from "../fystack/service";
import { evaluateTreasuryCoverage } from "../fystack/solvency";
import { TreasuryDomainError } from "../fystack/errors";
import { getEmailDeliveryAdapter } from "../email/adapter";
import type { EmailDeliveryAdapter } from "../email/adapter";
import { renderApprovalNotificationEmail } from "../email/templates";
import {
  NotificationSchema,
  ScheduleCreateRequestSchema,
  ScheduleRunResultResponseSchema,
  ScheduleRunSchema,
  ScheduleTriggerResponseSchema,
  ScheduleUpdateRequestSchema,
  normalizeScheduleAmount,
} from "./schema";
import type {
  Notification,
  PayrollSchedule,
  ScheduleRun,
  ScheduleRunResultResponse,
  ScheduleRunTrigger,
  ScheduleTriggerResponse,
} from "./schema";
import { advanceNextRunAt, computeNextRunAt } from "./time";

export class ScheduleDomainError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: string[];

  constructor(code: string, message: string, status = 400, details: string[] = []) {
    super(message);
    this.name = "ScheduleDomainError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

function assertMaker(context: SessionContext, action: string): void {
  if (!isMakerRole(context.role)) {
    throw new ScheduleDomainError(
      "ROLE_FORBIDDEN",
      `Finance Admin (maker) role is required to ${action}`,
      403,
    );
  }
}

function mapAuditSummary(
  audited: ReturnType<typeof validateAuditItems>,
  policyCapUsd: number,
): DraftAuditSummary {
  const counts = countAnomalies(audited);
  const anomalyCounts: Record<string, number> = {};
  for (const item of audited) {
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

function mapScheduleAndRun(record: ScheduleRecord, lastRun: ScheduleRun | null): PayrollSchedule {
  return toPayrollSchedule(record, lastRun);
}

export async function listSchedules(context: SessionContext): Promise<PayrollSchedule[]> {
  const db = await getDb();
  const records = await listSchedulesForOrg(db, context.activeOrg.id);
  const result: PayrollSchedule[] = [];
  for (const record of records) {
    const lastRun = await getLatestRunForSchedule(db, record.id);
    result.push(mapScheduleAndRun(record, lastRun));
  }
  return result;
}

export async function getSchedule(context: SessionContext, scheduleId: string): Promise<PayrollSchedule> {
  const db = await getDb();
  const record = await findScheduleById(db, context.activeOrg.id, scheduleId);
  if (!record) {
    throw new ScheduleDomainError("SCHEDULE_NOT_FOUND", `Schedule ${scheduleId} was not found`, 404);
  }
  return mapScheduleAndRun(record, await getLatestRunForSchedule(db, scheduleId));
}

async function validateSchedulePayees(
  orgId: string,
  payees: ReadonlyArray<{ payeeId: string; amount: number | string }>,
): Promise<Array<{ payeeId: string; amount: string }>> {
  const db = await getDb();
  const normalized: Array<{ payeeId: string; amount: string }> = [];
  for (const entry of payees) {
    const payee = await findPayeeById(db, orgId, entry.payeeId);
    if (!payee) {
      throw new ScheduleDomainError(
        "PAYEE_NOT_FOUND",
        `Payee ${entry.payeeId} was not found in this organization`,
        404,
      );
    }
    normalized.push({
      payeeId: entry.payeeId,
      amount: normalizeScheduleAmount(entry.amount),
    });
  }
  return normalized;
}

export async function createSchedule(
  context: SessionContext,
  rawInput: unknown,
): Promise<PayrollSchedule> {
  assertMaker(context, "create recurring payroll schedules");
  const input = ScheduleCreateRequestSchema.parse(rawInput);
  const db = await getDb();
  const orgId = context.activeOrg.id;
  const payees = await validateSchedulePayees(orgId, input.payees);
  const now = new Date();
  const nextRunAt = input.nextRunAt
    ? new Date(input.nextRunAt).toISOString()
    : computeNextRunAt({
        cadence: input.cadence,
        anchorDay: input.anchorDay,
        timeZone: input.timeZone,
        from: now,
      });
  const nowIso = now.toISOString();
  const record: ScheduleRecord = {
    id: `sch_${crypto.randomBytes(6).toString("hex")}`,
    orgId,
    name: input.name.trim(),
    cadence: input.cadence,
    anchorDay: input.anchorDay,
    timeZone: input.timeZone,
    payees,
    status: "active",
    nextRunAt,
    createdBy: {
      userId: context.user.id,
      email: context.user.email,
      name: context.user.name,
    },
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const inserted = await insertScheduleRow(db, record);
  await recordAuditEvent({
    orgId,
    actorEmail: context.user.email,
    actorName: context.user.name,
    type: "SCHEDULE_CREATED",
    summary: `Created ${input.cadence} payroll schedule "${record.name}" (next run ${nextRunAt})`,
    metadata: {
      scheduleId: record.id,
      cadence: record.cadence,
      anchorDay: record.anchorDay.toString(),
      timeZone: record.timeZone,
      payeeCount: record.payees.length.toString(),
      nextRunAt,
    },
  });
  return mapScheduleAndRun(inserted, null);
}

export async function updateSchedule(
  context: SessionContext,
  scheduleId: string,
  rawInput: unknown,
): Promise<PayrollSchedule> {
  assertMaker(context, "edit recurring payroll schedules");
  const input = ScheduleUpdateRequestSchema.parse(rawInput);
  const db = await getDb();
  const orgId = context.activeOrg.id;
  const existing = await findScheduleById(db, orgId, scheduleId);
  if (!existing) {
    throw new ScheduleDomainError("SCHEDULE_NOT_FOUND", `Schedule ${scheduleId} was not found`, 404);
  }
  const cadence = input.cadence ?? existing.cadence;
  const anchorDay = input.anchorDay ?? existing.anchorDay;
  if (cadence === "monthly") {
    if (anchorDay < 1 || anchorDay > 31) {
      throw new ScheduleDomainError(
        "VALIDATION_FAILED",
        "Monthly schedules require anchorDay between 1 and 31",
        400,
      );
    }
  } else if (anchorDay < 0 || anchorDay > 6) {
    throw new ScheduleDomainError(
      "VALIDATION_FAILED",
      "Weekly and biweekly schedules require anchorDay 0 (Sunday) to 6 (Saturday)",
      400,
    );
  }
  const payees = input.payees
    ? await validateSchedulePayees(orgId, input.payees)
    : existing.payees;
  const timeZone = input.timeZone ?? existing.timeZone;
  let nextRunAt = existing.nextRunAt;
  if (input.nextRunAt) {
    nextRunAt = new Date(input.nextRunAt).toISOString();
  } else if (
    cadence !== existing.cadence ||
    anchorDay !== existing.anchorDay ||
    timeZone !== existing.timeZone
  ) {
    nextRunAt = computeNextRunAt({
      cadence,
      anchorDay,
      timeZone,
      from: new Date(),
    });
  }
  const updated = await updateScheduleRow(db, orgId, scheduleId, {
    name: input.name?.trim() ?? existing.name,
    cadence,
    anchorDay,
    timeZone,
    payees,
    nextRunAt,
    updatedAt: new Date().toISOString(),
  });
  if (!updated) {
    throw new ScheduleDomainError("SCHEDULE_NOT_FOUND", `Schedule ${scheduleId} was not found`, 404);
  }
  await recordAuditEvent({
    orgId,
    actorEmail: context.user.email,
    actorName: context.user.name,
    type: "SCHEDULE_UPDATED",
    summary: `Updated payroll schedule "${updated.name}" (${updated.id})`,
    metadata: {
      scheduleId: updated.id,
      cadence: updated.cadence,
      anchorDay: updated.anchorDay.toString(),
      timeZone: updated.timeZone,
      nextRunAt: updated.nextRunAt,
      changed: Object.keys(input).join(","),
    },
  });
  return mapScheduleAndRun(updated, await getLatestRunForSchedule(db, updated.id));
}

export async function setScheduleStatus(
  context: SessionContext,
  scheduleId: string,
  status: "active" | "paused",
): Promise<PayrollSchedule> {
  assertMaker(context, status === "paused" ? "pause schedules" : "resume schedules");
  const db = await getDb();
  const orgId = context.activeOrg.id;
  const existing = await findScheduleById(db, orgId, scheduleId);
  if (!existing) {
    throw new ScheduleDomainError("SCHEDULE_NOT_FOUND", `Schedule ${scheduleId} was not found`, 404);
  }
  const updated = await updateScheduleRow(db, orgId, scheduleId, {
    status,
    updatedAt: new Date().toISOString(),
  });
  if (!updated) {
    throw new ScheduleDomainError("SCHEDULE_NOT_FOUND", `Schedule ${scheduleId} was not found`, 404);
  }
  await recordAuditEvent({
    orgId,
    actorEmail: context.user.email,
    actorName: context.user.name,
    type: status === "paused" ? "SCHEDULE_PAUSED" : "SCHEDULE_RESUMED",
    summary: `${status === "paused" ? "Paused" : "Resumed"} payroll schedule "${updated.name}"`,
    metadata: { scheduleId: updated.id, status },
  });
  return mapScheduleAndRun(updated, await getLatestRunForSchedule(db, updated.id));
}

export async function deleteSchedule(context: SessionContext, scheduleId: string): Promise<void> {
  assertMaker(context, "delete recurring payroll schedules");
  const db = await getDb();
  const orgId = context.activeOrg.id;
  const existing = await findScheduleById(db, orgId, scheduleId);
  if (!existing) {
    throw new ScheduleDomainError("SCHEDULE_NOT_FOUND", `Schedule ${scheduleId} was not found`, 404);
  }
  await deleteScheduleRow(db, orgId, scheduleId);
  await recordAuditEvent({
    orgId,
    actorEmail: context.user.email,
    actorName: context.user.name,
    type: "SCHEDULE_DELETED",
    summary: `Deleted payroll schedule "${existing.name}" (${existing.id})`,
    metadata: { scheduleId: existing.id },
  });
}

export type ScheduleRunDependencies = {
  reflectorAdapter?: ReflectorOracleAdapter;
  treasuryAdapter?: FystackTreasuryAdapter;
  emailAdapter?: EmailDeliveryAdapter;
  now?: Date;
};

async function recordFailedRun(
  db: Awaited<ReturnType<typeof getDb>>,
  schedule: ScheduleRecord,
  trigger: ScheduleRunTrigger,
  periodKey: string,
  idempotencyKey: string,
  failureReason: string,
  actorEmail: string,
  actorName: string,
  now: Date,
): Promise<ScheduleRun> {
  const nextRunAt = advanceNextRunAt({
    cadence: schedule.cadence,
    anchorDay: schedule.anchorDay,
    timeZone: schedule.timeZone,
    currentNextRunAt: schedule.nextRunAt,
  });
  const run = await insertScheduleRunRow(db, {
    id: `srun_${crypto.randomBytes(6).toString("hex")}`,
    scheduleId: schedule.id,
    orgId: schedule.orgId,
    periodKey,
    idempotencyKey,
    status: "failed",
    draftId: null,
    failureReason,
    trigger,
    totalUsdcStroops: null,
    createdAt: now.toISOString(),
  });
  await updateScheduleRow(db, schedule.orgId, schedule.id, {
    nextRunAt,
    updatedAt: now.toISOString(),
  });
  await recordAuditEvent({
    orgId: schedule.orgId,
    actorEmail,
    actorName,
    type: "SCHEDULE_RUN_FAILED",
    summary: `Schedule "${schedule.name}" failed for period ${periodKey}: ${failureReason}`,
    metadata: {
      scheduleId: schedule.id,
      runId: run.id,
      trigger,
      periodKey,
      failureReason,
    },
  });
  return run;
}

export async function executeScheduleRun(
  schedule: ScheduleRecord,
  trigger: ScheduleRunTrigger,
  actorEmail: string,
  actorName: string,
  dependencies: ScheduleRunDependencies = {},
): Promise<ScheduleRunResultResponse> {
  const db = await getDb();
  const now = dependencies.now ?? new Date();
  const periodKey = schedule.nextRunAt;
  const idempotencyKey = `${schedule.id}:${periodKey}`;
  const existing = await findScheduleRunByIdempotencyKey(db, idempotencyKey);
  if (existing) {
    return ScheduleRunResultResponseSchema.parse({
      run: existing,
      draftId: existing.draftId,
      created: false,
    });
  }
  const organization = await getOrganizationById(schedule.orgId);
  const policyCapUsd = organization?.defaultPolicyCapUsd ?? 10000;
  const payeeErrors: string[] = [];
  const items: DraftPayoutItem[] = [];
  for (const entry of schedule.payees) {
    const payee = await findPayeeById(db, schedule.orgId, entry.payeeId);
    if (!payee) {
      payeeErrors.push(`Payee ${entry.payeeId} was not found`);
      continue;
    }
    if (!payee.active) {
      payeeErrors.push(`Payee ${payee.name} (${payee.id}) is inactive`);
      continue;
    }
    items.push({
      payeeId: payee.id,
      id: `SCH-${schedule.id.slice(-8)}-${payee.id}`,
      recipientLabel: payee.name,
      recipientEmail: payee.email,
      localCurrency: payee.payoutCurrency.toUpperCase(),
      localAmount: Number(entry.amount),
      kycVerified: payee.kycVerified,
      taxId: payee.taxId,
      milestone: `Recurring payroll · ${schedule.name}`,
    });
  }
  if (payeeErrors.length > 0) {
    const run = await recordFailedRun(
      db,
      schedule,
      trigger,
      periodKey,
      idempotencyKey,
      `Payee validation failed: ${payeeErrors.join("; ")}`,
      actorEmail,
      actorName,
      now,
    );
    return ScheduleRunResultResponseSchema.parse({ run, draftId: null, created: true });
  }
  const audited = validateAuditItems(items, { policyCapUsd });
  const auditSummary = mapAuditSummary(audited, policyCapUsd);
  if (auditSummary.errorCount > 0) {
    const details = audited.flatMap((item) =>
      item.anomalies
        .filter((anomaly) => anomaly.severity === "error")
        .map((anomaly) => `${item.id}: ${anomaly.code} — ${anomaly.message}`),
    );
    const run = await recordFailedRun(
      db,
      schedule,
      trigger,
      periodKey,
      idempotencyKey,
      `Audit validation failed: ${details.join("; ")}`,
      actorEmail,
      actorName,
      now,
    );
    return ScheduleRunResultResponseSchema.parse({ run, draftId: null, created: true });
  }
  const { items: taxedItems, taxSummary } = await applyTaxEstimatorToItems(
    schedule.orgId,
    items,
  );
  const reflectorAdapter = dependencies.reflectorAdapter ?? getReflectorAdapter();
  let fx;
  try {
    fx = await quoteBatch(taxedItems, reflectorAdapter);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown FX error";
    const run = await recordFailedRun(
      db,
      schedule,
      trigger,
      periodKey,
      idempotencyKey,
      `FX pricing failed: ${message}`,
      actorEmail,
      actorName,
      now,
    );
    return ScheduleRunResultResponseSchema.parse({ run, draftId: null, created: true });
  }
  if (!fx.valid) {
    const details = fx.errors.map((issue) => `${issue.code}: ${issue.message}`).join("; ");
    const run = await recordFailedRun(
      db,
      schedule,
      trigger,
      periodKey,
      idempotencyKey,
      `FX pricing failed: ${details}`,
      actorEmail,
      actorName,
      now,
    );
    return ScheduleRunResultResponseSchema.parse({ run, draftId: null, created: true });
  }
  const treasuryAdapter = dependencies.treasuryAdapter ?? getFystackTreasuryAdapter();
  try {
    const wallet = await ensureTreasuryWallet(treasuryAdapter);
    const coverage = evaluateTreasuryCoverage(wallet, fx.totalUsdcStroops);
    if (!coverage.treasuryTrustlineActive) {
      const run = await recordFailedRun(
        db,
        schedule,
        trigger,
        periodKey,
        idempotencyKey,
        "Fystack MPC Treasury USDC trustline is not active",
        actorEmail,
        actorName,
        now,
      );
      return ScheduleRunResultResponseSchema.parse({ run, draftId: null, created: true });
    }
    if (!coverage.treasurySufficient) {
      const run = await recordFailedRun(
        db,
        schedule,
        trigger,
        periodKey,
        idempotencyKey,
        `Insufficient treasury balance: shortfall ${coverage.shortfallStroops} stroops for required ${fx.totalUsdcStroops} stroops`,
        actorEmail,
        actorName,
        now,
      );
      return ScheduleRunResultResponseSchema.parse({ run, draftId: null, created: true });
    }
  } catch (error) {
    const reason =
      error instanceof TreasuryDomainError
        ? `Treasury unavailable: ${error.message}`
        : `Treasury check failed: ${error instanceof Error ? error.message : "unknown error"}`;
    const run = await recordFailedRun(
      db,
      schedule,
      trigger,
      periodKey,
      idempotencyKey,
      reason,
      actorEmail,
      actorName,
      now,
    );
    return ScheduleRunResultResponseSchema.parse({ run, draftId: null, created: true });
  }

  const draftId = `draft_${crypto.randomBytes(6).toString("hex")}`;
  const nowIso = now.toISOString();
  const contentHash = computeDraftContentHash({
    orgId: schedule.orgId,
    source: "schedule",
    items: taxedItems,
    fundingTotalStroops: fx.totalUsdcStroops,
  });
  const draftRecord: PayrollDraftRecord = {
    id: draftId,
    orgId: schedule.orgId,
    source: "schedule",
    status: "submitted",
    items: taxedItems,
    fundingTotalStroops: fx.totalUsdcStroops,
    quoteSnapshot: fx,
    auditSummary,
    taxSummary,
    contentHash,
    approvedContentHash: null,
    draftedBy: schedule.createdBy,
    approver: null,
    rejectionReason: null,
    submittedAt: nowIso,
    approvedAt: null,
    rejectedAt: null,
    lockedAt: null,
    batchId: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  await insertDraftRow(db, draftRecord);
  let run: ScheduleRun;
  try {
    run = await insertScheduleRunRow(db, {
      id: `srun_${crypto.randomBytes(6).toString("hex")}`,
      scheduleId: schedule.id,
      orgId: schedule.orgId,
      periodKey,
      idempotencyKey,
      status: "succeeded",
      draftId,
      failureReason: null,
      trigger,
      totalUsdcStroops: fx.totalUsdcStroops,
      createdAt: nowIso,
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      const raced = await findScheduleRunByIdempotencyKey(db, idempotencyKey);
      if (raced) {
        return ScheduleRunResultResponseSchema.parse({
          run: raced,
          draftId: raced.draftId,
          created: false,
        });
      }
    }
    throw error;
  }
  const nextRunAt = advanceNextRunAt({
    cadence: schedule.cadence,
    anchorDay: schedule.anchorDay,
    timeZone: schedule.timeZone,
    currentNextRunAt: schedule.nextRunAt,
  });
  await updateScheduleRow(db, schedule.orgId, schedule.id, {
    nextRunAt,
    updatedAt: nowIso,
  });
  await recordAuditEvent({
    orgId: schedule.orgId,
    actorEmail,
    actorName,
    type: "SCHEDULE_RUN_SUCCEEDED",
    summary: `Schedule "${schedule.name}" generated submitted payroll draft ${draftId} (${fx.totalUsdc} USDC)`,
    metadata: {
      scheduleId: schedule.id,
      runId: run.id,
      draftId,
      trigger,
      periodKey,
      totalUsdcStroops: fx.totalUsdcStroops,
      nextRunAt,
    },
  });
  await recordAuditEvent({
    orgId: schedule.orgId,
    actorEmail,
    actorName,
    type: "DRAFT_SUBMITTED",
    summary: `Recurring schedule "${schedule.name}" submitted payroll draft ${draftId} for approval`,
    metadata: {
      draftId,
      scheduleId: schedule.id,
      totalUsdcStroops: fx.totalUsdcStroops,
      contentHash,
      draftedBy: schedule.createdBy.userId,
      source: "schedule",
    },
  });
  await notifyApprovers(schedule, draftId, fx.totalUsdc, taxedItems.length, nowIso, dependencies.emailAdapter);
  return ScheduleRunResultResponseSchema.parse({ run, draftId, created: true });
}

async function notifyApprovers(
  schedule: ScheduleRecord,
  draftId: string,
  totalUsdc: string,
  itemCount: number,
  createdAt: string,
  providedAdapter?: EmailDeliveryAdapter,
): Promise<void> {
  const db = await getDb();
  const organization = await getOrganizationById(schedule.orgId);
  if (!organization) return;
  const members = await listMembersForOrg(db, schedule.orgId);
  const approvers = members.filter((member) => isApproverRole(member.role));
  const notification = await insertNotificationRow(db, {
    id: `ntf_${crypto.randomBytes(6).toString("hex")}`,
    orgId: schedule.orgId,
    type: "draft_submitted",
    title: `Recurring payroll draft ${draftId} awaiting approval`,
    message: `Schedule "${schedule.name}" generated a submitted draft (${totalUsdc} USDC, ${itemCount} payee(s)). A checker must approve and lock it; nothing moved automatically.`,
    link: "/dashboard/approvals",
    metadata: {
      draftId,
      scheduleId: schedule.id,
      totalUsdc,
      itemCount: itemCount.toString(),
    },
    createdAt,
  });
  void NotificationSchema.parse(notification);
  const adapter = providedAdapter ?? getEmailDeliveryAdapter();
  const config = getConfig();
  const approvalUrl = `${config.app.baseUrl.replace(/\/$/, "")}/dashboard/approvals`;
  const emailRecords: string[] = [];
  for (const approver of approvers) {
    const template = renderApprovalNotificationEmail({
      organization,
      approverName: approver.name,
      draftId,
      sourceLabel: `schedule "${schedule.name}"`,
      totalUsdc,
      itemCount,
      approvalUrl,
    });
    const record = await adapter.deliver({
      orgId: schedule.orgId,
      type: "approval",
      recipientEmail: approver.email,
      recipientName: approver.name,
      subject: template.subject,
      html: template.html,
      text: template.text,
      invoiceId: null,
      batchId: null,
      claimLink: null,
    });
    emailRecords.push(`${approver.email}:${record.id}`);
  }
  await recordAuditEvent({
    orgId: schedule.orgId,
    actorEmail: schedule.createdBy.email,
    actorName: schedule.createdBy.name,
    type: "DRAFT_NOTIFICATION_SENT",
    summary: `Notified ${approvers.length} approver(s) about recurring payroll draft ${draftId}`,
    metadata: {
      draftId,
      scheduleId: schedule.id,
      notificationId: notification.id,
      approverCount: approvers.length.toString(),
      emails: emailRecords.join(","),
    },
  });
}

export async function runScheduleManually(
  context: SessionContext,
  scheduleId: string,
  action: "run-now" | "simulate",
  dependencies: ScheduleRunDependencies = {},
): Promise<ScheduleRunResultResponse> {
  assertMaker(context, action === "simulate" ? "simulate schedules" : "run schedules now");
  const db = await getDb();
  const schedule = await findScheduleById(db, context.activeOrg.id, scheduleId);
  if (!schedule) {
    throw new ScheduleDomainError("SCHEDULE_NOT_FOUND", `Schedule ${scheduleId} was not found`, 404);
  }
  const result = await executeScheduleRun(
    schedule,
    action,
    context.user.email,
    context.user.name,
    dependencies,
  );
  await recordAuditEvent({
    orgId: context.activeOrg.id,
    actorEmail: context.user.email,
    actorName: context.user.name,
    type: action === "simulate" ? "SCHEDULE_SIMULATED" : "SCHEDULE_RUN_NOW",
    summary: `${action === "simulate" ? "Simulated next period for" : "Ran"} schedule "${schedule.name}" (${result.run.status})`,
    metadata: {
      scheduleId: schedule.id,
      runId: result.run.id,
      draftId: result.run.draftId ?? "",
      status: result.run.status,
      created: result.created.toString(),
    },
  });
  return result;
}

export async function processDueSchedules(
  options: ScheduleRunDependencies & { now?: Date } = {},
): Promise<ScheduleTriggerResponse> {
  const db = await getDb();
  const now = options.now ?? new Date();
  const due = await listDueSchedules(db, now);
  const runs: Array<{ scheduleId: string; run: ScheduleRun; created: boolean }> = [];
  let skipped = 0;
  for (const schedule of due) {
    const result = await executeScheduleRun(
      schedule,
      "scheduled",
      "scheduler@confide.system",
      "Scheduled Runner",
      { ...options, now },
    );
    if (!result.created) skipped += 1;
    runs.push({ scheduleId: schedule.id, run: result.run, created: result.created });
  }
  return ScheduleTriggerResponseSchema.parse({
    processed: due.length,
    skipped,
    runs,
  });
}

export async function listNotifications(context: SessionContext): Promise<Notification[]> {
  const db = await getDb();
  return listNotificationsForOrg(db, context.activeOrg.id);
}

export { mapScheduleRow, ScheduleRunSchema, mapAuditSummary as mapScheduleAuditSummary };
