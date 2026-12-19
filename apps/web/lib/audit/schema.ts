import { z } from "zod";

export const AnomalyCodeSchema = z.enum([
  "DUPLICATE_INVOICE",
  "MATH_MISMATCH",
  "MISSING_KYC",
  "CAP_EXCEEDED",
]);

export const AnomalySeveritySchema = z.enum(["warning", "error"]);

export const AnomalySchema = z.object({
  severity: AnomalySeveritySchema,
  code: AnomalyCodeSchema,
  message: z.string().min(1),
});

export const LineItemSchema = z.object({
  description: z.string().min(1),
  amount: z.number().finite(),
});

export const ExtractedPayoutItemSchema = z.object({
  id: z.string().trim().min(1),
  recipientLabel: z.string().trim().min(1),
  localCurrency: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/, "localCurrency must be a 3-letter ISO currency code")
    .transform((value) => value.toUpperCase()),
  localAmount: z.number().finite().positive(),
  kycVerified: z.boolean(),
  taxId: z.string().trim().optional(),
  recipientEmail: z.string().trim().email().optional(),
  milestone: z.string().trim().min(1),
  dueDate: z.string().trim().optional(),
  lineItems: z.array(LineItemSchema).optional(),
});

export const AuditedPayoutItemSchema = ExtractedPayoutItemSchema.extend({
  anomalies: z.array(AnomalySchema),
});

export const AuditExtractionSchema = z.object({
  items: z.array(ExtractedPayoutItemSchema).min(1),
});

export const DocumentAuditMetaSchema = z.object({
  fileName: z.string(),
  kind: z.enum(["csv", "pdf", "image"]),
  adapter: z.string(),
});

export const AuditResponseSchema = z.object({
  document: z.object({
    fileName: z.string(),
    kind: z.enum(["csv", "pdf", "image"]),
    adapter: z.string(),
    files: z.array(DocumentAuditMetaSchema),
  }),
  items: z.array(AuditedPayoutItemSchema),
  summary: z.object({
    count: z.number().int().nonnegative(),
    errorCount: z.number().int().nonnegative(),
    warningCount: z.number().int().nonnegative(),
    policyCapUsd: z.number().positive(),
    profile: z.object({
      kind: z.enum(["csv", "pdf", "image"]),
      adapter: z.string(),
    }),
  }),
});

export const AuditErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.string()).optional(),
  }),
});

export type AnomalyCode = z.infer<typeof AnomalyCodeSchema>;
export type Anomaly = z.infer<typeof AnomalySchema>;
export type LineItem = z.infer<typeof LineItemSchema>;
export type ExtractedPayoutItem = z.infer<typeof ExtractedPayoutItemSchema>;
export type AuditedPayoutItem = z.infer<typeof AuditedPayoutItemSchema>;
export type AuditResponse = z.infer<typeof AuditResponseSchema>;
