import { z } from "zod";

export const ManualReminderRequestSchema = z
  .object({
    invoiceId: z.string().min(1).optional(),
    recipientEmail: z.string().trim().email().optional(),
    all: z.boolean().optional(),
    contacts: z
      .array(
        z
          .object({
            invoiceId: z.string().min(1),
            email: z.string().trim().email(),
          })
          .strict(),
      )
      .optional(),
  })
  .strict();

export const ReminderDispatchItemSchema = z.object({
  batchId: z.string(),
  invoiceId: z.string(),
  recipientEmail: z.string().email(),
  emailId: z.string(),
  reminderCount: z.number().int().positive(),
});
export type ReminderDispatchItem = z.infer<typeof ReminderDispatchItemSchema>;

export const ManualReminderResponseSchema = z.object({
  count: z.number().int().nonnegative(),
  skipped: z.number().int().nonnegative(),
  reminders: z.array(ReminderDispatchItemSchema),
});
export type ManualReminderResponse = z.infer<typeof ManualReminderResponseSchema>;

export const ReminderTriggerResponseSchema = z.object({
  organizationsChecked: z.number().int().nonnegative(),
  sent: z.number().int().nonnegative(),
  skipped: z.number().int().nonnegative(),
  reminders: z.array(ReminderDispatchItemSchema),
});
export type ReminderTriggerResponse = z.infer<typeof ReminderTriggerResponseSchema>;

export const ReminderErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.string()).optional(),
  }),
});
export type ReminderErrorResponse = z.infer<typeof ReminderErrorResponseSchema>;
