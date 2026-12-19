import { getDb } from "../db/client";
import {
  getBatchById,
  updateBatchClaimRecipientEmail,
} from "../db/repositories/batches";
import { listEmailsForOrg as listEmailRowsForOrg } from "../db/repositories/emails";
import { findInvoiceTemplateById } from "../db/repositories/invoices";
import { batchOrgId } from "../batches/schema";
import type { StoredBatch } from "../batches/schema";
import { getDemoOrganization, getOrganizationById, recordAuditEvent } from "../auth/service";
import type { Organization } from "../auth/schema";
import { getInvoiceForOrg, markInvoiceEmailed } from "../invoices/service";
import { getEmailDeliveryAdapter } from "./adapter";
import type { EmailDeliveryAdapter } from "./adapter";
import { EmailDomainError } from "./errors";
import { EmailListResponseSchema, StoredEmailSchema } from "./schema";
import type {
  ClaimContact,
  EmailListResponse,
  SendClaimEmailRequest,
  StoredEmail,
} from "./schema";
import {
  extractEmailBodyHtml,
  renderClaimEmailHtml,
  renderClaimEmailText,
  renderInvoiceEmailHtml,
  renderInvoiceEmailText,
} from "./templates";

async function resolveOrg(orgId: string): Promise<Organization> {
  return (await getOrganizationById(orgId)) ?? (await getDemoOrganization());
}

export async function listEmailsForOrg(orgId: string): Promise<EmailListResponse> {
  const organization = await resolveOrg(orgId);
  const db = await getDb();
  const emails = await listEmailRowsForOrg(db, organization.id);
  return EmailListResponseSchema.parse({
    organization,
    emails,
  });
}

function assertEmail(value: string | undefined, details: string[]): string {
  const email = (value ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new EmailDomainError(
      "MISSING_RECIPIENT_EMAIL",
      "A valid recipient email address is required to dispatch this email",
      400,
      details,
    );
  }
  return email;
}

export async function sendInvoiceEmail(
  orgId: string,
  actorEmail: string,
  invoiceId: string,
  overrideRecipientEmail: string | undefined,
  adapter: EmailDeliveryAdapter = getEmailDeliveryAdapter(),
): Promise<StoredEmail> {
  const organization = await resolveOrg(orgId);
  const db = await getDb();
  const invoice = await getInvoiceForOrg(organization.id, invoiceId);
  const template = await findInvoiceTemplateById(db, invoice.templateId);
  const recipientEmail = assertEmail(
    overrideRecipientEmail ?? invoice.recipientEmail,
    [`invoiceId: ${invoiceId}`],
  );
  const html = renderInvoiceEmailHtml({ organization, invoice, template });
  const text = renderInvoiceEmailText({ organization, invoice });
  const record = await adapter.deliver({
    orgId: organization.id,
    type: "invoice",
    recipientEmail,
    recipientName: invoice.recipientName,
    subject: `Invoice ${invoice.id} · ${organization.name}`,
    html,
    text,
    invoiceId: invoice.id,
  });
  await markInvoiceEmailed(organization.id, invoice.id);
  await recordAuditEvent({
    orgId: organization.id,
    actorEmail,
    type: "EMAIL_DISPATCHED",
    summary: `Sent Invoice / Payslip email ${invoice.id} to ${recipientEmail} via ${record.deliveryMode}`,
    metadata: {
      emailId: record.id,
      type: "invoice",
      invoiceId: invoice.id,
      deliveryMode: record.deliveryMode,
      status: record.status,
    },
  });
  return record;
}

type ClaimTarget = {
  invoiceId: string;
  recipientLabel: string;
  recipientEmail: string;
  claimLink: string;
  amountUsdc: string;
  amountUsdcStroops: string;
};

function resolveClaimTargets(
  batch: StoredBatch,
  batchId: string,
  request: SendClaimEmailRequest,
  orgId: string,
): ClaimTarget[] {
  if (batchOrgId(batch) !== orgId) {
    throw new EmailDomainError(
      "BATCH_NOT_FOUND",
      `Committed batch ${batchId} was not found for this organization`,
      404,
    );
  }
  const contactMap = new Map<string, string>();
  for (const contact of request.contacts ?? []) {
    contactMap.set(contact.invoiceId, contact.email);
  }
  const claims = batch.claims;
  if (claims.length === 0) {
    throw new EmailDomainError("NO_CLAIMS", `Batch ${batchId} has no contractor claims`, 400);
  }
  if (request.invoiceId) {
    const claim = claims.find((candidate) => candidate.invoiceId === request.invoiceId);
    if (!claim) {
      throw new EmailDomainError(
        "CLAIM_NOT_FOUND",
        `Invoice ${request.invoiceId} was not found in batch ${batchId}`,
        404,
      );
    }
    const recipientEmail = assertEmail(
      request.recipientEmail ?? contactMap.get(claim.invoiceId) ?? claim.recipientEmail,
      [`batchId: ${batchId}`, `invoiceId: ${claim.invoiceId}`],
    );
    return [
      {
        invoiceId: claim.invoiceId,
        recipientLabel: claim.recipientLabel,
        recipientEmail,
        claimLink: claim.claimLink,
        amountUsdc: claim.amountUsdc,
        amountUsdcStroops: claim.amountUsdcStroops,
      },
    ];
  }
  const missing: string[] = [];
  const targets = claims.map((claim): ClaimTarget | null => {
    const email =
      contactMap.get(claim.invoiceId) ??
      claim.recipientEmail ??
      (claims.length === 1 ? request.recipientEmail : undefined);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      missing.push(`${claim.invoiceId}: missing recipient email`);
      return null;
    }
    return {
      invoiceId: claim.invoiceId,
      recipientLabel: claim.recipientLabel,
      recipientEmail: email,
      claimLink: claim.claimLink,
      amountUsdc: claim.amountUsdc,
      amountUsdcStroops: claim.amountUsdcStroops,
    };
  });
  if (missing.length > 0) {
    throw new EmailDomainError(
      "MISSING_RECIPIENT_EMAIL",
      "Attach a valid recipient email for every contractor before bulk claim dispatch",
      400,
      missing,
    );
  }
  return targets.filter((target): target is ClaimTarget => target !== null);
}

export async function sendClaimEmails(
  orgId: string,
  actorEmail: string,
  request: SendClaimEmailRequest,
  adapter: EmailDeliveryAdapter = getEmailDeliveryAdapter(),
): Promise<{ emails: StoredEmail[] }> {
  const organization = await resolveOrg(orgId);
  const db = await getDb();
  const batch = await getBatchById(db, request.batchId);
  if (!batch || batchOrgId(batch) !== organization.id) {
    throw new EmailDomainError(
      "BATCH_NOT_FOUND",
      `Committed batch ${request.batchId} was not found for this organization`,
      404,
    );
  }
  const targets = resolveClaimTargets(batch, request.batchId, request, organization.id);

  await db.transaction(async (tx) => {
    for (const target of targets) {
      await updateBatchClaimRecipientEmail(
        tx,
        request.batchId,
        target.invoiceId,
        target.recipientEmail,
      );
    }
  });

  const records: StoredEmail[] = [];
  for (const target of targets) {
    const html = renderClaimEmailHtml({
      organization,
      recipientName: target.recipientLabel,
      claimLink: target.claimLink,
      amountUsdc: target.amountUsdc,
      amountUsdcStroops: target.amountUsdcStroops,
      batchId: request.batchId,
      invoiceId: target.invoiceId,
    });
    const text = renderClaimEmailText({
      organization,
      recipientName: target.recipientLabel,
      claimLink: target.claimLink,
      amountUsdc: target.amountUsdc,
      batchId: request.batchId,
    });
    const record = await adapter.deliver({
      orgId: organization.id,
      type: "claim",
      recipientEmail: target.recipientEmail,
      recipientName: target.recipientLabel,
      subject: `Confidential Payout Claim · ${organization.name} · ${target.invoiceId}`,
      html,
      text,
      claimLink: target.claimLink,
      invoiceId: target.invoiceId,
      batchId: request.batchId,
    });
    records.push(record);
    await recordAuditEvent({
      orgId: organization.id,
      actorEmail,
      type: "EMAIL_DISPATCHED",
      summary: `Sent Confidential Payout Claim Email for ${target.invoiceId} to ${target.recipientEmail} via ${record.deliveryMode}`,
      metadata: {
        emailId: record.id,
        type: "claim",
        batchId: request.batchId,
        invoiceId: target.invoiceId,
        deliveryMode: record.deliveryMode,
        status: record.status,
      },
    });
  }
  return { emails: records };
}

export async function attachClaimEmails(
  orgId: string,
  batchId: string,
  contacts: readonly ClaimContact[],
): Promise<void> {
  const db = await getDb();
  const batch = await getBatchById(db, batchId);
  if (!batch || batchOrgId(batch) !== orgId) {
    throw new EmailDomainError(
      "BATCH_NOT_FOUND",
      `Committed batch ${batchId} was not found for this organization`,
      404,
    );
  }
  for (const contact of contacts) {
    if (!batch.claims.some((claim) => claim.invoiceId === contact.invoiceId)) {
      throw new EmailDomainError(
        "CLAIM_NOT_FOUND",
        `Invoice ${contact.invoiceId} was not found in batch ${batchId}`,
        404,
      );
    }
  }
  await db.transaction(async (tx) => {
    for (const contact of contacts) {
      await updateBatchClaimRecipientEmail(tx, batchId, contact.invoiceId, contact.email);
    }
  });
}

export function parseStoredEmail(payload: unknown): StoredEmail {
  return StoredEmailSchema.parse(payload);
}

export function emailPreviewBody(email: StoredEmail): string {
  return extractEmailBodyHtml(email.html);
}
