import { defineConfig, devices } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const rootDir = path.resolve(__dirname, "..");
const e2eDataDir = path.join(__dirname, ".data");
const externalDatabaseUrl = (process.env.DATABASE_URL ?? "").trim();
const pgliteDataDir = "memory://";
const e2eSchedulerSecret =
  process.env.SCHEDULER_SECRET ?? "e2e-scheduler-secret-0123456789abcdef";
process.env.SCHEDULER_SECRET = e2eSchedulerSecret;

if (externalDatabaseUrl === "") {
  fs.rmSync(path.join(e2eDataDir, "store.json"), { force: true });
}

const databaseEnv: Record<string, string> = externalDatabaseUrl
  ? {
      DATABASE_DRIVER: "postgres",
      DATABASE_URL: externalDatabaseUrl,
    }
  : {
      DATABASE_DRIVER: "pglite",
      DATABASE_PGLITE_DATA_DIR: pgliteDataDir,
    };

export default defineConfig({
  testDir: ".",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3100",
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      process.env.E2E_USE_PROD === "1"
        ? "pnpm --filter @payroll/web start"
        : "pnpm --filter @payroll/web dev",
    cwd: rootDir,
    url: "http://localhost:3100",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      APP_BASE_URL: "http://localhost:3100",
      DATA_DIR: e2eDataDir,
      ...databaseEnv,
      AI_PROVIDER: "stub",
      STELLAR_ADAPTER_MODE: "stub",
      REFLECTOR_ADAPTER_MODE: "stub",
      TRUSTLESS_WORK_ADAPTER_MODE: "stub",
      PASSKEY_ADAPTER_MODE: "stub",
      ZK_ADAPTER_MODE: "stub",
      FYSTACK_ADAPTER_MODE: "stub",
      FYSTACK_ENVIRONMENT: "sandbox",
      EMAIL_ADAPTER_MODE: "stub",
      EMAIL_PROVIDER: "resend",
      EMAIL_FROM_EMAIL: "payroll@confide.test",
      EMAIL_FROM_NAME: "Confide Payroll",
      SCHEDULER_SECRET: e2eSchedulerSecret,
    },
  },
  projects: [
    {
      name: "api",
      testMatch: /api\/.*\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "browser",
      testMatch: /browser\/.*\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
