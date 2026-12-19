import crypto from "node:crypto";
import { createOpenAI } from "@ai-sdk/openai";
import { generateObject } from "ai";
import { getConfig } from "../config";
import { getDb } from "../db/client";
import { isUniqueViolation } from "../db/errors";
import { insertAuditEvent } from "../db/repositories/auth";
import {
  findInvoiceById,
  findInvoiceForOrg,
  insertInvoiceRow,
  insertInvoiceTemplateRow,
  listInvoiceTemplatesForOrg as listTemplateRowsForOrg,
  listInvoicesForOrg as listInvoiceRowsForOrg,
  updateInvoiceRow,
} from "../db/repositories/invoices";
import { seedDefaultTemplatesForOrg } from "../db/seed-templates";
import { getDemoOrganization, getOrganizationById } from "../auth/service";
import type { Organization } from "../auth/schema";
import { computeLineItemTotal } from "./math";
import { parseInvoiceDraftFromPrompt } from "./draft-parser";
import {
  AiDraftResponseSchema,
  InvoiceDraftSchema,
  InvoiceListResponseSchema,
  InvoiceTemplateSchema,
  StoredInvoiceSchema,
} from "./schema";
import type {
  AiDraftResponse,
  InvoiceCreateRequest,
  InvoiceDraft,
  InvoiceListResponse,
  InvoiceTemplate,
  InvoiceTemplateCreateRequest,
  InvoiceUpdateRequest,
  StoredInvoice,
} from "./schema";

export class InvoiceDomainError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: string[];

  constructor(code: string, message: string, status = 400, details: string[] = []) {
    super(message);
    this.name = "InvoiceDomainError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

const AI_DRAFT_SYSTEM_PROMPT = `You are a read-only invoice and contractor payslip drafting assistant.
Return a structured invoice draft matching the schema. Never invent bank details or secrets.
Line item amounts must be positive numbers in the requested local currency and their sum must
equal totalAmount. Supported currencies: CLP, TRY, IDR, USD. You cannot sign transactions,
hold keys, or move funds.`;

async function resolveOrg(orgId: string): Promise<Organization> {
  return (await getOrganizationById(orgId)) ?? (await getDemoOrganization());
}

function defaultDueDate(): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + 14);
  return date.toISOString().slice(0, 10);
}

async function ensureTemplatesForOrg(
  organization: Organization,
): Promise<InvoiceTemplate[]> {
  const db = await getDb();
  let templates = await listTemplateRowsForOrg(db, organization.id);
  if (templates.length === 0) {
    await seedDefaultTemplatesForOrg(db, organization.id, organization.legalName);
    templates = await listTemplateRowsForOrg(db, organization.id);
  }
  return templates;
}

export async function listInvoicesForOrg(
  orgId: string,
): Promise<InvoiceListResponse> {
  const organization = await resolveOrg(orgId);
  const db = await getDb();
  const [invoices, templates] = await Promise.all([
    listInvoiceRowsForOrg(db, organization.id),
    ensureTemplatesForOrg(organization),
  ]);
  return InvoiceListResponseSchema.parse({
    organization,
    invoices,
    templates,
  });
}

export async function listInvoiceTemplatesForOrg(
  orgId: string,
): Promise<InvoiceTemplate[]> {
  const organization = await resolveOrg(orgId);
  return ensureTemplatesForOrg(organization);
}

export async function getInvoiceForOrg(
  orgId: string,
  invoiceId: string,
): Promise<StoredInvoice> {
  const db = await getDb();
  const invoice = await findInvoiceForOrg(db, orgId, invoiceId);
  if (!invoice) {
    throw new InvoiceDomainError("INVOICE_NOT_FOUND", `Invoice ${invoiceId} was not found`, 404);
  }
  return invoice;
}

export async function createInvoiceForOrg(
  orgId: string,
  actorEmail: string,
  input: InvoiceCreateRequest,
): Promise<StoredInvoice> {
  const db = await getDb();
  const organization = await resolveOrg(orgId);
  const orgTemplates = await ensureTemplatesForOrg(organization);
  const templateId =
    input.templateId ?? orgTemplates[0]?.id ?? `tpl_${organization.id}_executive_minimal`;
  if (input.templateId && !orgTemplates.some((template) => template.id === input.templateId)) {
    throw new InvoiceDomainError(
      "TEMPLATE_NOT_FOUND",
      `Invoice template ${input.templateId} was not found`,
      404,
    );
  }
  const now = new Date().toISOString();
  const id =
    input.id ??
    `INV-${now.slice(0, 10).replace(/-/g, "")}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  if (await findInvoiceById(db, id)) {
    throw new InvoiceDomainError("INVOICE_EXISTS", `Invoice ${id} already exists`, 409);
  }
  const totalAmount = computeLineItemTotal(input.lineItems);
  const invoice = StoredInvoiceSchema.parse({
    id,
    orgId: organization.id,
    recipientName: input.recipientName,
    recipientEmail: input.recipientEmail,
    taxId: input.taxId,
    kycVerified: input.kycVerified,
    currency: input.currency,
    lineItems: input.lineItems,
    totalAmount,
    milestone: input.milestone,
    dueDate: input.dueDate && input.dueDate.trim() !== "" ? input.dueDate : defaultDueDate(),
    notes: input.notes ?? "",
    templateId,
    status: input.status ?? "saved",
    createdAt: now,
    updatedAt: now,
  });
  try {
    return await db.transaction(async (tx) => {
      const inserted = await insertInvoiceRow(tx, invoice);
      await insertAuditEvent(tx, {
        orgId: organization.id,
        actorEmail,
        type: "INVOICE_CREATED",
        summary: `Created invoice ${inserted.id} for ${inserted.recipientName}`,
        metadata: {
          invoiceId: inserted.id,
          currency: inserted.currency,
          templateId: inserted.templateId,
        },
      });
      return inserted;
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new InvoiceDomainError("INVOICE_EXISTS", `Invoice ${id} already exists`, 409);
    }
    throw error;
  }
}

export async function createInvoiceTemplateForOrg(
  orgId: string,
  actorEmail: string,
  input: InvoiceTemplateCreateRequest,
): Promise<InvoiceTemplate> {
  const organization = await resolveOrg(orgId);
  const db = await getDb();
  const template = InvoiceTemplateSchema.parse({
    id: `tpl_${crypto.randomBytes(6).toString("hex")}`,
    orgId: organization.id,
    name: input.name,
    theme: input.theme ?? "custom",
    accentColor: input.accentColor.toUpperCase(),
    legalHeader: input.legalHeader ?? organization.legalName ?? organization.name,
    footer: input.footer ?? "Generated by Confide · Confidential settlement on Stellar Testnet",
    createdAt: new Date().toISOString(),
  });
  return db.transaction(async (tx) => {
    const inserted = await insertInvoiceTemplateRow(tx, template);
    await insertAuditEvent(tx, {
      orgId: organization.id,
      actorEmail,
      type: "INVOICE_TEMPLATE_CREATED",
      summary: `Created custom invoice template ${inserted.name}`,
      metadata: { templateId: inserted.id, accentColor: inserted.accentColor },
    });
    return inserted;
  });
}

export async function updateInvoiceForOrg(
  orgId: string,
  invoiceId: string,
  patch: InvoiceUpdateRequest,
): Promise<StoredInvoice> {
  const db = await getDb();
  const existing = await findInvoiceForOrg(db, orgId, invoiceId);
  if (!existing) {
    throw new InvoiceDomainError("INVOICE_NOT_FOUND", `Invoice ${invoiceId} was not found`, 404);
  }
  const updated = await updateInvoiceRow(db, orgId, invoiceId, {
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    ...(patch.recipientEmail !== undefined ? { recipientEmail: patch.recipientEmail } : {}),
    updatedAt: new Date().toISOString(),
  });
  if (!updated) {
    throw new InvoiceDomainError("INVOICE_NOT_FOUND", `Invoice ${invoiceId} was not found`, 404);
  }
  return updated;
}

export async function markInvoiceEmailed(
  orgId: string,
  invoiceId: string,
): Promise<StoredInvoice> {
  const db = await getDb();
  const now = new Date().toISOString();
  const updated = await updateInvoiceRow(db, orgId, invoiceId, {
    status: "sent",
    lastEmailedAt: now,
    updatedAt: now,
  });
  if (!updated) {
    throw new InvoiceDomainError("INVOICE_NOT_FOUND", `Invoice ${invoiceId} was not found`, 404);
  }
  return updated;
}

function normalizeDraft(draft: InvoiceDraft): InvoiceDraft {
  const totalAmount = computeLineItemTotal(draft.lineItems);
  return InvoiceDraftSchema.parse({ ...draft, totalAmount });
}

async function generateLiveDraft(prompt: string): Promise<{ draft: InvoiceDraft; adapter: string }> {
  const config = getConfig();
  if (new URL(config.ai.baseUrl).hostname === "api.openai.com" && !config.ai.apiKey) {
    throw new InvoiceDomainError(
      "AI_NOT_CONFIGURED",
      "AI draft generation requires ai.api_key for the configured OpenAI endpoint",
      503,
    );
  }
  const provider = createOpenAI({
    name: "openai-compatible",
    baseURL: config.ai.baseUrl,
    apiKey: config.ai.apiKey || "not-required",
  });
  const model =
    config.ai.apiStyle === "responses"
      ? provider.responses(config.ai.model)
      : provider.chat(config.ai.model);
  try {
    const result = await generateObject({
      model,
      schema: InvoiceDraftSchema,
      system: AI_DRAFT_SYSTEM_PROMPT,
      prompt,
    });
    const draft = normalizeDraft(result.object);
    return { draft, adapter: `openai-compatible:${config.ai.model}` };
  } catch (error) {
    throw new InvoiceDomainError(
      "AI_DRAFT_FAILED",
      error instanceof Error ? error.message : "AI invoice draft generation failed",
      502,
    );
  }
}

export async function generateInvoiceDraft(prompt: string): Promise<AiDraftResponse> {
  const config = getConfig();
  let draft: InvoiceDraft;
  let adapter: string;
  if (config.ai.provider === "stub") {
    draft = parseInvoiceDraftFromPrompt(prompt);
    adapter = "stub-nlp-draft-parser";
  } else {
    const generated = await generateLiveDraft(prompt);
    draft = generated.draft;
    adapter = generated.adapter;
  }
  return AiDraftResponseSchema.parse({
    ...draft,
    draft,
    adapter,
  });
}
