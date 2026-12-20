import { z } from "zod";

export const PayeeTypeSchema = z.enum(["employee", "contractor", "vendor"]);
export type PayeeType = z.infer<typeof PayeeTypeSchema>;

export const PayeeResidentStatusSchema = z.enum(["resident", "non_resident"]);
export type PayeeResidentStatus = z.infer<typeof PayeeResidentStatusSchema>;

export const PayeeMaritalStatusSchema = z.enum(["single", "married"]);
export type PayeeMaritalStatus = z.infer<typeof PayeeMaritalStatusSchema>;

export const PayeeEmploymentTypeSchema = z.enum(["employee", "freelancer"]);
export type PayeeEmploymentType = z.infer<typeof PayeeEmploymentTypeSchema>;

export const PayeeTaxProfileSchema = z
  .object({
    residentStatus: PayeeResidentStatusSchema.default("resident"),
    maritalStatus: PayeeMaritalStatusSchema.default("single"),
    dependents: z.number().int().min(0).max(3).default(0),
    npwpPresent: z.boolean().default(false),
    employmentType: PayeeEmploymentTypeSchema.default("employee"),
  })
  .strict();
export type PayeeTaxProfile = z.infer<typeof PayeeTaxProfileSchema>;

export const PayeeCurrencySchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z]{3}$/, "payout currency must be a 3-letter ISO code")
  .transform((value) => value.toUpperCase());

const DecimalAmountInputSchema = z.union([
  z.number().finite().positive().max(1_000_000_000_000),
  z
    .string()
    .trim()
    .regex(/^\d+(?:\.\d{1,2})?$/, "default gross amount must be a positive decimal with up to 2 decimals"),
]);

export function normalizeDecimalAmount(value: number | string): string {
  const parsed = DecimalAmountInputSchema.parse(value);
  if (typeof parsed === "number") {
    return parsed.toFixed(2);
  }
  const [whole = "0", fraction = ""] = parsed.split(".");
  return `${whole.replace(/^0+(?=\d)/, "") || "0"}.${fraction.padEnd(2, "0")}`;
}

export const PayeeCreateRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    email: z.string().trim().email().max(320),
    type: PayeeTypeSchema.default("contractor"),
    taxId: z.string().trim().max(120).default(""),
    kycVerified: z.boolean().default(false),
    payoutCurrency: PayeeCurrencySchema,
    defaultGrossAmount: DecimalAmountInputSchema,
    taxProfile: PayeeTaxProfileSchema.optional(),
  })
  .strict();
export type PayeeCreateRequest = z.infer<typeof PayeeCreateRequestSchema>;

export const PayeeUpdateRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(160).optional(),
    email: z.string().trim().email().max(320).optional(),
    type: PayeeTypeSchema.optional(),
    taxId: z.string().trim().max(120).optional(),
    kycVerified: z.boolean().optional(),
    payoutCurrency: PayeeCurrencySchema.optional(),
    defaultGrossAmount: DecimalAmountInputSchema.optional(),
    taxProfile: PayeeTaxProfileSchema.nullable().optional(),
    active: z.boolean().optional(),
  })
  .strict();
export type PayeeUpdateRequest = z.infer<typeof PayeeUpdateRequestSchema>;

export const PayeeActiveRequestSchema = z
  .object({
    active: z.boolean(),
  })
  .strict();

export const PayeeSchema = z.object({
  id: z.string().min(1),
  orgId: z.string().min(1),
  name: z.string().min(1),
  email: z.string().email(),
  type: PayeeTypeSchema,
  taxId: z.string(),
  kycVerified: z.boolean(),
  payoutCurrency: PayeeCurrencySchema,
  defaultGrossAmount: z.string().regex(/^\d+\.\d{2}$/),
  taxProfile: PayeeTaxProfileSchema.nullable(),
  active: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Payee = z.infer<typeof PayeeSchema>;

export const PayeeListResponseSchema = z.object({
  payees: z.array(PayeeSchema),
});
export type PayeeListResponse = z.infer<typeof PayeeListResponseSchema>;

export const PayeeImportRequestSchema = z
  .object({
    csv: z.string().min(1).max(1_000_000),
  })
  .strict();

export const PayeeImportRowErrorSchema = z.object({
  row: z.number().int().positive(),
  field: z.string(),
  message: z.string(),
});
export type PayeeImportRowError = z.infer<typeof PayeeImportRowErrorSchema>;

export const PayeeImportResponseSchema = z.object({
  imported: z.number().int().nonnegative(),
  payees: z.array(PayeeSchema),
});
export type PayeeImportResponse = z.infer<typeof PayeeImportResponseSchema>;

export const StartPayrollRunRequestSchema = z
  .object({
    payeeIds: z.array(z.string().min(1)).min(1).max(200),
  })
  .strict();

export const StartPayrollRunResponseSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      recipientLabel: z.string(),
      recipientEmail: z.string().email().optional(),
      localCurrency: z.string(),
      localAmount: z.number().finite().positive(),
      kycVerified: z.boolean(),
      taxId: z.string().optional(),
      milestone: z.string(),
      dueDate: z.string().optional(),
      anomalies: z.array(
        z.object({
          severity: z.enum(["warning", "error"]),
          code: z.enum(["DUPLICATE_INVOICE", "MATH_MISMATCH", "MISSING_KYC", "CAP_EXCEEDED"]),
          message: z.string(),
        }),
      ),
    }),
  ),
  summary: z.object({
    count: z.number().int().nonnegative(),
    errorCount: z.number().int().nonnegative(),
    warningCount: z.number().int().nonnegative(),
    policyCapUsd: z.number().positive(),
  }),
});
export type StartPayrollRunResponse = z.infer<typeof StartPayrollRunResponseSchema>;

export const PayeeErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.string()).optional(),
    rowErrors: z.array(PayeeImportRowErrorSchema).optional(),
  }),
});
export type PayeeErrorResponse = z.infer<typeof PayeeErrorResponseSchema>;
