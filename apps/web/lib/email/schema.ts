import { z } from "zod";
import { OrganizationSchema } from "../auth/schema";

export const EmailTypeSchema = z.enum(["invoice", "claim", "approval", "reminder"]);
export type EmailType = z.infer<typeof EmailTypeSchema>;

export const EmailDeliveryModeSchema = z.enum(["sandbox", "resend", "gmail"]);
export type EmailDeliveryMode = z.infer<typeof EmailDeliveryModeSchema>;

export const EmailStatusSchema = z.enum(["delivered_sandbox", "sent", "failed"]);
export type EmailStatus = z.infer<typeof EmailStatusSchema>;

export const StoredEmailSchema = z.object({
  id: z.string().min(1),
  orgId: z.string().min(1),
  type: EmailTypeSchema,
  recipientEmail: z.string().email(),
  recipientName: z.string(),
  subject: z.string().min(1),
  html: z.string().min(1),
  text: z.string(),
  status: EmailStatusSchema,
  deliveryMode: EmailDeliveryModeSchema,
  providerMessageId: z.string().nullable(),
  claimLink: z.string().url().nullable(),
  invoiceId: z.string().nullable(),
  batchId: z.string().nullable(),
  createdAt: z.string(),
});
export type StoredEmail = z.infer<typeof StoredEmailSchema>;

export const EmailListResponseSchema = z.object({
  organization: OrganizationSchema,
  emails: z.array(StoredEmailSchema),
});
export type EmailListResponse = z.infer<typeof EmailListResponseSchema>;

export const SendInvoiceEmailRequestSchema = z.object({
  invoiceId: z.string().min(1),
  recipientEmail: z.string().trim().email().optional(),
});
export type SendInvoiceEmailRequest = z.infer<typeof SendInvoiceEmailRequestSchema>;

export const ClaimContactSchema = z.object({
  invoiceId: z.string().min(1),
  email: z.string().trim().email(),
});
export type ClaimContact = z.infer<typeof ClaimContactSchema>;

export const SendClaimEmailRequestSchema = z.object({
  batchId: z.string().min(1),
  invoiceId: z.string().min(1).optional(),
  recipientEmail: z.string().trim().email().optional(),
  contacts: z.array(ClaimContactSchema).optional(),
  dispatchAll: z.boolean().optional(),
});
export type SendClaimEmailRequest = z.infer<typeof SendClaimEmailRequestSchema>;

export const BulkEmailDispatchResponseSchema = z.object({
  count: z.number().int().nonnegative(),
  emails: z.array(StoredEmailSchema),
  dispatched: z.array(StoredEmailSchema),
});
export type BulkEmailDispatchResponse = z.infer<typeof BulkEmailDispatchResponseSchema>;

export const UpdateClaimContactsRequestSchema = z.object({
  contacts: z.array(ClaimContactSchema).min(1),
});
export type UpdateClaimContactsRequest = z.infer<typeof UpdateClaimContactsRequestSchema>;

export const EmailErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.string()).optional(),
  }),
});
export type EmailErrorResponse = z.infer<typeof EmailErrorResponseSchema>;
