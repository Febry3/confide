import fs from "node:fs";
import path from "node:path";
import { getDataDir } from "../lib/config";
import { closeDatabase, ensureDatabaseReady, getDatabaseDriver } from "../lib/db/client";
import { importLegacyStoreFile } from "../lib/db/import-legacy";

function resolveStorePath(): string {
  const args = process.argv.slice(2);
  let argPath = "";
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (!arg) continue;
    if (arg.startsWith("--file=")) {
      argPath = arg.slice("--file=".length);
      break;
    }
    if (arg === "--file") {
      argPath = args[index + 1] ?? "";
      break;
    }
    if (!arg.startsWith("-") && argPath === "") {
      argPath = arg;
    }
  }
  const explicit =
    argPath.trim() !== ""
      ? argPath.trim()
      : (process.env.IMPORT_STORE_PATH ?? "").trim();
  if (explicit !== "") return path.resolve(process.cwd(), explicit);
  const candidates = [
    path.join(getDataDir(), "store.json"),
    path.resolve(process.cwd(), "../../.data/store.json"),
    path.resolve(process.cwd(), ".data/store.json"),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? candidates[0] ?? candidates[1] ?? "";
}

async function main(): Promise<void> {
  const storePath = resolveStorePath();
  if (!storePath || !fs.existsSync(storePath)) {
    throw new Error(
      `Legacy JSON store snapshot not found at ${storePath || "(unresolved path)"}. Pass --file=<path> or set IMPORT_STORE_PATH.`,
    );
  }
  await ensureDatabaseReady();
  const summary = await importLegacyStoreFile(storePath);
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({ storePath, driver: getDatabaseDriver(), summary }, null, 2));
  } else {
    console.log(`Imported legacy JSON store from ${storePath} (driver=${getDatabaseDriver()})`);
    for (const [key, value] of Object.entries(summary)) {
      console.log(`  ${key}: ${value} inserted`);
    }
  }
}

main()
  .catch((error: unknown) => {
    console.error(
      "Legacy JSON import failed:",
      error instanceof Error ? error.message : error,
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDatabase();
  });
