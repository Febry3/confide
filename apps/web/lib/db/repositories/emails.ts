import { desc, eq } from "drizzle-orm";
import type { AppDbClient } from "../client";
import { emails, invoices } from "../schema";
import { StoredEmailSchema } from "../../email/schema";
import type { StoredEmail } from "../../email/schema";

type EmailRow = typeof emails.$inferSelect;

export function mapEmailRow(row: EmailRow): StoredEmail {
  return StoredEmailSchema.parse({
    id: row.id,
    orgId: row.organizationId,
    type: row.kind,
    recipientEmail: row.recipientEmail,
    recipientName: row.recipientName,
    subject: row.subject,
    html: row.htmlBody,
    text: row.textPreview,
    status: row.status,
    deliveryMode: row.deliveryMode,
    providerMessageId: row.providerMessageId,
    claimLink: row.claimLink,
    invoiceId: row.invoiceId ?? row.invoiceRef ?? null,
    batchId: row.batchId,
    createdAt: row.sentAt.toISOString(),
  });
}

async function resolveInvoiceReference(
  db: AppDbClient,
  invoiceId: string | null,
): Promise<{ invoiceId: string | null; invoiceRef: string | null }> {
  if (!invoiceId) return { invoiceId: null, invoiceRef: null };
  const [row] = await db
    .select({ id: invoices.id })
    .from(invoices)
    .where(eq(invoices.id, invoiceId))
    .limit(1);
  if (row) return { invoiceId: row.id, invoiceRef: invoiceId };
  return { invoiceId: null, invoiceRef: invoiceId };
}

export async function insertEmailRow(
  db: AppDbClient,
  email: StoredEmail,
): Promise<StoredEmail> {
  const parsed = StoredEmailSchema.parse(email);
  const invoiceReference = await resolveInvoiceReference(db, parsed.invoiceId);
  const [row] = await db
    .insert(emails)
    .values({
      id: parsed.id,
      organizationId: parsed.orgId,
      kind: parsed.type,
      recipientEmail: parsed.recipientEmail,
      recipientName: parsed.recipientName,
      subject: parsed.subject,
      htmlBody: parsed.html,
      textPreview: parsed.text,
      deliveryMode: parsed.deliveryMode,
      status: parsed.status,
      providerMessageId: parsed.providerMessageId,
      batchId: parsed.batchId,
      invoiceId: invoiceReference.invoiceId,
      invoiceRef: invoiceReference.invoiceRef,
      claimLink: parsed.claimLink,
      sentAt: new Date(parsed.createdAt),
    })
    .returning();
  if (!row) throw new Error(`Failed to insert email ${parsed.id}`);
  return mapEmailRow(row);
}

export async function listEmailsForOrg(
  db: AppDbClient,
  orgId: string,
): Promise<StoredEmail[]> {
  const rows = await db
    .select()
    .from(emails)
    .where(eq(emails.organizationId, orgId))
    .orderBy(desc(emails.sentAt));
  return rows.map(mapEmailRow);
}
