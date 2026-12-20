import { getDb } from "../db/client";
import { organizations } from "../db/schema";
import { mapOrganizationRow } from "../db/repositories/auth";
import { getOrganizationById, recordAuditEvent } from "../auth/service";
import type { SessionContext } from "../auth/service";
import { isMakerRole } from "../auth/roles";
import {
  findSpentNullifierTimestamps,
  getBatchById,
  getBatchesByOrg,
  updateBatchClaimRecipientEmail,
  updateBatchClaimReminderState,
} from "../db/repositories/batches";
import { getBatchClaimNullifiers } from "../batches/nullifier";
import { batchOrgId } from "../batches/schema";
import type { StoredBatch, StoredClaim } from "../batches/schema";
import type { Organization } from "../auth/schema";
import { getEmailDeliveryAdapter } from "../email/adapter";
import type { EmailDeliveryAdapter } from "../email/adapter";
import { renderReminderEmail } from "../email/templates";
import {
  ManualReminderRequestSchema,
  ManualReminderResponseSchema,
  ReminderDispatchItemSchema,
  ReminderTriggerResponseSchema,
} from "./schema";
import type { ReminderDispatchItem, ReminderTriggerResponse } from "./schema";

export class ReminderDomainError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: string[];

  constructor(code: string, message: string, status = 400, details: string[] = []) {
    super(message);
    this.name = "ReminderDomainError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

type ClaimWithStatus = {
  claim: StoredClaim;
  index: number;
  nullifier: string | undefined;
  claimed: boolean;
  spentAt: string | undefined;
};

function mapBatchClaims(
  batch: StoredBatch,
  spentTimestamps: Map<string, string>,
): ClaimWithStatus[] {
  const nullifiers = getBatchClaimNullifiers(batch);
  return batch.claims.map((claim, index) => {
    const nullifier = nullifiers[index];
    const spentAt = nullifier ? spentTimestamps.get(nullifier) : undefined;
    return {
      claim,
      index,
      nullifier,
      claimed: Boolean(spentAt),
      spentAt,
    };
  });
}

async function loadSpentTimestamps(batches: readonly StoredBatch[]): Promise<Map<string, string>> {
  const db = await getDb();
  const hashes = batches.flatMap((batch) => getBatchClaimNullifiers(batch));
  return findSpentNullifierTimestamps(db, hashes);
}

async function sendOneReminder(input: {
  organization: Organization;
  batch: StoredBatch;
  claim: StoredClaim;
  recipientEmail: string;
  reminderNumber: number;
  automatic: boolean;
  actorEmail: string;
  actorName: string;
  now: Date;
  adapter: EmailDeliveryAdapter;
}): Promise<ReminderDispatchItem> {
  const template = renderReminderEmail({
    organization: input.organization,
    recipientName: input.claim.recipientLabel,
    claimLink: input.claim.claimLink,
    amountUsdc: input.claim.amountUsdc,
    amountUsdcStroops: input.claim.amountUsdcStroops,
    batchId: input.batch.batchId,
    invoiceId: input.claim.invoiceId,
    reminderNumber: input.reminderNumber,
  });
  const emailRecord = await input.adapter.deliver({
    orgId: input.organization.id,
    type: "reminder",
    recipientEmail: input.recipientEmail,
    recipientName: input.claim.recipientLabel,
    subject: template.subject,
    html: template.html,
    text: template.text,
    claimLink: input.claim.claimLink,
    invoiceId: input.claim.invoiceId,
    batchId: input.batch.batchId,
  });
  const db = await getDb();
  await updateBatchClaimReminderState(db, input.batch.batchId, input.claim.invoiceId, {
    reminderCount: input.reminderNumber,
    lastRemindedAt: input.now.toISOString(),
  });
  await recordAuditEvent({
    orgId: input.organization.id,
    actorEmail: input.actorEmail,
    actorName: input.actorName,
    type: "CLAIM_REMINDER_SENT",
    summary: `${input.automatic ? "Automatic" : "Manual"} reminder #${input.reminderNumber} sent to ${input.recipientEmail} for ${input.claim.invoiceId} (batch ${input.batch.batchId})`,
    metadata: {
      batchId: input.batch.batchId,
      invoiceId: input.claim.invoiceId,
      recipientEmail: input.recipientEmail,
      emailId: emailRecord.id,
      reminderNumber: input.reminderNumber.toString(),
      automatic: input.automatic ? "true" : "false",
      deliveryMode: emailRecord.deliveryMode,
      status: emailRecord.status,
    },
  });
  return ReminderDispatchItemSchema.parse({
    batchId: input.batch.batchId,
    invoiceId: input.claim.invoiceId,
    recipientEmail: input.recipientEmail,
    emailId: emailRecord.id,
    reminderCount: input.reminderNumber,
  });
}

function isEmail(value: string | undefined): value is string {
  return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function reminderDue(input: {
  batch: StoredBatch;
  claim: StoredClaim;
  now: Date;
  delayDays: number;
  maxReminders: number;
}): boolean {
  const count = input.claim.reminderCount ?? 0;
  if (count >= input.maxReminders) return false;
  const anchorIso = input.claim.lastRemindedAt ?? input.batch.createdAt;
  const anchor = Date.parse(anchorIso);
  if (!Number.isFinite(anchor)) return true;
  return input.now.getTime() >= anchor + input.delayDays * 24 * 60 * 60 * 1000;
}

export async function sendManualBatchReminders(
  context: SessionContext,
  batchId: string,
  rawInput: unknown,
  options: { emailAdapter?: EmailDeliveryAdapter; now?: Date } = {},
): Promise<import("./schema").ManualReminderResponse> {
  if (!isMakerRole(context.role)) {
    throw new ReminderDomainError(
      "ROLE_FORBIDDEN",
      "Finance Admin (maker) role is required to send claim reminders",
      403,
    );
  }
  const input = ManualReminderRequestSchema.parse(rawInput);
  const db = await getDb();
  const organization =
    (await getOrganizationById(context.activeOrg.id)) ?? context.activeOrg;
  const batch = await getBatchById(db, batchId);
  if (!batch || batchOrgId(batch) !== organization.id) {
    throw new ReminderDomainError(
      "BATCH_NOT_FOUND",
      `Committed batch ${batchId} was not found for this organization`,
      404,
    );
  }
  const now = options.now ?? new Date();
  const adapter = options.emailAdapter ?? getEmailDeliveryAdapter();
  const timestamps = await loadSpentTimestamps([batch]);
  const claims = mapBatchClaims(batch, timestamps);
  const contactMap = new Map<string, string>();
  for (const contact of input.contacts ?? []) {
    contactMap.set(contact.invoiceId, contact.email);
  }
  const reminders: ReminderDispatchItem[] = [];
  let skipped = 0;
  if (input.invoiceId) {
    const entry = claims.find((candidate) => candidate.claim.invoiceId === input.invoiceId);
    if (!entry) {
      throw new ReminderDomainError(
        "CLAIM_NOT_FOUND",
        `Invoice ${input.invoiceId} was not found in batch ${batchId}`,
        404,
      );
    }
    if (entry.claimed) {
      throw new ReminderDomainError(
        "CLAIM_ALREADY_CLAIMED",
        `Claim ${input.invoiceId} has already been claimed; reminders are stopped`,
        409,
      );
    }
    const currentCount = entry.claim.reminderCount ?? 0;
    if (currentCount >= organization.reminderMaxCount) {
      throw new ReminderDomainError(
        "REMINDER_CAP_REACHED",
        `Reminder cap (${organization.reminderMaxCount}) reached for ${input.invoiceId}`,
        409,
      );
    }
    const recipientEmail = (
      input.recipientEmail ??
      contactMap.get(entry.claim.invoiceId) ??
      entry.claim.recipientEmail
    )?.trim();
    if (!isEmail(recipientEmail)) {
      throw new ReminderDomainError(
        "MISSING_RECIPIENT_EMAIL",
        `A valid recipient email is required to send a reminder for ${input.invoiceId}`,
        400,
        [`invoiceId: ${input.invoiceId}`],
      );
    }
    if (!entry.claim.recipientEmail || entry.claim.recipientEmail !== recipientEmail) {
      await updateBatchClaimRecipientEmail(db, batchId, input.invoiceId, recipientEmail);
    }
    const reminder = await sendOneReminder({
      organization,
      batch,
      claim: entry.claim,
      recipientEmail,
      reminderNumber: currentCount + 1,
      automatic: false,
      actorEmail: context.user.email,
      actorName: context.user.name,
      now,
      adapter,
    });
    reminders.push(reminder);
  } else {
    const targets = claims.filter((entry) => !entry.claimed);
    const missing: string[] = [];
    for (const entry of targets) {
      if ((entry.claim.reminderCount ?? 0) >= organization.reminderMaxCount) {
        skipped += 1;
        continue;
      }
      const recipientEmail = (
        contactMap.get(entry.claim.invoiceId) ?? entry.claim.recipientEmail
      )?.trim();
      if (!isEmail(recipientEmail)) {
        missing.push(`${entry.claim.invoiceId}: missing recipient email`);
        continue;
      }
      if (!entry.claim.recipientEmail || entry.claim.recipientEmail !== recipientEmail) {
        await updateBatchClaimRecipientEmail(db, batchId, entry.claim.invoiceId, recipientEmail);
      }
      const reminder = await sendOneReminder({
        organization,
        batch,
        claim: entry.claim,
        recipientEmail,
        reminderNumber: (entry.claim.reminderCount ?? 0) + 1,
        automatic: false,
        actorEmail: context.user.email,
        actorName: context.user.name,
        now,
        adapter,
      });
      reminders.push(reminder);
    }
    if (missing.length > 0 && reminders.length === 0) {
      throw new ReminderDomainError(
        "MISSING_RECIPIENT_EMAIL",
        "Attach a valid recipient email for unclaimed contractors before sending reminders",
        400,
        missing,
      );
    }
    if (missing.length > 0) {
      skipped += missing.length;
    }
  }
  return ManualReminderResponseSchema.parse({
    count: reminders.length,
    skipped,
    reminders,
  });
}

export async function processClaimReminders(
  options: {
    now?: Date;
    emailAdapter?: EmailDeliveryAdapter;
  } = {},
): Promise<ReminderTriggerResponse> {
  const db = await getDb();
  const now = options.now ?? new Date();
  const adapter = options.emailAdapter ?? getEmailDeliveryAdapter();
  const orgRows = await db.select().from(organizations);
  const orgs = orgRows.map(mapOrganizationRow);
  const reminders: ReminderDispatchItem[] = [];
  let skipped = 0;
  for (const organization of orgs) {
    const batches = await getBatchesByOrg(db, organization.id);
    if (batches.length === 0) continue;
    const timestamps = await loadSpentTimestamps(batches);
    for (const batch of batches) {
      const claims = mapBatchClaims(batch, timestamps);
      for (const entry of claims) {
        if (entry.claimed) {
          skipped += 1;
          continue;
        }
        if (
          !reminderDue({
            batch,
            claim: entry.claim,
            now,
            delayDays: organization.reminderDelayDays,
            maxReminders: organization.reminderMaxCount,
          })
        ) {
          skipped += 1;
          continue;
        }
        const recipientEmail = entry.claim.recipientEmail?.trim();
        if (!isEmail(recipientEmail)) {
          skipped += 1;
          continue;
        }
        const sending = await sendOneReminder({
          organization,
          batch,
          claim: entry.claim,
          recipientEmail,
          reminderNumber: (entry.claim.reminderCount ?? 0) + 1,
          automatic: true,
          actorEmail: "scheduler@confide.system",
          actorName: "Reminder Runner",
          now,
          adapter,
        });
        reminders.push(sending);
      }
    }
  }
  return ReminderTriggerResponseSchema.parse({
    organizationsChecked: orgs.length,
    sent: reminders.length,
    skipped,
    reminders,
  });
}
