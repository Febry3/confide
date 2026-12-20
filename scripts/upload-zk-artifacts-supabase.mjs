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

const supabaseUrl = (process.env.SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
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
    "Example: SUPABASE_URL=https://fgkaupjvopqmzpvpagqd.supabase.co SUPABASE_SECRET_KEY=... pnpm zk:upload-supabase",
  );
  process.exit(1);
}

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
  `\nDone! Set zk.artifacts_base_url=${supabaseUrl}/storage/v1/object/public/${bucket}`,
);
