import { defaultInvoiceTemplatesForOrg } from "../invoices/templates";
import { invoiceTemplates } from "./schema";
import type { AppDbClient } from "./client";

export async function seedDefaultTemplatesForOrg(
  db: AppDbClient,
  orgId: string,
  legalName?: string,
): Promise<void> {
  const templates = defaultInvoiceTemplatesForOrg(orgId, legalName);
  if (templates.length === 0) return;
  await db
    .insert(invoiceTemplates)
    .values(
      templates.map((template) => ({
        id: template.id,
        organizationId: template.orgId,
        name: template.name,
        theme: template.theme,
        accentColor: template.accentColor,
        legalHeader: template.legalHeader,
        paymentFooter: template.footer,
        defaultNotes: "",
        isDefault: template.theme === "executive-minimal",
        createdAt: new Date(template.createdAt),
        updatedAt: new Date(template.createdAt),
      })),
    )
    .onConflictDoNothing();
}
