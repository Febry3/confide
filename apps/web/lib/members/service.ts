import crypto from "node:crypto";
import { getDb } from "../db/client";
import { isUniqueViolation } from "../db/errors";
import { recordAuditEvent } from "../auth/service";
import type { SessionContext } from "../auth/service";
import { isAdminRole, roleLabel } from "../auth/roles";
import {
  findUserByEmail,
  findUserById,
  hasOrganizationMembership,
  insertMembership,
} from "../db/repositories/auth";
import {
  findMemberForOrg,
  insertInviteRow,
  listInvitesForOrg,
  listMembersForOrg,
  updateMemberRoleRow,
} from "../db/repositories/members";
import {
  InviteMemberRequestSchema,
  UpdateMemberRoleRequestSchema,
} from "./schema";
import type {
  InviteMemberResponse,
  Member,
  MemberListResponse,
  OrganizationInvite,
} from "./schema";

export class MemberDomainError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: string[];

  constructor(code: string, message: string, status = 400, details: string[] = []) {
    super(message);
    this.name = "MemberDomainError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export async function listMembersAndInvites(orgId: string): Promise<MemberListResponse> {
  const db = await getDb();
  const [members, invites] = await Promise.all([
    listMembersForOrg(db, orgId),
    listInvitesForOrg(db, orgId),
  ]);
  return { members, invites };
}

export async function updateMemberRole(
  context: SessionContext,
  targetUserId: string,
  rawInput: unknown,
): Promise<Member> {
  if (!isAdminRole(context.role)) {
    throw new MemberDomainError(
      "ROLE_FORBIDDEN",
      "Organization admin role is required to change member roles",
      403,
    );
  }
  const input = UpdateMemberRoleRequestSchema.parse(rawInput);
  const db = await getDb();
  const orgId = context.activeOrg.id;
  const existing = await findMemberForOrg(db, orgId, targetUserId);
  if (!existing) {
    throw new MemberDomainError("MEMBER_NOT_FOUND", `Member ${targetUserId} was not found`, 404);
  }
  if (existing.role === input.role) {
    return existing;
  }
  const updated = await updateMemberRoleRow(db, orgId, targetUserId, input.role);
  if (!updated) {
    throw new MemberDomainError("MEMBER_NOT_FOUND", `Member ${targetUserId} was not found`, 404);
  }
  await recordAuditEvent({
    orgId,
    actorEmail: context.user.email,
    actorName: context.user.name,
    type: "MEMBER_ROLE_CHANGED",
    summary: `Changed ${updated.name} (${updated.email}) role from ${roleLabel(existing.role)} to ${roleLabel(updated.role)}`,
    metadata: {
      userId: updated.userId,
      email: updated.email,
      previousRole: existing.role,
      newRole: updated.role,
    },
  });
  return updated;
}

export async function inviteMember(
  context: SessionContext,
  rawInput: unknown,
): Promise<InviteMemberResponse> {
  if (!isAdminRole(context.role)) {
    throw new MemberDomainError(
      "ROLE_FORBIDDEN",
      "Organization admin role is required to invite members",
      403,
    );
  }
  const input = InviteMemberRequestSchema.parse(rawInput);
  const db = await getDb();
  const orgId = context.activeOrg.id;
  const normalizedEmail = input.email.trim().toLowerCase();
  const existingUser = await findUserByEmail(db, normalizedEmail);
  if (existingUser) {
    if (await hasOrganizationMembership(db, existingUser.id, orgId)) {
      throw new MemberDomainError(
        "ALREADY_MEMBER",
        `${normalizedEmail} is already a member of this organization`,
        409,
      );
    }
    const now = new Date().toISOString();
    await insertMembership(db, orgId, existingUser.id, now, input.role);
    await recordAuditEvent({
      orgId,
      actorEmail: context.user.email,
      actorName: context.user.name,
      type: "MEMBER_INVITED",
      summary: `Invited ${existingUser.name} (${normalizedEmail}) as ${roleLabel(input.role)} and added membership`,
      metadata: {
        userId: existingUser.id,
        email: normalizedEmail,
        role: input.role,
        existingUser: "true",
      },
    });
    return {
      invited: true,
      email: normalizedEmail,
      role: input.role,
      existingUser: true,
    };
  }
  try {
    const invite = await insertInviteRow(db, {
      id: `inv_${crypto.randomBytes(6).toString("hex")}`,
      orgId,
      email: normalizedEmail,
      name: input.name?.trim() ?? "",
      role: input.role,
      invitedByEmail: context.user.email,
      createdAt: new Date().toISOString(),
    });
    await recordAuditEvent({
      orgId,
      actorEmail: context.user.email,
      actorName: context.user.name,
      type: "MEMBER_INVITED",
      summary: `Invited ${normalizedEmail} as ${roleLabel(input.role)}`,
      metadata: {
        inviteId: invite.id,
        email: normalizedEmail,
        role: input.role,
        existingUser: "false",
      },
    });
    return {
      invited: true,
      email: normalizedEmail,
      role: input.role,
      existingUser: false,
    };
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new MemberDomainError(
        "INVITE_EXISTS",
        `An invitation for ${normalizedEmail} already exists in this organization`,
        409,
      );
    }
    throw error;
  }
}

export { findUserById };
