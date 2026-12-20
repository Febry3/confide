import { z } from "zod";
import { MutableUserRoleSchema, UserRoleSchema } from "../auth/roles";

export const MemberSchema = z.object({
  userId: z.string(),
  email: z.string().email(),
  name: z.string(),
  role: UserRoleSchema,
  joinedAt: z.string(),
});
export type Member = z.infer<typeof MemberSchema>;

export const OrganizationInviteSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string(),
  role: MutableUserRoleSchema,
  status: z.string(),
  invitedByEmail: z.string(),
  createdAt: z.string(),
});
export type OrganizationInvite = z.infer<typeof OrganizationInviteSchema>;

export const MemberListResponseSchema = z.object({
  members: z.array(MemberSchema),
  invites: z.array(OrganizationInviteSchema),
});
export type MemberListResponse = z.infer<typeof MemberListResponseSchema>;

export const UpdateMemberRoleRequestSchema = z
  .object({
    role: MutableUserRoleSchema,
  })
  .strict();
export type UpdateMemberRoleRequest = z.infer<typeof UpdateMemberRoleRequestSchema>;

export const InviteMemberRequestSchema = z
  .object({
    email: z.string().trim().email().max(320),
    name: z.string().trim().max(160).optional(),
    role: MutableUserRoleSchema.default("finance_admin"),
  })
  .strict();
export type InviteMemberRequest = z.infer<typeof InviteMemberRequestSchema>;

export const InviteMemberResponseSchema = z.object({
  invited: z.literal(true),
  email: z.string().email(),
  role: MutableUserRoleSchema,
  existingUser: z.boolean(),
});
export type InviteMemberResponse = z.infer<typeof InviteMemberResponseSchema>;

export const MemberErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.string()).optional(),
  }),
});
export type MemberErrorResponse = z.infer<typeof MemberErrorResponseSchema>;
