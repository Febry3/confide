import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";

const rootDir = path.resolve(__dirname, "../..");
const fixturePath = path.join(rootDir, "e2e/fixtures/legacy-store.json");

type ImportOutput = {
  driver: string;
  summary: Record<string, number>;
};

function runImport(pgliteDir: string): { status: number | null; output: ImportOutput; stderr: string } {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.DATABASE_URL;
  env.DATABASE_DRIVER = "pglite";
  env.DATABASE_PGLITE_DATA_DIR = pgliteDir;
  const result = spawnSync(
    "pnpm",
    [
      "--filter",
      "@payroll/web",
      "db:import-json",
      "--",
      `--file=${fixturePath}`,
      "--json",
    ],
    {
      cwd: rootDir,
      env,
      encoding: "utf8",
    },
  );
  if (result.status !== 0) {
    throw new Error(`db:import-json failed: ${result.stderr}\n${result.stdout}`);
  }
  const jsonStart = result.stdout.indexOf("{");
  const jsonText = jsonStart >= 0 ? result.stdout.slice(jsonStart) : result.stdout;
  return {
    status: result.status,
    output: JSON.parse(jsonText) as ImportOutput,
    stderr: result.stderr,
  };
}

test.describe("Idempotent JSON-to-PostgreSQL legacy import", () => {
  test("imports every legacy aggregate once and re-running inserts zero duplicate rows", () => {
    const pgliteDir = fs.mkdtempSync(path.join(os.tmpdir(), "confide-import-"));
    try {
      const first = runImport(pgliteDir);
      expect(first.status).toBe(0);
      expect(first.output.driver).toBe("pglite");
      expect(first.output.summary).toMatchObject({
        organizations: 1,
        users: 1,
        memberships: 1,
        auditEvents: 1,
        batches: 1,
        pendingBatches: 1,
        batchClaims: 1,
        nullifiers: 1,
        escrowReleases: 1,
        invoices: 1,
        emails: 2,
      });
      expect(first.output.summary.batchClaims).toBe(1);
      expect(first.output.summary.invoiceTemplates).toBeGreaterThanOrEqual(1);
      expect(first.output.summary.fystackTransfers).toBe(2);

      const second = runImport(pgliteDir);
      expect(second.status).toBe(0);
      for (const [key, value] of Object.entries(second.output.summary)) {
        expect(value, `${key} should not duplicate on re-import`).toBe(0);
      }
    } finally {
      fs.rmSync(pgliteDir, { recursive: true, force: true });
    }
  });
});
