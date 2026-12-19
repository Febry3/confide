import { z } from "zod";
import { OrganizationSchema } from "../auth/schema";

export const InvoiceCurrencySchema = z.enum(["CLP", "TRY", "IDR", "USD"]);
export type InvoiceCurrency = z.infer<typeof InvoiceCurrencySchema>;

export const InvoiceLineItemSchema = z.object({
  description: z.string().trim().min(1).max(240),
  amount: z.number().finite().positive(),
});
export type InvoiceLineItem = z.infer<typeof InvoiceLineItemSchema>;

export const InvoiceStatusSchema = z.enum(["draft", "saved", "queued", "sent"]);
export type InvoiceStatus = z.infer<typeof InvoiceStatusSchema>;

export const InvoiceTemplateThemeSchema = z.enum([
  "executive-minimal",
  "corporate-ledger",
  "confidential-dark",
  "custom",
]);
export type InvoiceTemplateTheme = z.infer<typeof InvoiceTemplateThemeSchema>;

export const InvoiceTemplateSchema = z.object({
  id: z.string().min(1),
  orgId: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  theme: InvoiceTemplateThemeSchema,
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "accentColor must be a #RRGGBB hex color"),
  legalHeader: z.string().trim().max(240).default(""),
  footer: z.string().trim().max(240).default(""),
  createdAt: z.string(),
});
export type InvoiceTemplate = z.infer<typeof InvoiceTemplateSchema>;

export const InvoiceTemplateCreateRequestSchema = z.object({
  name: z.string().trim().min(1).max(120),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  legalHeader: z.string().trim().max(240).optional(),
  footer: z.string().trim().max(240).optional(),
  theme: InvoiceTemplateThemeSchema.optional(),
});
export type InvoiceTemplateCreateRequest = z.infer<typeof InvoiceTemplateCreateRequestSchema>;

export const InvoiceIdSchema = z
  .string()
  .trim()
  .min(3)
  .max(80)
  .regex(/^[A-Za-z0-9_-]+$/, "Invoice ID may only contain letters, numbers, _ and -");

export const InvoiceDraftSchema = z.object({
  recipientName: z.string().trim().min(1).max(160),
  recipientEmail: z.string().trim().email(),
  taxId: z.string().trim().max(120).default(""),
  kycVerified: z.boolean(),
  currency: InvoiceCurrencySchema,
  lineItems: z.array(InvoiceLineItemSchema).min(1).max(50),
  totalAmount: z.number().finite().positive(),
  milestone: z.string().trim().min(1).max(200),
  dueDate: z.string().trim().min(1).max(40),
  notes: z.string().trim().max(2000).default(""),
});
export type InvoiceDraft = z.infer<typeof InvoiceDraftSchema>;

export const InvoiceCreateRequestSchema = z.object({
  id: InvoiceIdSchema.optional(),
  recipientName: z.string().trim().min(1).max(160),
  recipientEmail: z.string().trim().email(),
  taxId: z.string().trim().max(120).default(""),
  kycVerified: z.boolean().default(true),
  currency: InvoiceCurrencySchema,
  lineItems: z.array(InvoiceLineItemSchema).min(1).max(50),
  milestone: z.string().trim().min(1).max(200),
  dueDate: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(2000).optional(),
  templateId: z.string().trim().min(1).optional(),
  status: InvoiceStatusSchema.optional(),
});
export type InvoiceCreateRequest = z.infer<typeof InvoiceCreateRequestSchema>;

export const StoredInvoiceSchema = z.object({
  id: z.string(),
  orgId: z.string(),
  recipientName: z.string(),
  recipientEmail: z.string().email(),
  taxId: z.string(),
  kycVerified: z.boolean(),
  currency: InvoiceCurrencySchema,
  lineItems: z.array(InvoiceLineItemSchema),
  totalAmount: z.number().finite().positive(),
  milestone: z.string(),
  dueDate: z.string(),
  notes: z.string(),
  templateId: z.string(),
  status: InvoiceStatusSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  lastEmailedAt: z.string().optional(),
});
export type StoredInvoice = z.infer<typeof StoredInvoiceSchema>;

export const AiDraftRequestSchema = z.object({
  prompt: z.string().trim().min(3).max(4000),
});
export type AiDraftRequest = z.infer<typeof AiDraftRequestSchema>;

export const AiDraftResponseSchema = InvoiceDraftSchema.extend({
  adapter: z.string(),
  draft: InvoiceDraftSchema,
});
export type AiDraftResponse = z.infer<typeof AiDraftResponseSchema>;

export const InvoiceListResponseSchema = z.object({
  organization: OrganizationSchema,
  invoices: z.array(StoredInvoiceSchema),
  templates: z.array(InvoiceTemplateSchema),
});
export type InvoiceListResponse = z.infer<typeof InvoiceListResponseSchema>;

export const InvoiceTemplateListResponseSchema = z.object({
  templates: z.array(InvoiceTemplateSchema),
});
export type InvoiceTemplateListResponse = z.infer<typeof InvoiceTemplateListResponseSchema>;

export const InvoiceUpdateRequestSchema = z.object({
  status: InvoiceStatusSchema.optional(),
  recipientEmail: z.string().trim().email().optional(),
});
export type InvoiceUpdateRequest = z.infer<typeof InvoiceUpdateRequestSchema>;

export const InvoiceErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.string()).optional(),
  }),
});
export type InvoiceErrorResponse = z.infer<typeof InvoiceErrorResponseSchema>;
