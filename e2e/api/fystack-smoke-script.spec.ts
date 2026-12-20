import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";

const rootDir = path.resolve(__dirname, "../..");
const scriptPath = path.join(rootDir, "scripts/fystack-sandbox-smoke.mjs");

function runSmoke(envOverrides: Record<string, string> = {}) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "fystack-smoke-"));
  const baseEnv: NodeJS.ProcessEnv = { ...process.env };
  for (const key of Object.keys(baseEnv)) {
    if (key.startsWith("FYSTACK_") || key === "ENV_FILE_PATH") delete baseEnv[key];
  }
  return spawnSync(process.execPath, [scriptPath], {
    cwd: tempDir,
    env: { ...baseEnv, ...envOverrides },
    encoding: "utf8",
  });
}

test.describe("Optional Fystack Sandbox smoke script guards", () => {
  test("fails clearly without Sandbox credentials and never requires live network access in CI", () => {
    const result = runSmoke();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Missing Fystack Sandbox credentials");
    expect(result.stderr).toContain("fystack.api_key");
    expect(result.stderr).toContain("fystack.api_secret");
    expect(result.stderr).toContain("fystack.workspace_id");
  });

  test("rejects production environment and production hosts before credential use", () => {
    const productionEnv = runSmoke({
      FYSTACK_ENVIRONMENT: "production",
      FYSTACK_API_KEY: "sandbox-placeholder",
      FYSTACK_API_SECRET: "sandbox-placeholder",
      FYSTACK_WORKSPACE_ID: "00000000-0000-4000-8000-000000000001",
    });
    expect(productionEnv.status).toBe(1);
    expect(productionEnv.stderr).toContain("environment=sandbox");

    const productionHost = runSmoke({
      FYSTACK_ENVIRONMENT: "sandbox",
      FYSTACK_API_URL: "https://api.fystack.io/api/v1",
      FYSTACK_API_KEY: "sandbox-placeholder",
      FYSTACK_API_SECRET: "sandbox-placeholder",
      FYSTACK_WORKSPACE_ID: "00000000-0000-4000-8000-000000000001",
    });
    expect(productionHost.status).toBe(1);
    expect(productionHost.stderr).toContain("non-Sandbox hosts");
  });
});
