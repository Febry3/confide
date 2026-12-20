import { z } from "zod";
import { ExtractedPayoutItemSchema } from "../audit/schema";
import { FxQuoteResponseSchema } from "../fx/schema";
import { StroopsIntegerSchema } from "../fx/schema";
import { DraftTaxSummarySchema } from "../tax/schema";

export const DraftSourceSchema = z.enum([
  "manual",
  "invoice-import",
  "payee-directory",
  "schedule",
]);
export type DraftSource = z.infer<typeof DraftSourceSchema>;

export const DraftStatusSchema = z.enum([
  "draft",
  "submitted",
  "approved",
  "rejected",
  "locked",
]);
export type DraftStatus = z.infer<typeof DraftStatusSchema>;

export const DraftPayoutItemSchema = ExtractedPayoutItemSchema.extend({
  payeeId: z.string().optional(),
  grossLocalAmount: z.number().finite().positive().optional(),
  taxWithheldLocalAmount: z.number().finite().nonnegative().optional(),
  taxCategory: z.string().optional(),
  taxBasis: z.string().optional(),
});
export type DraftPayoutItem = z.infer<typeof DraftPayoutItemSchema>;

export const DraftAuditSummarySchema = z.object({
  errorCount: z.number().int().nonnegative(),
  warningCount: z.number().int().nonnegative(),
  policyCapUsd: z.number().positive(),
  anomalyCounts: z.record(z.string(), z.number().int().nonnegative()),
});
export type DraftAuditSummary = z.infer<typeof DraftAuditSummarySchema>;

export const DraftCreateRequestSchema = z
  .object({
    source: DraftSourceSchema.default("manual"),
    items: z.array(ExtractedPayoutItemSchema).min(1).max(200).optional(),
    payeeIds: z.array(z.string().min(1)).min(1).max(200).optional(),
    invoiceIds: z.array(z.string().min(1)).min(1).max(200).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (!value.items && !value.payeeIds && !value.invoiceIds) {
      context.addIssue({
        code: "custom",
        message: "Provide items, payeeIds or invoiceIds to create a payroll draft",
      });
    }
  });
export type DraftCreateRequest = z.infer<typeof DraftCreateRequestSchema>;

export const DraftUpdateRequestSchema = z
  .object({
    items: z.array(ExtractedPayoutItemSchema).min(1).max(200),
    source: DraftSourceSchema.optional(),
  })
  .strict();
export type DraftUpdateRequest = z.infer<typeof DraftUpdateRequestSchema>;

export const DraftRejectRequestSchema = z
  .object({
    reason: z.string().trim().min(1).max(500),
  })
  .strict();
export type DraftRejectRequest = z.infer<typeof DraftRejectRequestSchema>;

export const DraftActorSchema = z.object({
  userId: z.string(),
  email: z.string(),
  name: z.string(),
});
export type DraftActor = z.infer<typeof DraftActorSchema>;

export const PayrollDraftSchema = z.object({
  id: z.string(),
  orgId: z.string(),
  source: DraftSourceSchema,
  status: DraftStatusSchema,
  items: z.array(DraftPayoutItemSchema),
  totalUsdcStroops: StroopsIntegerSchema,
  totalUsdc: z.string(),
  currencies: z.array(z.string()),
  quoteSnapshot: FxQuoteResponseSchema.nullable(),
  fxQuoteAgeSeconds: z.number().int().nonnegative().nullable(),
  solvencyBalanced: z.boolean().nullable(),
  auditSummary: DraftAuditSummarySchema,
  taxSummary: DraftTaxSummarySchema.nullable(),
  contentHash: z.string(),
  approvedContentHash: z.string().nullable(),
  approvalValid: z.boolean(),
  draftedBy: DraftActorSchema,
  approver: DraftActorSchema.omit({ name: true }).nullable(),
  rejectionReason: z.string().nullable(),
  submittedAt: z.string().nullable(),
  approvedAt: z.string().nullable(),
  rejectedAt: z.string().nullable(),
  lockedAt: z.string().nullable(),
  batchId: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type PayrollDraft = z.infer<typeof PayrollDraftSchema>;

export const PayrollDraftListResponseSchema = z.object({
  drafts: z.array(PayrollDraftSchema),
});
export type PayrollDraftListResponse = z.infer<typeof PayrollDraftListResponseSchema>;

export const DraftErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.string()).optional(),
  }),
});
export type DraftErrorResponse = z.infer<typeof DraftErrorResponseSchema>;
