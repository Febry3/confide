import { desc, eq } from "drizzle-orm";
import type { AppDbClient } from "../client";
import { notifications } from "../schema";
import { NotificationSchema } from "../../schedules/schema";
import type { Notification } from "../../schedules/schema";

type NotificationRow = typeof notifications.$inferSelect;

function mapNotificationRow(row: NotificationRow): Notification {
  return NotificationSchema.parse({
    id: row.id,
    orgId: row.organizationId,
    type: row.type,
    title: row.title,
    message: row.message,
    link: row.link,
    metadata: row.metadata ?? {},
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  });
}

export async function insertNotificationRow(
  db: AppDbClient,
  input: {
    id: string;
    orgId: string;
    type: string;
    title: string;
    message: string;
    link: string;
    metadata?: Record<string, string>;
    createdAt: string;
  },
): Promise<Notification> {
  const [row] = await db
    .insert(notifications)
    .values({
      id: input.id,
      organizationId: input.orgId,
      type: input.type,
      title: input.title,
      message: input.message,
      link: input.link,
      metadata: input.metadata ?? {},
      createdAt: new Date(input.createdAt),
    })
    .returning();
  if (!row) throw new Error(`Failed to insert notification ${input.id}`);
  return mapNotificationRow(row);
}

export async function listNotificationsForOrg(
  db: AppDbClient,
  orgId: string,
  limit = 50,
): Promise<Notification[]> {
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.organizationId, orgId))
    .orderBy(desc(notifications.createdAt), desc(notifications.id))
    .limit(limit);
  return rows.map(mapNotificationRow);
}
