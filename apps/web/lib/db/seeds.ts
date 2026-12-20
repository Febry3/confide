import { createDemoAuthState, demoUserRole } from "../auth/seed";
import { getConfig } from "../config";
import { organizationMembers, organizations, users } from "./schema";
import { seedDefaultTemplatesForOrg } from "./seed-templates";
import { slugifyOrganizationName } from "./slug";
import type { AppDatabase } from "./client";

export async function seedDatabase(db: AppDatabase): Promise<void> {
  const demo = createDemoAuthState();
  const reminders = getConfig().reminders;
  await db.transaction(async (tx) => {
    for (const org of demo.organizations) {
      await tx
        .insert(organizations)
        .values({
          id: org.id,
          name: org.name,
          legalName: org.legalName,
          slug: slugifyOrganizationName(org.name),
          regions: [],
          policyCapUsd: Math.round(org.defaultPolicyCapUsd),
          strictKyc: false,
          taxEstimatorEnabled: false,
          reminderDelayDays: reminders.defaultDelayDays,
          reminderMaxCount: reminders.defaultMaxReminders,
          taxId: org.taxId,
          address: org.address,
          createdAt: new Date(org.createdAt),
        })
        .onConflictDoNothing();
    }
    for (const user of demo.users) {
      await tx
        .insert(users)
        .values({
          id: user.id,
          email: user.email.toLowerCase(),
          name: user.name,
          role: demoUserRole(user.id),
          passwordHash: user.passwordHash,
          passwordSalt: user.passwordSalt,
          createdAt: new Date(user.createdAt),
        })
        .onConflictDoNothing();
      for (const orgId of user.organizationIds) {
        await tx
          .insert(organizationMembers)
          .values({
            organizationId: orgId,
            userId: user.id,
            role: demoUserRole(user.id),
            createdAt: new Date(user.createdAt),
          })
          .onConflictDoNothing();
      }
    }
    for (const org of demo.organizations) {
      await seedDefaultTemplatesForOrg(tx, org.id, org.legalName);
    }
  });
}
