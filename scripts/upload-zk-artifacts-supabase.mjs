#!/usr/bin/env node
/**
 * Uploads public ZK proving artifacts from circom/build/ to a Supabase Storage bucket.
 *
 * Usage:
 *   SUPABASE_URL=https://<ref>.supabase.co \
 *   SUPABASE_SECRET_KEY=<service_role_or_secret_key> \
 *   node scripts/upload-zk-artifacts-supabase.mjs
 *
 * Optional env:
 *   SUPABASE_ZK_BUCKET=zk-artifacts
 *   ZK_CIRCUIT_ARTIFACTS_DIR=circom/build
 *
 * NOTE: Only public non-secret proving artifacts are uploaded (never .ptau or private keys).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function parseEnvFile(content) {
  const result = {};
  for (const rawLine of content.split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("export ")) line = line.slice("export ".length).trim();
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let value = line.slice(eq + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      const quote = value[0];
      value = value.slice(1, -1);
      if (quote === '"') {
        value = value
          .replace(/\\n/g, "\n")
          .replace(/\\r/g, "\r")
          .replace(/\\t/g, "\t")
          .replace(/\\"/g, '"')
          .replace(/\\\\/g, "\\");
      }
    } else {
      const commentIndex = value.search(/\s#/);
      if (commentIndex >= 0) value = value.slice(0, commentIndex).trim();
    }
    result[key] = value;
  }
  return result;
}

function loadDotEnv() {
  const explicit = process.env.ENV_FILE_PATH?.trim();
  const candidates = explicit
    ? [explicit]
    : [
        path.resolve(process.cwd(), ".env"),
        path.resolve(process.cwd(), "../.env"),
        path.resolve(rootDir, ".env"),
      ];
  const existing = candidates.find((candidate) => fs.existsSync(candidate));
  if (!existing) return;
  const parsed = parseEnvFile(fs.readFileSync(existing, "utf8"));
  for (const [key, value] of Object.entries(parsed)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

function deriveSupabaseUrlFromDatabaseUrl(databaseUrl) {
  if (!databaseUrl) return "";
  try {
    const parsed = new URL(databaseUrl);
    const direct = /^db\.([a-z0-9]+)\.supabase\.co$/i.exec(parsed.hostname);
    if (direct?.[1]) return `https://${direct[1]}.supabase.co`;
    const user = decodeURIComponent(parsed.username);
    const ref = user.includes(".") ? user.split(".").pop() : "";
    if (ref && /^[a-z0-9]+$/i.test(ref)) return `https://${ref}.supabase.co`;
  } catch {
    // ignore invalid DATABASE_URL; handled by the missing URL error below
  }
  return "";
}

loadDotEnv();

const supabaseUrl = (
  process.env.SUPABASE_URL ??
  deriveSupabaseUrlFromDatabaseUrl(process.env.DATABASE_URL ?? "")
)
  .trim()
  .replace(/\/+$/, "");
const apiKey = (
  process.env.SUPABASE_SECRET_KEY ??
  process.env.SUPABASE_SERVICE_ROLE_KEY ??
  ""
).trim();
const bucket = (process.env.SUPABASE_ZK_BUCKET ?? "zk-artifacts").trim();
const artifactsDir = path.resolve(
  process.cwd(),
  process.env.ZK_CIRCUIT_ARTIFACTS_DIR ?? "circom/build",
);

if (!supabaseUrl || !apiKey) {
  console.error(
    "Missing SUPABASE_URL or SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY).",
  );
  console.error(
    "Add SUPABASE_SECRET_KEY to .env (Supabase Dashboard -> Project Settings -> API -> Secret keys / service_role key), or export it in the shell.",
  );
  if (!supabaseUrl) {
    console.error(
      "Could not derive SUPABASE_URL from DATABASE_URL; also set SUPABASE_URL=https://<project-ref>.supabase.co.",
    );
  }
  process.exit(1);
}

async function ensurePublicBucket() {
  const authHeaders = {
    authorization: `Bearer ${apiKey}`,
    apikey: apiKey,
  };
  const bucketUrl = `${supabaseUrl}/storage/v1/bucket/${encodeURIComponent(bucket)}`;
  const existing = await fetch(bucketUrl, { method: "GET", headers: authHeaders });
  if (existing.ok) {
    const info = await existing.json().catch(() => ({}));
    if (info && typeof info === "object" && info.public === false) {
      const update = await fetch(bucketUrl, {
        method: "PUT",
        headers: { ...authHeaders, "content-type": "application/json" },
        body: JSON.stringify({ public: true }),
      });
      if (!update.ok) {
        const body = await update.text();
        console.error(`Failed to make bucket '${bucket}' public: HTTP ${update.status} — ${body}`);
        process.exit(1);
      }
      console.log(`Made bucket '${bucket}' public.`);
    }
    return;
  }
  if (existing.status !== 404) {
    const body = await existing.text();
    console.error(`Failed to inspect bucket '${bucket}': HTTP ${existing.status} — ${body}`);
    process.exit(1);
  }
  const created = await fetch(`${supabaseUrl}/storage/v1/bucket`, {
    method: "POST",
    headers: { ...authHeaders, "content-type": "application/json" },
    body: JSON.stringify({
      id: bucket,
      name: bucket,
      public: true,
      file_size_limit: 52428800,
      allowed_mime_types: ["application/wasm", "application/octet-stream", "application/json"],
    }),
  });
  if (!created.ok) {
    const body = await created.text();
    if (created.status === 409 || /already exists/i.test(body)) return;
    console.error(`Failed to create public bucket '${bucket}': HTTP ${created.status} — ${body}`);
    process.exit(1);
  }
  console.log(`Created public bucket '${bucket}'.`);
}

await ensurePublicBucket();

const files = [
  {
    local: path.join(artifactsDir, "payroll_compliance_js", "payroll_compliance.wasm"),
    remote: "payroll_compliance.wasm",
    contentType: "application/wasm",
  },
  {
    local: path.join(artifactsDir, "payroll_compliance_final.zkey"),
    remote: "payroll_compliance_final.zkey",
    contentType: "application/octet-stream",
  },
  {
    local: path.join(artifactsDir, "verification_key.json"),
    remote: "verification_key.json",
    contentType: "application/json",
  },
];

for (const entry of files) {
  if (!fs.existsSync(entry.local)) {
    console.error(`Missing local artifact: ${entry.local} (run \`pnpm zk:build\` first)`);
    process.exit(1);
  }
  const bytes = fs.readFileSync(entry.local);
  const uploadUrl = `${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${entry.remote}`;
  const response = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      apikey: apiKey,
      "content-type": entry.contentType,
      "x-upsert": "true",
      "cache-control": "public, max-age=3600",
    },
    body: bytes,
  });
  if (!response.ok) {
    const body = await response.text();
    console.error(`Failed to upload ${entry.remote}: HTTP ${response.status} — ${body}`);
    process.exit(1);
  }
  const sizeMb = (bytes.byteLength / (1024 * 1024)).toFixed(2);
  console.log(`Uploaded ${entry.remote} (${sizeMb} MB) -> ${supabaseUrl}/storage/v1/object/public/${bucket}/${entry.remote}`);
}

console.log(
  `\nDone! Set ZK_ARTIFACTS_BASE_URL=${supabaseUrl}/storage/v1/object/public/${bucket}`,
);
