import { and, asc, eq } from "drizzle-orm";
import type { AppDbClient } from "../client";
import { organizationInvites, organizationMembers, users } from "../schema";
import { parseStoredRole } from "../../auth/roles";
import type { MutableUserRole } from "../../auth/roles";
import { MemberSchema, OrganizationInviteSchema } from "../../members/schema";
import type { Member, OrganizationInvite } from "../../members/schema";

type InviteRow = typeof organizationInvites.$inferSelect;

export function mapInviteRow(row: InviteRow): OrganizationInvite {
  return OrganizationInviteSchema.parse({
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    status: row.status,
    invitedByEmail: row.invitedByEmail,
    createdAt: row.createdAt.toISOString(),
  });
}

export async function listMembersForOrg(
  db: AppDbClient,
  orgId: string,
): Promise<Member[]> {
  const rows = await db
    .select({
      membership: organizationMembers,
      user: users,
    })
    .from(organizationMembers)
    .innerJoin(users, eq(organizationMembers.userId, users.id))
    .where(eq(organizationMembers.organizationId, orgId))
    .orderBy(asc(organizationMembers.createdAt), asc(users.email));
  return rows.map(({ membership, user }) =>
    MemberSchema.parse({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: parseStoredRole(membership.role),
      joinedAt: membership.createdAt.toISOString(),
    }),
  );
}

export async function findMemberForOrg(
  db: AppDbClient,
  orgId: string,
  userId: string,
): Promise<Member | null> {
  const [row] = await db
    .select({ membership: organizationMembers, user: users })
    .from(organizationMembers)
    .innerJoin(users, eq(organizationMembers.userId, users.id))
    .where(
      and(
        eq(organizationMembers.organizationId, orgId),
        eq(organizationMembers.userId, userId),
      ),
    )
    .limit(1);
  if (!row) return null;
  return MemberSchema.parse({
    userId: row.user.id,
    email: row.user.email,
    name: row.user.name,
    role: parseStoredRole(row.membership.role),
    joinedAt: row.membership.createdAt.toISOString(),
  });
}

export async function updateMemberRoleRow(
  db: AppDbClient,
  orgId: string,
  userId: string,
  role: MutableUserRole,
): Promise<Member | null> {
  const [updated] = await db
    .update(organizationMembers)
    .set({ role })
    .where(
      and(
        eq(organizationMembers.organizationId, orgId),
        eq(organizationMembers.userId, userId),
      ),
    )
    .returning();
  if (!updated) return null;
  return findMemberForOrg(db, orgId, userId);
}

export async function listInvitesForOrg(
  db: AppDbClient,
  orgId: string,
): Promise<OrganizationInvite[]> {
  const rows = await db
    .select()
    .from(organizationInvites)
    .where(eq(organizationInvites.organizationId, orgId))
    .orderBy(asc(organizationInvites.createdAt));
  return rows.map(mapInviteRow);
}

export async function insertInviteRow(
  db: AppDbClient,
  input: {
    id: string;
    orgId: string;
    email: string;
    name: string;
    role: MutableUserRole;
    invitedByEmail: string;
    createdAt: string;
  },
): Promise<OrganizationInvite> {
  const [row] = await db
    .insert(organizationInvites)
    .values({
      id: input.id,
      organizationId: input.orgId,
      email: input.email.toLowerCase(),
      name: input.name,
      role: input.role,
      invitedByEmail: input.invitedByEmail,
      status: "invited",
      createdAt: new Date(input.createdAt),
    })
    .returning();
  if (!row) throw new Error(`Failed to insert invite ${input.id}`);
  return mapInviteRow(row);
}
