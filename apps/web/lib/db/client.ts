import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle as drizzleNode } from "drizzle-orm/node-postgres";
import { migrate as migrateNode } from "drizzle-orm/node-postgres/migrator";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import { z } from "zod";
import { getConfig } from "../config";
import type { DatabaseDriver, DatabaseSslMode } from "../config";
import * as schema from "./schema";
import { seedDatabase } from "./seeds";

export type AppDatabase = PgDatabase<PgQueryResultHKT, typeof schema>;
export type AppTransaction = Parameters<
  Parameters<AppDatabase["transaction"]>[0]
>[0];
export type AppDbClient = AppDatabase | AppTransaction;

type DatabaseRuntime = {
  readonly driver: DatabaseDriver;
  readonly db: AppDatabase;
  readonly pool: Pool | null;
  readonly pglite: PGlite | null;
  readonly ready: Promise<void>;
};

declare global {
  // eslint-disable-next-line no-var
  var __confideDatabaseRuntime: DatabaseRuntime | undefined;
}

function resolveMigrationsFolder(): string {
  const candidates = [
    path.resolve(process.cwd(), "drizzle"),
    path.resolve(process.cwd(), "apps/web/drizzle"),
    path.resolve(process.cwd(), "apps/web/lib/db/migrations"),
  ];
  const found = candidates.find((candidate) =>
    fs.existsSync(path.join(candidate, "meta", "_journal.json")),
  );
  if (!found) {
    throw new Error(
      `Drizzle migrations folder not found. Checked: ${candidates.join(", ")}`,
    );
  }
  return found;
}

function resolvePgliteDataDir(configured: string): string {
  if (configured === "memory://") return configured;
  const resolved = path.isAbsolute(configured)
    ? configured
    : path.resolve(process.cwd(), configured);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  return resolved;
}

function pgSslConfig(mode: DatabaseSslMode): false | { rejectUnauthorized: boolean } {
  switch (mode) {
    case "disable":
      return false;
    case "require":
      return { rejectUnauthorized: true };
    case "no-verify":
      return { rejectUnauthorized: false };
  }
}

async function runMigrations(driver: DatabaseDriver, db: AppDatabase): Promise<void> {
  const migrationsFolder = resolveMigrationsFolder();
  if (driver === "pglite") {
    await migratePglite(db as Parameters<typeof migratePglite>[0], { migrationsFolder });
  } else {
    await migrateNode(db as Parameters<typeof migrateNode>[0], { migrationsFolder });
  }
}

function createRuntime(): DatabaseRuntime {
  const config = getConfig().database;
  const driver = config.driver;
  const pool =
    driver === "postgres"
      ? new Pool({
          connectionString: config.url,
          ssl: pgSslConfig(config.ssl),
          max: config.maxConnections,
        })
      : null;
  const pglite =
    driver === "pglite"
      ? new PGlite(resolvePgliteDataDir(config.pgliteDataDir))
      : null;
  const db: AppDatabase =
    driver === "postgres" && pool
      ? drizzleNode(pool, { schema })
      : drizzlePglite(pglite ?? (() => { throw new Error("PGlite client unavailable"); })(), { schema });

  const ready = (async () => {
    await runMigrations(driver, db);
    await seedDatabase(db);
  })();
  return { driver, db, pool, pglite, ready };
}

function getRuntime(): DatabaseRuntime {
  if (!globalThis.__confideDatabaseRuntime) {
    globalThis.__confideDatabaseRuntime = createRuntime();
  }
  return globalThis.__confideDatabaseRuntime;
}

export async function ensureDatabaseReady(): Promise<AppDatabase> {
  const runtime = getRuntime();
  await runtime.ready;
  return runtime.db;
}

export async function getDb(): Promise<AppDatabase> {
  return ensureDatabaseReady();
}

export function getDatabaseDriver(): DatabaseDriver {
  return getRuntime().driver;
}

export async function withTransaction<T>(
  fn: (tx: AppTransaction) => Promise<T>,
): Promise<T> {
  const db = await ensureDatabaseReady();
  return db.transaction(async (tx) => fn(tx as AppTransaction));
}

export async function checkDatabaseHealth(): Promise<{
  driver: DatabaseDriver;
  migrationsApplied: boolean;
}> {
  const config = getConfig().database;
  try {
    const db = await ensureDatabaseReady();
    await db.execute(sql`SELECT 1`);
    const raw: unknown = await db.execute(
      sql`SELECT COUNT(*)::int AS count FROM drizzle.__drizzle_migrations`,
    );
    const parsed = z
      .object({ rows: z.array(z.object({ count: z.coerce.number() })) })
      .safeParse(raw);
    const applied = parsed.success ? (parsed.data.rows[0]?.count ?? 0) : 0;
    return {
      driver: config.driver,
      migrationsApplied: applied > 0,
    };
  } catch {
    return {
      driver: config.driver,
      migrationsApplied: false,
    };
  }
}

export async function closeDatabase(): Promise<void> {
  const runtime = globalThis.__confideDatabaseRuntime;
  if (!runtime) return;
  globalThis.__confideDatabaseRuntime = undefined;
  if (runtime.pool) await runtime.pool.end();
  if (runtime.pglite) await runtime.pglite.close();
}

export { schema };
