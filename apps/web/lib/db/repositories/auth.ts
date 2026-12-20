import crypto from "node:crypto";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { AuditEventSchema, AuthUserSchema, OrganizationSchema } from "../../auth/schema";
import type { AuditEvent, AuthUser, Organization } from "../../auth/schema";
import type { AppDbClient } from "../client";
import { auditEvents, organizationMembers, organizations, users } from "../schema";

type OrganizationRow = typeof organizations.$inferSelect;
type UserRow = typeof users.$inferSelect;
type AuditEventRow = typeof auditEvents.$inferSelect;

export function mapOrganizationRow(row: OrganizationRow): Organization {
  return OrganizationSchema.parse({
    id: row.id,
    name: row.name,
    legalName: row.legalName,
    taxId: row.taxId,
    address: row.address,
    defaultPolicyCapUsd: row.policyCapUsd,
    taxEstimatorEnabled: row.taxEstimatorEnabled,
    reminderDelayDays: row.reminderDelayDays,
    reminderMaxCount: row.reminderMaxCount,
    createdAt: row.createdAt.toISOString(),
  });
}

export function mapAuditEventRow(row: AuditEventRow): AuditEvent {
  return AuditEventSchema.parse({
    id: row.id,
    orgId: row.organizationId,
    actorEmail: row.actorEmail,
    type: row.action,
    summary: row.summary,
    metadata: row.metadata ?? {},
    createdAt: row.createdAt.toISOString(),
  });
}

async function membershipOrganizationIds(
  db: AppDbClient,
  userId: string,
): Promise<string[]> {
  const rows = await db
    .select({ organizationId: organizationMembers.organizationId })
    .from(organizationMembers)
    .where(eq(organizationMembers.userId, userId))
    .orderBy(asc(organizationMembers.createdAt));
  return rows.map((row) => row.organizationId);
}

function mapUserRow(row: UserRow, organizationIds: string[]): AuthUser {
  return AuthUserSchema.parse({
    id: row.id,
    email: row.email,
    name: row.name,
    passwordHash: row.passwordHash,
    passwordSalt: row.passwordSalt,
    organizationIds,
    createdAt: row.createdAt.toISOString(),
  });
}

export async function findUserById(
  db: AppDbClient,
  userId: string,
): Promise<AuthUser | null> {
  const [row] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!row) return null;
  return mapUserRow(row, await membershipOrganizationIds(db, row.id));
}

export async function findUserByEmail(
  db: AppDbClient,
  email: string,
): Promise<AuthUser | null> {
  const normalized = email.trim().toLowerCase();
  const [row] = await db.select().from(users).where(eq(users.email, normalized)).limit(1);
  if (!row) return null;
  return mapUserRow(row, await membershipOrganizationIds(db, row.id));
}

export async function findOrganizationById(
  db: AppDbClient,
  orgId: string,
): Promise<Organization | null> {
  const [row] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1);
  return row ? mapOrganizationRow(row) : null;
}

export async function findOrganizationBySlug(
  db: AppDbClient,
  slug: string,
): Promise<Organization | null> {
  const [row] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.slug, slug))
    .limit(1);
  return row ? mapOrganizationRow(row) : null;
}

export async function listOrganizationsForUser(
  db: AppDbClient,
  userId: string,
): Promise<Organization[]> {
  const rows = await db
    .select({ organization: organizations })
    .from(organizationMembers)
    .innerJoin(
      organizations,
      eq(organizationMembers.organizationId, organizations.id),
    )
    .where(eq(organizationMembers.userId, userId))
    .orderBy(asc(organizations.createdAt), asc(organizations.id));
  return rows.map((row) => mapOrganizationRow(row.organization));
}

export async function findMembershipRole(
  db: AppDbClient,
  userId: string,
  orgId: string,
): Promise<string | null> {
  const [row] = await db
    .select({ role: organizationMembers.role })
    .from(organizationMembers)
    .where(
      and(
        eq(organizationMembers.userId, userId),
        eq(organizationMembers.organizationId, orgId),
      ),
    )
    .limit(1);
  return row?.role ?? null;
}

export async function hasOrganizationMembership(
  db: AppDbClient,
  userId: string,
  orgId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ organizationId: organizationMembers.organizationId })
    .from(organizationMembers)
    .where(
      and(
        eq(organizationMembers.userId, userId),
        eq(organizationMembers.organizationId, orgId),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function findDefaultOrPrimaryOrganization(
  db: AppDbClient,
): Promise<Organization | null> {
  const rows = await db
    .select()
    .from(organizations)
    .orderBy(asc(organizations.createdAt), asc(organizations.id))
    .limit(20);
  const primary = rows.find((row) => row.id === "org_acme_global") ?? rows[0];
  return primary ? mapOrganizationRow(primary) : null;
}

export async function insertOrganization(
  db: AppDbClient,
  input: {
    id: string;
    name: string;
    legalName: string;
    slug: string;
    taxId: string;
    address: string;
    defaultPolicyCapUsd: number;
    taxEstimatorEnabled?: boolean;
    reminderDelayDays?: number;
    reminderMaxCount?: number;
    createdAt: string;
  },
): Promise<Organization> {
  const [row] = await db
    .insert(organizations)
    .values({
      id: input.id,
      name: input.name,
      legalName: input.legalName,
      slug: input.slug,
      regions: [],
      policyCapUsd: Math.round(input.defaultPolicyCapUsd),
      strictKyc: false,
      taxEstimatorEnabled: input.taxEstimatorEnabled ?? false,
      reminderDelayDays: input.reminderDelayDays ?? 7,
      reminderMaxCount: input.reminderMaxCount ?? 3,
      taxId: input.taxId,
      address: input.address,
      createdAt: new Date(input.createdAt),
    })
    .returning();
  if (!row) throw new Error(`Failed to insert organization ${input.id}`);
  return mapOrganizationRow(row);
}

export async function updateOrganizationRow(
  db: AppDbClient,
  orgId: string,
  patch: {
    name?: string;
    legalName?: string;
    taxId?: string;
    address?: string;
    defaultPolicyCapUsd?: number;
    taxEstimatorEnabled?: boolean;
    reminderDelayDays?: number;
    reminderMaxCount?: number;
  },
): Promise<Organization | null> {
  const values: Partial<typeof organizations.$inferInsert> = {};
  if (patch.name !== undefined) values.name = patch.name;
  if (patch.legalName !== undefined) values.legalName = patch.legalName;
  if (patch.taxId !== undefined) values.taxId = patch.taxId;
  if (patch.address !== undefined) values.address = patch.address;
  if (patch.defaultPolicyCapUsd !== undefined) {
    values.policyCapUsd = Math.round(patch.defaultPolicyCapUsd);
  }
  if (patch.taxEstimatorEnabled !== undefined) {
    values.taxEstimatorEnabled = patch.taxEstimatorEnabled;
  }
  if (patch.reminderDelayDays !== undefined) {
    values.reminderDelayDays = patch.reminderDelayDays;
  }
  if (patch.reminderMaxCount !== undefined) {
    values.reminderMaxCount = patch.reminderMaxCount;
  }
  if (Object.keys(values).length > 0) {
    await db.update(organizations).set(values).where(eq(organizations.id, orgId));
  }
  return findOrganizationById(db, orgId);
}

export async function insertUser(
  db: AppDbClient,
  input: {
    id: string;
    email: string;
    name: string;
    passwordHash: string;
    passwordSalt: string;
    createdAt: string;
  },
): Promise<AuthUser> {
  const [row] = await db
    .insert(users)
    .values({
      id: input.id,
      email: input.email.trim().toLowerCase(),
      name: input.name,
      role: "finance_admin",
      passwordHash: input.passwordHash,
      passwordSalt: input.passwordSalt,
      createdAt: new Date(input.createdAt),
    })
    .returning();
  if (!row) throw new Error(`Failed to insert user ${input.id}`);
  return mapUserRow(row, []);
}

export async function insertMembership(
  db: AppDbClient,
  organizationId: string,
  userId: string,
  createdAt: string,
  role = "finance_admin",
): Promise<void> {
  await db
    .insert(organizationMembers)
    .values({
      organizationId,
      userId,
      role,
      createdAt: new Date(createdAt),
    })
    .onConflictDoNothing();
}

export async function insertAuditEvent(
  db: AppDbClient,
  input: {
    id?: string;
    orgId: string;
    actorEmail: string;
    actorName?: string;
    type: string;
    summary: string;
    metadata?: Record<string, string>;
    createdAt?: string;
  },
): Promise<AuditEvent> {
  const [row] = await db
    .insert(auditEvents)
    .values({
      id: input.id ?? `evt_${crypto.randomBytes(8).toString("hex")}`,
      organizationId: input.orgId,
      action: input.type,
      actorEmail: input.actorEmail,
      actorName: input.actorName ?? "",
      entityType: "",
      entityId: "",
      summary: input.summary,
      metadata: input.metadata ?? {},
      createdAt: new Date(input.createdAt ?? new Date().toISOString()),
    })
    .returning();
  if (!row) throw new Error("Failed to insert audit event");
  return mapAuditEventRow(row);
}

export async function listAuditEventRows(
  db: AppDbClient,
  orgId: string,
  limit = 100,
): Promise<AuditEvent[]> {
  const rows = await db
    .select()
    .from(auditEvents)
    .where(eq(auditEvents.organizationId, orgId))
    .orderBy(desc(auditEvents.createdAt), desc(auditEvents.id))
    .limit(limit);
  return rows.map(mapAuditEventRow);
}

export async function countAuditEventsByTypes(
  db: AppDbClient,
  orgId: string,
  actionTypes: readonly string[],
): Promise<Set<string>> {
  if (actionTypes.length === 0) return new Set();
  const rows = await db
    .select({ action: auditEvents.action })
    .from(auditEvents)
    .where(
      and(
        eq(auditEvents.organizationId, orgId),
        inArray(auditEvents.action, [...actionTypes]),
      ),
    );
  return new Set(rows.map((row) => row.action));
}
