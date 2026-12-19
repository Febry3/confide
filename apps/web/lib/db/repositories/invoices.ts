import { asc, desc, eq } from "drizzle-orm";
import type { AppDbClient } from "../client";
import { invoices, invoiceTemplates } from "../schema";
import {
  InvoiceTemplateSchema,
  StoredInvoiceSchema,
} from "../../invoices/schema";
import type {
  InvoiceTemplate,
  StoredInvoice,
} from "../../invoices/schema";

type InvoiceTemplateRow = typeof invoiceTemplates.$inferSelect;
type InvoiceRow = typeof invoices.$inferSelect;

export function mapInvoiceTemplateRow(row: InvoiceTemplateRow): InvoiceTemplate {
  return InvoiceTemplateSchema.parse({
    id: row.id,
    orgId: row.organizationId,
    name: row.name,
    theme: row.theme,
    accentColor: row.accentColor,
    legalHeader: row.legalHeader,
    footer: row.paymentFooter,
    createdAt: row.createdAt.toISOString(),
  });
}

export function mapInvoiceRow(row: InvoiceRow): StoredInvoice {
  return StoredInvoiceSchema.parse({
    id: row.id,
    orgId: row.organizationId,
    recipientName: row.recipientName,
    recipientEmail: row.recipientEmail,
    taxId: row.taxId,
    kycVerified: row.kycVerified,
    currency: row.localCurrency,
    lineItems: row.lineItems,
    totalAmount: Number(row.localAmount),
    milestone: row.milestone,
    dueDate: row.dueDate,
    notes: row.notes,
    templateId: row.templateId ?? `tpl_${row.organizationId}_executive_minimal`,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ...(row.lastEmailedAt
      ? { lastEmailedAt: row.lastEmailedAt.toISOString() }
      : {}),
  });
}

const THEME_ORDER: Record<string, number> = {
  "executive-minimal": 0,
  "corporate-ledger": 1,
  "confidential-dark": 2,
  custom: 3,
};

export async function listInvoiceTemplatesForOrg(
  db: AppDbClient,
  orgId: string,
): Promise<InvoiceTemplate[]> {
  const rows = await db
    .select()
    .from(invoiceTemplates)
    .where(eq(invoiceTemplates.organizationId, orgId))
    .orderBy(asc(invoiceTemplates.createdAt), asc(invoiceTemplates.id));
  return rows
    .map(mapInvoiceTemplateRow)
    .sort((left, right) => {
      const rankDiff =
        (THEME_ORDER[left.theme] ?? 99) - (THEME_ORDER[right.theme] ?? 99);
      if (rankDiff !== 0) return rankDiff;
      const timeDiff = left.createdAt.localeCompare(right.createdAt);
      if (timeDiff !== 0) return timeDiff;
      return left.id.localeCompare(right.id);
    });
}

export async function findInvoiceTemplateById(
  db: AppDbClient,
  templateId: string,
): Promise<InvoiceTemplate | null> {
  const [row] = await db
    .select()
    .from(invoiceTemplates)
    .where(eq(invoiceTemplates.id, templateId))
    .limit(1);
  return row ? mapInvoiceTemplateRow(row) : null;
}

export async function insertInvoiceTemplateRow(
  db: AppDbClient,
  template: InvoiceTemplate,
): Promise<InvoiceTemplate> {
  const [row] = await db
    .insert(invoiceTemplates)
    .values({
      id: template.id,
      organizationId: template.orgId,
      name: template.name,
      theme: template.theme,
      accentColor: template.accentColor,
      legalHeader: template.legalHeader,
      paymentFooter: template.footer,
      defaultNotes: "",
      isDefault: false,
      createdAt: new Date(template.createdAt),
      updatedAt: new Date(template.createdAt),
    })
    .returning();
  if (!row) throw new Error(`Failed to insert invoice template ${template.id}`);
  return mapInvoiceTemplateRow(row);
}

export async function listInvoicesForOrg(
  db: AppDbClient,
  orgId: string,
): Promise<StoredInvoice[]> {
  const rows = await db
    .select()
    .from(invoices)
    .where(eq(invoices.organizationId, orgId))
    .orderBy(desc(invoices.createdAt));
  return rows.map(mapInvoiceRow);
}

export async function findInvoiceById(
  db: AppDbClient,
  invoiceId: string,
): Promise<StoredInvoice | null> {
  const [row] = await db
    .select()
    .from(invoices)
    .where(eq(invoices.id, invoiceId))
    .limit(1);
  return row ? mapInvoiceRow(row) : null;
}

export async function findInvoiceForOrg(
  db: AppDbClient,
  orgId: string,
  invoiceId: string,
): Promise<StoredInvoice | null> {
  const [row] = await db
    .select()
    .from(invoices)
    .where(eq(invoices.id, invoiceId))
    .limit(1);
  if (!row || row.organizationId !== orgId) return null;
  return mapInvoiceRow(row);
}

export async function insertInvoiceRow(
  db: AppDbClient,
  invoice: StoredInvoice,
): Promise<StoredInvoice> {
  const [row] = await db
    .insert(invoices)
    .values({
      id: invoice.id,
      organizationId: invoice.orgId,
      templateId: invoice.templateId,
      invoiceNumber: invoice.id,
      recipientName: invoice.recipientName,
      recipientEmail: invoice.recipientEmail,
      taxId: invoice.taxId,
      kycVerified: invoice.kycVerified,
      localCurrency: invoice.currency,
      lineItems: invoice.lineItems,
      localAmount: invoice.totalAmount.toFixed(2),
      milestone: invoice.milestone,
      dueDate: invoice.dueDate,
      notes: invoice.notes,
      status: invoice.status,
      lastEmailedAt: invoice.lastEmailedAt
        ? new Date(invoice.lastEmailedAt)
        : null,
      createdAt: new Date(invoice.createdAt),
      updatedAt: new Date(invoice.updatedAt),
    })
    .returning();
  if (!row) throw new Error(`Failed to insert invoice ${invoice.id}`);
  return mapInvoiceRow(row);
}

export async function updateInvoiceRow(
  db: AppDbClient,
  orgId: string,
  invoiceId: string,
  patch: {
    status?: string;
    recipientEmail?: string;
    lastEmailedAt?: string;
    updatedAt: string;
  },
): Promise<StoredInvoice | null> {
  const set: Partial<typeof invoices.$inferInsert> = {
    updatedAt: new Date(patch.updatedAt),
  };
  if (patch.status !== undefined) set.status = patch.status;
  if (patch.recipientEmail !== undefined) set.recipientEmail = patch.recipientEmail;
  if (patch.lastEmailedAt !== undefined) {
    set.lastEmailedAt = new Date(patch.lastEmailedAt);
  }
  const [row] = await db
    .update(invoices)
    .set(set)
    .where(eq(invoices.id, invoiceId))
    .returning();
  if (!row || row.organizationId !== orgId) return null;
  return mapInvoiceRow(row);
}
