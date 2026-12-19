import fs from "node:fs";
import path from "node:path";
import { getDataDir } from "./config";
import { StoreSchema } from "./batches/schema";
import { createEmptyFystackStoreState } from "./fystack/schema";
import { createDemoAuthState, hydrateAuthState } from "./auth/seed";
import { ensureOrgInvoiceTemplates } from "./invoices/templates";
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
    auth: createDemoAuthState(),
    invoiceTemplates: [],
    invoices: [],
    emails: [],
  });
}

function normalizeStore(store: StoreData): StoreData {
  const hydratedAuth = hydrateAuthState(store.auth);
  let templates = store.invoiceTemplates;
  for (const org of hydratedAuth.organizations) {
    templates = ensureOrgInvoiceTemplates(templates, org.id, org.legalName);
  }
  if (hydratedAuth === store.auth && templates === store.invoiceTemplates) {
    return store;
  }
  return StoreSchema.parse({
    ...store,
    auth: hydratedAuth,
    invoiceTemplates: templates,
  });
}

export function readStore(): StoreData {
  const filePath = storeFilePath();
  if (!fs.existsSync(filePath)) return normalizeStore(emptyStore());
  const raw: unknown = JSON.parse(fs.readFileSync(filePath, "utf8"));
  return normalizeStore(StoreSchema.parse(raw));
}

export function writeStore(data: StoreData): void {
  const filePath = storeFilePath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const validated = normalizeStore(StoreSchema.parse(data));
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
