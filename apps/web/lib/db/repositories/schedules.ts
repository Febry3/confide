import { and, asc, desc, eq, lte } from "drizzle-orm";
import type { AppDbClient } from "../client";
import { payrollSchedules, scheduleRuns } from "../schema";
import type { DraftActor } from "../../drafts/schema";
import {
  ScheduleRunSchema,
  ScheduleRunStatusSchema,
  ScheduleRunTriggerSchema,
  ScheduleStatusSchema,
} from "../../schedules/schema";
import type {
  PayrollSchedule,
  ScheduleCadence,
  SchedulePayee,
  ScheduleRun,
  ScheduleRunStatus,
  ScheduleRunTrigger,
  ScheduleStatus,
} from "../../schedules/schema";

type ScheduleRow = typeof payrollSchedules.$inferSelect;
type RunRow = typeof scheduleRuns.$inferSelect;

export type ScheduleRecord = {
  id: string;
  orgId: string;
  name: string;
  cadence: ScheduleCadence;
  anchorDay: number;
  timeZone: string;
  payees: SchedulePayee[];
  status: ScheduleStatus;
  nextRunAt: string;
  createdBy: DraftActor;
  createdAt: string;
  updatedAt: string;
};

export function mapScheduleRow(row: ScheduleRow): ScheduleRecord {
  return {
    id: row.id,
    orgId: row.organizationId,
    name: row.name,
    cadence: row.cadence,
    anchorDay: row.anchorDay,
    timeZone: row.timeZone,
    payees: row.payees,
    status: ScheduleStatusSchema.parse(row.status),
    nextRunAt: row.nextRunAt.toISOString(),
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapRunRow(row: RunRow): ScheduleRun {
  return ScheduleRunSchema.parse({
    id: row.id,
    scheduleId: row.scheduleId,
    orgId: row.organizationId,
    periodKey: row.periodKey,
    idempotencyKey: row.idempotencyKey,
    status: ScheduleRunStatusSchema.parse(row.status),
    draftId: row.draftId ?? null,
    failureReason: row.failureReason ?? null,
    trigger: ScheduleRunTriggerSchema.parse(row.trigger),
    ...(row.totalUsdcStroops ? { totalUsdcStroops: row.totalUsdcStroops } : {}),
    createdAt: row.createdAt.toISOString(),
  });
}

export function toPayrollSchedule(
  record: ScheduleRecord,
  lastRun: ScheduleRun | null,
): PayrollSchedule {
  return {
    id: record.id,
    orgId: record.orgId,
    name: record.name,
    cadence: record.cadence,
    anchorDay: record.anchorDay,
    timeZone: record.timeZone,
    payees: record.payees,
    status: record.status,
    nextRunAt: record.nextRunAt,
    createdBy: record.createdBy,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    lastRun,
  };
}

export async function listSchedulesForOrg(
  db: AppDbClient,
  orgId: string,
): Promise<ScheduleRecord[]> {
  const rows = await db
    .select()
    .from(payrollSchedules)
    .where(eq(payrollSchedules.organizationId, orgId))
    .orderBy(desc(payrollSchedules.createdAt), desc(payrollSchedules.id));
  return rows.map(mapScheduleRow);
}

export async function findScheduleById(
  db: AppDbClient,
  orgId: string,
  scheduleId: string,
): Promise<ScheduleRecord | null> {
  const [row] = await db
    .select()
    .from(payrollSchedules)
    .where(
      and(
        eq(payrollSchedules.organizationId, orgId),
        eq(payrollSchedules.id, scheduleId),
      ),
    )
    .limit(1);
  return row ? mapScheduleRow(row) : null;
}

export async function listDueSchedules(
  db: AppDbClient,
  now: Date,
): Promise<ScheduleRecord[]> {
  const rows = await db
    .select()
    .from(payrollSchedules)
    .where(
      and(
        eq(payrollSchedules.status, "active"),
        lte(payrollSchedules.nextRunAt, now),
      ),
    )
    .orderBy(asc(payrollSchedules.nextRunAt), asc(payrollSchedules.id));
  return rows.map(mapScheduleRow);
}

export async function insertScheduleRow(
  db: AppDbClient,
  record: ScheduleRecord,
): Promise<ScheduleRecord> {
  const [row] = await db
    .insert(payrollSchedules)
    .values({
      id: record.id,
      organizationId: record.orgId,
      name: record.name,
      cadence: record.cadence,
      anchorDay: record.anchorDay,
      timeZone: record.timeZone,
      payees: record.payees,
      status: record.status,
      nextRunAt: new Date(record.nextRunAt),
      createdBy: record.createdBy,
      createdAt: new Date(record.createdAt),
      updatedAt: new Date(record.updatedAt),
    })
    .returning();
  if (!row) throw new Error(`Failed to insert schedule ${record.id}`);
  return mapScheduleRow(row);
}

export async function updateScheduleRow(
  db: AppDbClient,
  orgId: string,
  scheduleId: string,
  patch: Partial<{
    name: string;
    cadence: ScheduleCadence;
    anchorDay: number;
    timeZone: string;
    payees: SchedulePayee[];
    status: ScheduleStatus;
    nextRunAt: string;
    updatedAt: string;
  }>,
): Promise<ScheduleRecord | null> {
  const values: Partial<typeof payrollSchedules.$inferInsert> = {};
  if (patch.name !== undefined) values.name = patch.name;
  if (patch.cadence !== undefined) values.cadence = patch.cadence;
  if (patch.anchorDay !== undefined) values.anchorDay = patch.anchorDay;
  if (patch.timeZone !== undefined) values.timeZone = patch.timeZone;
  if (patch.payees !== undefined) values.payees = patch.payees;
  if (patch.status !== undefined) values.status = patch.status;
  if (patch.nextRunAt !== undefined) values.nextRunAt = new Date(patch.nextRunAt);
  values.updatedAt = new Date(patch.updatedAt ?? new Date().toISOString());
  const [row] = await db
    .update(payrollSchedules)
    .set(values)
    .where(
      and(
        eq(payrollSchedules.organizationId, orgId),
        eq(payrollSchedules.id, scheduleId),
      ),
    )
    .returning();
  return row ? mapScheduleRow(row) : null;
}

export async function deleteScheduleRow(
  db: AppDbClient,
  orgId: string,
  scheduleId: string,
): Promise<boolean> {
  const [row] = await db
    .delete(payrollSchedules)
    .where(
      and(
        eq(payrollSchedules.organizationId, orgId),
        eq(payrollSchedules.id, scheduleId),
      ),
    )
    .returning({ id: payrollSchedules.id });
  return Boolean(row);
}

export async function findScheduleRunByIdempotencyKey(
  db: AppDbClient,
  idempotencyKey: string,
): Promise<ScheduleRun | null> {
  const [row] = await db
    .select()
    .from(scheduleRuns)
    .where(eq(scheduleRuns.idempotencyKey, idempotencyKey))
    .limit(1);
  return row ? mapRunRow(row) : null;
}

export async function insertScheduleRunRow(
  db: AppDbClient,
  input: {
    id: string;
    scheduleId: string;
    orgId: string;
    periodKey: string;
    idempotencyKey: string;
    status: ScheduleRunStatus;
    draftId: string | null;
    failureReason: string | null;
    trigger: ScheduleRunTrigger;
    totalUsdcStroops: string | null;
    createdAt: string;
  },
): Promise<ScheduleRun> {
  const [row] = await db
    .insert(scheduleRuns)
    .values({
      id: input.id,
      scheduleId: input.scheduleId,
      organizationId: input.orgId,
      periodKey: input.periodKey,
      idempotencyKey: input.idempotencyKey,
      status: input.status,
      draftId: input.draftId,
      failureReason: input.failureReason,
      trigger: input.trigger,
      totalUsdcStroops: input.totalUsdcStroops,
      createdAt: new Date(input.createdAt),
    })
    .returning();
  if (!row) throw new Error(`Failed to insert schedule run ${input.id}`);
  return mapRunRow(row);
}

export async function listRunsForSchedule(
  db: AppDbClient,
  scheduleId: string,
  limit = 10,
): Promise<ScheduleRun[]> {
  const rows = await db
    .select()
    .from(scheduleRuns)
    .where(eq(scheduleRuns.scheduleId, scheduleId))
    .orderBy(desc(scheduleRuns.createdAt), desc(scheduleRuns.id))
    .limit(limit);
  return rows.map(mapRunRow);
}

export async function getLatestRunForSchedule(
  db: AppDbClient,
  scheduleId: string,
): Promise<ScheduleRun | null> {
  const runs = await listRunsForSchedule(db, scheduleId, 1);
  return runs[0] ?? null;
}
