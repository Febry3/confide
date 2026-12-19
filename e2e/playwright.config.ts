import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

const rootDir = path.resolve(__dirname, "..");
const e2eDataDir = path.join(__dirname, ".data");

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
    command: "pnpm --filter @payroll/web dev",
    cwd: rootDir,
    url: "http://localhost:3100",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      APP_BASE_URL: "http://localhost:3100",
      DATA_DIR: e2eDataDir,
      AI_PROVIDER: "stub",
      STELLAR_ADAPTER_MODE: "stub",
      REFLECTOR_ADAPTER_MODE: "stub",
      TRUSTLESS_WORK_ADAPTER_MODE: "stub",
      PASSKEY_ADAPTER_MODE: "stub",
      ZK_ADAPTER_MODE: "stub",
      FYSTACK_ADAPTER_MODE: "stub",
      FYSTACK_ENVIRONMENT: "sandbox",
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
