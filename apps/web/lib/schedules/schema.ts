import { z } from "zod";
import { StroopsIntegerSchema } from "../fx/schema";

export const ScheduleCadenceSchema = z.enum(["weekly", "biweekly", "monthly"]);
export type ScheduleCadence = z.infer<typeof ScheduleCadenceSchema>;

export const ScheduleStatusSchema = z.enum(["active", "paused"]);
export type ScheduleStatus = z.infer<typeof ScheduleStatusSchema>;

export const ScheduleRunTriggerSchema = z.enum(["scheduled", "run-now", "simulate"]);
export type ScheduleRunTrigger = z.infer<typeof ScheduleRunTriggerSchema>;

export const ScheduleRunStatusSchema = z.enum(["succeeded", "failed"]);
export type ScheduleRunStatus = z.infer<typeof ScheduleRunStatusSchema>;

const DecimalAmountSchema = z.union([
  z.number().finite().positive().max(1_000_000_000_000),
  z
    .string()
    .trim()
    .regex(/^\d+(?:\.\d{1,2})?$/, "amount must be a positive decimal with up to 2 decimals"),
]);

export function normalizeScheduleAmount(value: number | string): string {
  const parsed = DecimalAmountSchema.parse(value);
  if (typeof parsed === "number") return parsed.toFixed(2);
  const [whole = "0", fraction = ""] = parsed.split(".");
  return `${whole.replace(/^0+(?=\d)/, "") || "0"}.${fraction.padEnd(2, "0")}`;
}

export function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

const TimeZoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .refine(isValidTimeZone, "timeZone must be a valid IANA time zone");

const SchedulePayeeInputSchema = z
  .object({
    payeeId: z.string().trim().min(1),
    amount: DecimalAmountSchema,
  })
  .strict();

export const SchedulePayeeSchema = z.object({
  payeeId: z.string().min(1),
  amount: z.string().regex(/^\d+\.\d{2}$/),
});
export type SchedulePayee = z.infer<typeof SchedulePayeeSchema>;

const scheduleAnchorRefinement = (
  value: { cadence: ScheduleCadence; anchorDay: number },
  context: z.RefinementCtx,
) => {
  if (value.cadence === "monthly") {
    if (value.anchorDay < 1 || value.anchorDay > 31) {
      context.addIssue({
        code: "custom",
        path: ["anchorDay"],
        message: "Monthly schedules require anchorDay between 1 and 31",
      });
    }
  } else if (value.anchorDay < 0 || value.anchorDay > 6) {
    context.addIssue({
      code: "custom",
      path: ["anchorDay"],
      message: "Weekly and biweekly schedules require anchorDay 0 (Sunday) to 6 (Saturday)",
    });
  }
};

export const ScheduleCreateRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    cadence: ScheduleCadenceSchema,
    anchorDay: z.number().int().min(0).max(31),
    timeZone: TimeZoneSchema.default("UTC"),
    payees: z.array(SchedulePayeeInputSchema).min(1).max(200),
    nextRunAt: z.string().datetime().optional(),
  })
  .strict()
  .superRefine(scheduleAnchorRefinement);
export type ScheduleCreateRequest = z.infer<typeof ScheduleCreateRequestSchema>;

export const ScheduleUpdateRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(160).optional(),
    cadence: ScheduleCadenceSchema.optional(),
    anchorDay: z.number().int().min(0).max(31).optional(),
    timeZone: TimeZoneSchema.optional(),
    payees: z.array(SchedulePayeeInputSchema).min(1).max(200).optional(),
    nextRunAt: z.string().datetime().optional(),
  })
  .strict();
export type ScheduleUpdateRequest = z.infer<typeof ScheduleUpdateRequestSchema>;

export const ScheduleRunActionRequestSchema = z
  .object({
    action: z.enum(["run-now", "simulate"]),
  })
  .strict();

export const ScheduleRunSchema = z.object({
  id: z.string(),
  scheduleId: z.string(),
  orgId: z.string(),
  periodKey: z.string(),
  idempotencyKey: z.string(),
  status: ScheduleRunStatusSchema,
  draftId: z.string().nullable(),
  failureReason: z.string().nullable(),
  trigger: ScheduleRunTriggerSchema,
  totalUsdcStroops: StroopsIntegerSchema.optional(),
  createdAt: z.string(),
});
export type ScheduleRun = z.infer<typeof ScheduleRunSchema>;

export const PayrollScheduleSchema = z.object({
  id: z.string(),
  orgId: z.string(),
  name: z.string(),
  cadence: ScheduleCadenceSchema,
  anchorDay: z.number().int(),
  timeZone: z.string(),
  payees: z.array(SchedulePayeeSchema),
  status: ScheduleStatusSchema,
  nextRunAt: z.string(),
  createdBy: z.object({
    userId: z.string(),
    email: z.string(),
    name: z.string(),
  }),
  createdAt: z.string(),
  updatedAt: z.string(),
  lastRun: ScheduleRunSchema.nullable(),
});
export type PayrollSchedule = z.infer<typeof PayrollScheduleSchema>;

export const ScheduleListResponseSchema = z.object({
  schedules: z.array(PayrollScheduleSchema),
});
export type ScheduleListResponse = z.infer<typeof ScheduleListResponseSchema>;

export const ScheduleRunResultResponseSchema = z.object({
  run: ScheduleRunSchema,
  draftId: z.string().nullable(),
  created: z.boolean(),
});
export type ScheduleRunResultResponse = z.infer<typeof ScheduleRunResultResponseSchema>;

export const ScheduleTriggerResponseSchema = z.object({
  processed: z.number().int().nonnegative(),
  skipped: z.number().int().nonnegative(),
  runs: z.array(
    z.object({
      scheduleId: z.string(),
      run: ScheduleRunSchema,
      created: z.boolean(),
    }),
  ),
});
export type ScheduleTriggerResponse = z.infer<typeof ScheduleTriggerResponseSchema>;

export const ScheduleErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.string()).optional(),
  }),
});
export type ScheduleErrorResponse = z.infer<typeof ScheduleErrorResponseSchema>;

export const NotificationSchema = z.object({
  id: z.string(),
  orgId: z.string(),
  type: z.string(),
  title: z.string(),
  message: z.string(),
  link: z.string(),
  metadata: z.record(z.string(), z.string()),
  readAt: z.string().nullable(),
  createdAt: z.string(),
});
export type Notification = z.infer<typeof NotificationSchema>;
