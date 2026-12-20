import { and, asc, eq, ilike, or } from "drizzle-orm";
import type { AppDbClient } from "../client";
import { payees } from "../schema";
import { PayeeSchema } from "../../payees/schema";
import type { Payee } from "../../payees/schema";

type PayeeRow = typeof payees.$inferSelect;

export function mapPayeeRow(row: PayeeRow): Payee {
  return PayeeSchema.parse({
    id: row.id,
    orgId: row.organizationId,
    name: row.name,
    email: row.email,
    type: row.type,
    taxId: row.taxId,
    kycVerified: row.kycVerified,
    payoutCurrency: row.payoutCurrency,
    defaultGrossAmount: row.defaultGrossAmount,
    taxProfile: row.taxProfile ?? null,
    active: row.active,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

export async function listPayeesForOrg(
  db: AppDbClient,
  orgId: string,
  options: { search?: string; active?: boolean } = {},
): Promise<Payee[]> {
  const conditions = [eq(payees.organizationId, orgId)];
  if (options.active !== undefined) conditions.push(eq(payees.active, options.active));
  const search = options.search?.trim() ?? "";
  if (search !== "") {
    const pattern = `%${search}%`;
    const searchCondition = or(
      ilike(payees.name, pattern),
      ilike(payees.email, pattern),
      ilike(payees.taxId, pattern),
    );
    if (searchCondition) conditions.push(searchCondition);
  }
  const rows = await db
    .select()
    .from(payees)
    .where(and(...conditions))
    .orderBy(asc(payees.name), asc(payees.email));
  return rows.map(mapPayeeRow);
}

export async function findPayeeById(
  db: AppDbClient,
  orgId: string,
  payeeId: string,
): Promise<Payee | null> {
  const [row] = await db
    .select()
    .from(payees)
    .where(and(eq(payees.organizationId, orgId), eq(payees.id, payeeId)))
    .limit(1);
  return row ? mapPayeeRow(row) : null;
}

export async function findPayeeByEmail(
  db: AppDbClient,
  orgId: string,
  email: string,
): Promise<Payee | null> {
  const [row] = await db
    .select()
    .from(payees)
    .where(and(eq(payees.organizationId, orgId), eq(payees.email, email.toLowerCase())))
    .limit(1);
  return row ? mapPayeeRow(row) : null;
}

export async function insertPayeeRow(
  db: AppDbClient,
  input: {
    id: string;
    orgId: string;
    name: string;
    email: string;
    type: string;
    taxId: string;
    kycVerified: boolean;
    payoutCurrency: string;
    defaultGrossAmount: string;
    taxProfile: Payee["taxProfile"];
    active: boolean;
    createdAt: string;
    updatedAt: string;
  },
): Promise<Payee> {
  const [row] = await db
    .insert(payees)
    .values({
      id: input.id,
      organizationId: input.orgId,
      name: input.name,
      email: input.email.toLowerCase(),
      type: input.type,
      taxId: input.taxId,
      kycVerified: input.kycVerified,
      payoutCurrency: input.payoutCurrency,
      defaultGrossAmount: input.defaultGrossAmount,
      taxProfile: input.taxProfile,
      active: input.active,
      createdAt: new Date(input.createdAt),
      updatedAt: new Date(input.updatedAt),
    })
    .returning();
  if (!row) throw new Error(`Failed to insert payee ${input.id}`);
  return mapPayeeRow(row);
}

export async function updatePayeeRow(
  db: AppDbClient,
  orgId: string,
  payeeId: string,
  patch: Partial<{
    name: string;
    email: string;
    type: string;
    taxId: string;
    kycVerified: boolean;
    payoutCurrency: string;
    defaultGrossAmount: string;
    taxProfile: Payee["taxProfile"];
    active: boolean;
    updatedAt: string;
  }>,
): Promise<Payee | null> {
  const values: Partial<typeof payees.$inferInsert> = {};
  if (patch.name !== undefined) values.name = patch.name;
  if (patch.email !== undefined) values.email = patch.email.toLowerCase();
  if (patch.type !== undefined) values.type = patch.type;
  if (patch.taxId !== undefined) values.taxId = patch.taxId;
  if (patch.kycVerified !== undefined) values.kycVerified = patch.kycVerified;
  if (patch.payoutCurrency !== undefined) values.payoutCurrency = patch.payoutCurrency;
  if (patch.defaultGrossAmount !== undefined) {
    values.defaultGrossAmount = patch.defaultGrossAmount;
  }
  if (patch.taxProfile !== undefined) values.taxProfile = patch.taxProfile;
  if (patch.active !== undefined) values.active = patch.active;
  values.updatedAt = new Date(patch.updatedAt ?? new Date().toISOString());
  const [row] = await db
    .update(payees)
    .set(values)
    .where(and(eq(payees.organizationId, orgId), eq(payees.id, payeeId)))
    .returning();
  return row ? mapPayeeRow(row) : null;
}
