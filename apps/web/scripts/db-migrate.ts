import { closeDatabase, ensureDatabaseReady, getDatabaseDriver } from "../lib/db/client";

async function main(): Promise<void> {
  await ensureDatabaseReady();
  console.log(`PostgreSQL migrations applied (driver=${getDatabaseDriver()})`);
}

main()
  .catch((error: unknown) => {
    console.error("Database migration failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDatabase();
  });
