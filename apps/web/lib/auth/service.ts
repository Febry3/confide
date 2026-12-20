import crypto from "node:crypto";
import {
  DEMO_AUDITOR_USER_ID,
  DEMO_CHECKER_USER_ID,
  DEMO_MAKER_USER_ID,
  DEMO_ORG_ID,
  DEMO_USER_EMAIL,
  DEMO_USER_ID,
} from "./constants";
import { parseStoredRole } from "./roles";
import type { DemoRole, UserRole } from "./roles";
import { hashPassword, verifyPassword } from "./password";
import {
  AuditEventSchema,
  OrganizationSchema,
  SessionResponseSchema,
} from "./schema";
import type {
  AuditEvent,
  AuthUser,
  CreateOrganizationRequest,
  LoginRequest,
  Organization,
  PublicUser,
  RegisterRequest,
  SessionPayload,
  SessionResponse,
  UpdateActiveOrganizationRequest,
} from "./schema";
import { getConfig } from "../config";
import { getDb } from "../db/client";
import { isUniqueViolation } from "../db/errors";
import {
  findDefaultOrPrimaryOrganization,
  findMembershipRole,
  findOrganizationById,
  findUserByEmail,
  findUserById,
  hasOrganizationMembership,
  insertAuditEvent,
  insertMembership,
  insertOrganization,
  insertUser,
  listAuditEventRows,
  listOrganizationsForUser,
  updateOrganizationRow,
} from "../db/repositories/auth";
import { seedDefaultTemplatesForOrg } from "../db/seed-templates";
import { organizationSlug } from "../db/slug";

export class AuthDomainError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: string[];

  constructor(code: string, message: string, status = 400, details: string[] = []) {
    super(message);
    this.name = "AuthDomainError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export type SessionContext = {
  readonly user: AuthUser;
  readonly activeOrg: Organization;
  readonly role: UserRole;
  readonly organizations: Organization[];
};

export type RequestOrgContext = {
  readonly authenticated: boolean;
  readonly user: AuthUser | null;
  readonly role: UserRole | null;
  readonly org: Organization;
};

export function toPublicUser(user: AuthUser): PublicUser {
  return { id: user.id, email: user.email, name: user.name };
}

export async function buildSessionResponse(
  user: AuthUser,
  preferredOrgId?: string,
): Promise<SessionResponse> {
  const db = await getDb();
  const organizations = await listOrganizationsForUser(db, user.id);
  const activeOrg =
    organizations.find((org) => org.id === preferredOrgId) ?? organizations[0] ?? null;
  const storedRole = activeOrg
    ? await findMembershipRole(db, user.id, activeOrg.id)
    : null;
  return SessionResponseSchema.parse({
    authenticated: true,
    user: toPublicUser(user),
    activeOrg,
    ...(activeOrg ? { activeOrgRole: parseStoredRole(storedRole ?? "finance_admin") } : {}),
    organizations,
  });
}

export async function resolveSessionContext(
  payload: SessionPayload,
): Promise<SessionContext | null> {
  const db = await getDb();
  const user = await findUserById(db, payload.userId);
  if (!user) return null;
  if (!user.organizationIds.includes(payload.orgId)) return null;
  const activeOrg = await findOrganizationById(db, payload.orgId);
  if (!activeOrg) return null;
  const storedRole = await findMembershipRole(db, user.id, activeOrg.id);
  if (!storedRole) return null;
  const organizations = await listOrganizationsForUser(db, user.id);
  return {
    user,
    activeOrg,
    role: parseStoredRole(storedRole),
    organizations,
  };
}

export async function requireSessionContextFromPayload(
  payload: SessionPayload | null,
): Promise<SessionContext | null> {
  if (!payload) return null;
  return resolveSessionContext(payload);
}

export async function getDemoOrganization(): Promise<Organization> {
  const db = await getDb();
  const org = await findDefaultOrPrimaryOrganization(db);
  if (!org) {
    throw new AuthDomainError("ORG_NOT_FOUND", "No demo organization is configured", 500);
  }
  return org;
}

export async function resolveRequestOrgContext(
  payload: SessionPayload | null,
): Promise<RequestOrgContext> {
  if (payload) {
    const context = await resolveSessionContext(payload);
    if (context) {
      return {
        authenticated: true,
        user: context.user,
        role: context.role,
        org: context.activeOrg,
      };
    }
  }
  return {
    authenticated: false,
    user: null,
    role: null,
    org: await getDemoOrganization(),
  };
}

export async function recordAuditEvent(input: {
  orgId: string;
  actorEmail: string;
  actorName?: string;
  type: string;
  summary: string;
  metadata?: Record<string, string>;
}): Promise<AuditEvent> {
  const db = await getDb();
  return insertAuditEvent(db, input);
}

export async function listAuditEvents(orgId: string, limit = 100): Promise<AuditEvent[]> {
  const db = await getDb();
  return listAuditEventRows(db, orgId, limit);
}

export async function demoLoginForRole(
  role: DemoRole = "maker",
): Promise<{ user: AuthUser; org: Organization }> {
  const targetUserId =
    role === "checker"
      ? DEMO_CHECKER_USER_ID
      : role === "auditor"
        ? DEMO_AUDITOR_USER_ID
        : DEMO_MAKER_USER_ID;
  const db = await getDb();
  const user = await findUserById(db, targetUserId);
  if (!user) {
    throw new AuthDomainError(
      "DEMO_USER_MISSING",
      `Demo ${role} user is not available`,
      500,
    );
  }
  let org = await findOrganizationById(db, DEMO_ORG_ID);
  if (!org) org = await getDemoOrganization();
  if (!(await hasOrganizationMembership(db, user.id, org.id))) {
    const membershipRole =
      role === "checker"
        ? "mpc_approver"
        : role === "auditor"
          ? "compliance_auditor"
          : "finance_admin";
    await insertMembership(db, org.id, user.id, new Date().toISOString(), membershipRole);
  }
  return { user, org };
}

export async function demoLogin(): Promise<{ user: AuthUser; org: Organization }> {
  const db = await getDb();
  const user =
    (await findUserById(db, DEMO_USER_ID)) ??
    (await findUserByEmail(db, DEMO_USER_EMAIL));
  if (!user) {
    throw new AuthDomainError("DEMO_USER_MISSING", "Demo workspace user is not available", 500);
  }
  let org =
    (await findOrganizationById(db, DEMO_ORG_ID)) ??
    (await listOrganizationsForUser(db, user.id))[0] ??
    (await getDemoOrganization());
  if (!(await hasOrganizationMembership(db, user.id, org.id))) {
    await insertMembership(
      db,
      org.id,
      user.id,
      new Date().toISOString(),
      "finance_admin_approver",
    );
    const refreshed = await findUserById(db, user.id);
    if (refreshed) {
      const refreshedOrgs = await listOrganizationsForUser(db, refreshed.id);
      org = refreshedOrgs.find((candidate) => candidate.id === org.id) ?? refreshedOrgs[0] ?? org;
      return { user: refreshed, org };
    }
  }
  return { user, org };
}

export async function authenticateCredentials(
  input: LoginRequest,
): Promise<{ user: AuthUser; org: Organization } | null> {
  const db = await getDb();
  const user = await findUserByEmail(db, input.email);
  if (!user) return null;
  if (!verifyPassword(input.password, user)) return null;
  const org =
    (await listOrganizationsForUser(db, user.id))[0] ?? (await getDemoOrganization());
  return { user, org };
}

export async function registerUserAndOrganization(input: RegisterRequest): Promise<{
  user: AuthUser;
  org: Organization;
}> {
  const db = await getDb();
  const normalizedEmail = input.email.trim().toLowerCase();
  const now = new Date().toISOString();
  const orgId = `org_${crypto.randomBytes(6).toString("hex")}`;
  const userId = `usr_${crypto.randomBytes(6).toString("hex")}`;
  const { passwordHash, passwordSalt } = hashPassword(input.password);
  try {
    return await db.transaction(async (tx) => {
      const org = await insertOrganization(tx, {
        id: orgId,
        name: input.organizationName.trim(),
        legalName: input.legalName?.trim() ?? input.organizationName.trim(),
        slug: organizationSlug(input.organizationName, orgId),
        taxId: "",
        address: "",
        defaultPolicyCapUsd: input.defaultPolicyCapUsd ?? 10000,
        taxEstimatorEnabled: getConfig().tax.estimatorEnabledDefault,
        reminderDelayDays: getConfig().reminders.defaultDelayDays,
        reminderMaxCount: getConfig().reminders.defaultMaxReminders,
        createdAt: now,
      });
      const user = await insertUser(tx, {
        id: userId,
        email: normalizedEmail,
        name: input.name.trim(),
        passwordHash,
        passwordSalt,
        createdAt: now,
      });
      await insertMembership(tx, org.id, user.id, now);
      await seedDefaultTemplatesForOrg(tx, org.id, org.legalName);
      await insertAuditEvent(tx, {
        orgId: org.id,
        actorEmail: user.email,
        actorName: user.name,
        type: "ORG_REGISTERED",
        summary: `Registered organization ${org.name}`,
        metadata: { orgId: org.id },
      });
      return { user: { ...user, organizationIds: [org.id] }, org };
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AuthDomainError(
        "EMAIL_EXISTS",
        "An account with this email already exists",
        409,
      );
    }
    throw error;
  }
}

export async function createOrganizationForUser(
  userId: string,
  input: CreateOrganizationRequest,
): Promise<{ user: AuthUser; org: Organization }> {
  const db = await getDb();
  const now = new Date().toISOString();
  const orgId = `org_${crypto.randomBytes(6).toString("hex")}`;
  try {
    const result = await db.transaction(async (tx) => {
      const user = await findUserById(tx, userId);
      if (!user) {
        throw new AuthDomainError("UNAUTHENTICATED", "Sign in to create an organization", 401);
      }
      const org = await insertOrganization(tx, {
        id: orgId,
        name: input.name.trim(),
        legalName: input.legalName?.trim() ?? input.name.trim(),
        slug: organizationSlug(input.name, orgId),
        taxId: input.taxId?.trim() ?? "",
        address: input.address?.trim() ?? "",
        defaultPolicyCapUsd: input.defaultPolicyCapUsd ?? 10000,
        taxEstimatorEnabled: getConfig().tax.estimatorEnabledDefault,
        reminderDelayDays: getConfig().reminders.defaultDelayDays,
        reminderMaxCount: getConfig().reminders.defaultMaxReminders,
        createdAt: now,
      });
      await insertMembership(tx, org.id, user.id, now);
      await seedDefaultTemplatesForOrg(tx, org.id, org.legalName);
      await insertAuditEvent(tx, {
        orgId: org.id,
        actorEmail: user.email,
        actorName: user.name,
        type: "ORG_CREATED",
        summary: `Created organization ${org.name}`,
        metadata: { orgId: org.id },
      });
      return {
        user: { ...user, organizationIds: [...user.organizationIds, org.id] },
        org,
      };
    });
    return result;
  } catch (error) {
    if (error instanceof AuthDomainError) throw error;
    if (isUniqueViolation(error)) {
      throw new AuthDomainError("ORG_EXISTS", "An organization with this slug already exists", 409);
    }
    throw error;
  }
}

export async function switchOrganizationForUser(
  userId: string,
  orgId: string,
): Promise<{ user: AuthUser; org: Organization }> {
  const db = await getDb();
  const user = await findUserById(db, userId);
  if (!user) {
    throw new AuthDomainError("UNAUTHENTICATED", "Sign in to switch organizations", 401);
  }
  if (!user.organizationIds.includes(orgId)) {
    throw new AuthDomainError("ORG_FORBIDDEN", "You do not have access to this organization", 403);
  }
  const org = await findOrganizationById(db, orgId);
  if (!org) {
    throw new AuthDomainError("ORG_NOT_FOUND", "Organization was not found", 404);
  }
  return { user, org };
}

export async function updateOrganizationById(
  orgId: string,
  patch: UpdateActiveOrganizationRequest,
  actorEmail: string,
): Promise<Organization> {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const existing = await findOrganizationById(tx, orgId);
    if (!existing) {
      throw new AuthDomainError("ORG_NOT_FOUND", "Organization was not found", 404);
    }
    const merged = OrganizationSchema.parse({
      ...existing,
      name: patch.name ?? existing.name,
      legalName: patch.legalName ?? existing.legalName,
      taxId: patch.taxId ?? existing.taxId,
      address: patch.address ?? existing.address,
      defaultPolicyCapUsd: patch.defaultPolicyCapUsd ?? existing.defaultPolicyCapUsd,
      taxEstimatorEnabled: patch.taxEstimatorEnabled ?? existing.taxEstimatorEnabled,
      reminderDelayDays: patch.reminderDelayDays ?? existing.reminderDelayDays,
      reminderMaxCount: patch.reminderMaxCount ?? existing.reminderMaxCount,
    });
    const updated = await updateOrganizationRow(tx, orgId, {
      name: merged.name,
      legalName: merged.legalName,
      taxId: merged.taxId,
      address: merged.address,
      defaultPolicyCapUsd: merged.defaultPolicyCapUsd,
      taxEstimatorEnabled: merged.taxEstimatorEnabled,
      reminderDelayDays: merged.reminderDelayDays,
      reminderMaxCount: merged.reminderMaxCount,
    });
    if (!updated) {
      throw new AuthDomainError("ORG_NOT_FOUND", "Organization was not found", 404);
    }
    const changed = Object.entries(patch)
      .filter(([, value]) => value !== undefined)
      .map(([key]) => key);
    await insertAuditEvent(tx, {
      orgId,
      actorEmail,
      type: "ORG_POLICY_UPDATED",
      summary:
        patch.taxEstimatorEnabled !== undefined
          ? `${patch.taxEstimatorEnabled ? "Enabled" : "Disabled"} Indonesian PPh 21 estimator for ${updated.name}`
          : patch.defaultPolicyCapUsd !== undefined
            ? `Updated ${updated.name} policy cap to $${updated.defaultPolicyCapUsd}`
            : `Updated organization settings for ${updated.name}`,
      metadata: {
        changed: changed.join(","),
        defaultPolicyCapUsd: updated.defaultPolicyCapUsd.toString(),
        taxEstimatorEnabled: updated.taxEstimatorEnabled.toString(),
      },
    });
    return updated;
  });
}

export async function getOrganizationById(orgId: string): Promise<Organization | null> {
  const db = await getDb();
  return findOrganizationById(db, orgId);
}

export async function listOrganizationsForRequestOrg(
  orgId: string,
): Promise<Organization[]> {
  const org = await getOrganizationById(orgId);
  return org ? [org] : [];
}

export async function getUserById(userId: string): Promise<AuthUser | null> {
  const db = await getDb();
  return findUserById(db, userId);
}

export { AuditEventSchema };
