import fs from "node:fs";
import path from "node:path";
import { getDataDir } from "./config";
import { StoreSchema } from "./batches/schema";
import { createEmptyFystackStoreState } from "./fystack/schema";
import type { StoreData } from "./batches/schema";

function storeFilePath(): string {
  return path.join(getDataDir(), "store.json");
}

function emptyStore(): StoreData {
  return StoreSchema.parse({
    batches: {},
    nullifiers: {},
    verifyCount: 0,
    escrowReleases: [],
    fystack: createEmptyFystackStoreState(),
  });
}

export function readStore(): StoreData {
  const filePath = storeFilePath();
  if (!fs.existsSync(filePath)) return emptyStore();
  const raw: unknown = JSON.parse(fs.readFileSync(filePath, "utf8"));
  return StoreSchema.parse(raw);
}

export function writeStore(data: StoreData): void {
  const filePath = storeFilePath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const validated = StoreSchema.parse(data);
  const tempPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tempPath, `${JSON.stringify(validated, null, 2)}\n`);
  fs.renameSync(tempPath, filePath);
}

export function updateStore(mutator: (data: StoreData) => void): StoreData {
  const data = readStore();
  mutator(data);
  writeStore(data);
  return data;
}
