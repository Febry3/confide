import { z } from "zod";
import { UserRoleSchema } from "./roles";

export const OrganizationSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  legalName: z.string().default(""),
  taxId: z.string().default(""),
  address: z.string().default(""),
  defaultPolicyCapUsd: z.number().positive().default(10000),
  taxEstimatorEnabled: z.boolean().default(false),
  reminderDelayDays: z.number().int().min(0).max(90).default(7),
  reminderMaxCount: z.number().int().min(1).max(10).default(3),
  createdAt: z.string(),
});
export type Organization = z.infer<typeof OrganizationSchema>;

export const AuthUserSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  name: z.string().min(1),
  passwordHash: z.string().min(1),
  passwordSalt: z.string().min(1),
  organizationIds: z.array(z.string()).default([]),
  createdAt: z.string(),
});
export type AuthUser = z.infer<typeof AuthUserSchema>;

export const AuditEventSchema = z.object({
  id: z.string().min(1),
  orgId: z.string().min(1),
  actorEmail: z.string(),
  type: z.string().min(1),
  summary: z.string().min(1),
  metadata: z.record(z.string(), z.string()).default({}),
  createdAt: z.string(),
});
export type AuditEvent = z.infer<typeof AuditEventSchema>;

export const AuthStoreStateSchema = z.object({
  users: z.array(AuthUserSchema).default([]),
  organizations: z.array(OrganizationSchema).default([]),
  auditEvents: z.array(AuditEventSchema).default([]),
});
export type AuthStoreState = z.infer<typeof AuthStoreStateSchema>;

export const LoginRequestSchema = z
  .object({
    email: z.string().trim().email(),
    password: z.string().min(1).max(200),
  })
  .strict();
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const RegisterRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().email(),
    password: z.string().min(8).max(200),
    organizationName: z.string().trim().min(1).max(160),
    legalName: z.string().trim().max(200).optional(),
    defaultPolicyCapUsd: z.number().positive().max(1_000_000_000).optional(),
  })
  .strict();
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const CreateOrganizationRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    legalName: z.string().trim().max(200).optional(),
    taxId: z.string().trim().max(120).optional(),
    address: z.string().trim().max(300).optional(),
    defaultPolicyCapUsd: z.number().positive().max(1_000_000_000).optional(),
  })
  .strict();
export type CreateOrganizationRequest = z.infer<typeof CreateOrganizationRequestSchema>;

export const SwitchOrganizationRequestSchema = z
  .object({
    orgId: z.string().min(1),
  })
  .strict();
export type SwitchOrganizationRequest = z.infer<typeof SwitchOrganizationRequestSchema>;

export const UpdateActiveOrganizationRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(160).optional(),
    legalName: z.string().trim().max(200).optional(),
    taxId: z.string().trim().max(120).optional(),
    address: z.string().trim().max(300).optional(),
    defaultPolicyCapUsd: z.number().positive().max(1_000_000_000).optional(),
    taxEstimatorEnabled: z.boolean().optional(),
    reminderDelayDays: z.number().int().min(0).max(90).optional(),
    reminderMaxCount: z.number().int().min(1).max(10).optional(),
  })
  .strict();
export type UpdateActiveOrganizationRequest = z.infer<
  typeof UpdateActiveOrganizationRequestSchema
>;

export const PublicUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
});
export type PublicUser = z.infer<typeof PublicUserSchema>;

export const SessionResponseSchema = z.object({
  authenticated: z.boolean(),
  user: PublicUserSchema.nullable().optional(),
  activeOrg: OrganizationSchema.nullable().optional(),
  activeOrgRole: UserRoleSchema.optional(),
  organizations: z.array(OrganizationSchema),
});
export type SessionResponse = z.infer<typeof SessionResponseSchema>;

export const ActiveOrgResponseSchema = z.object({
  authenticated: z.boolean(),
  org: OrganizationSchema,
});
export type ActiveOrgResponse = z.infer<typeof ActiveOrgResponseSchema>;

export const AuditEventListResponseSchema = z.object({
  events: z.array(AuditEventSchema),
});

export const AuthErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.string()).optional(),
  }),
});
export type AuthErrorResponse = z.infer<typeof AuthErrorResponseSchema>;

export const SessionPayloadSchema = z.object({
  userId: z.string().min(1),
  orgId: z.string().min(1),
  iat: z.number().int().nonnegative(),
  exp: z.number().int().positive(),
});
export type SessionPayload = z.infer<typeof SessionPayloadSchema>;
