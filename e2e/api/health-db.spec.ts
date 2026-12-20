import { expect, test } from "@playwright/test";
import { ConfigSchema, buildConfig } from "../../apps/web/lib/config";

function configWithDatabase(database: Record<string, unknown>) {
  return {
    app: { baseUrl: "http://localhost:3100", dataDir: ".data" },
    ai: {
      provider: "stub",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "",
      model: "gpt-4o-mini",
      apiStyle: "chat",
      policyCapUsd: 10000,
    },
    stellar: {
      network: "testnet",
      rpcUrl: "https://soroban-testnet.stellar.org",
      networkPassphrase: "Test SDF Network ; September 2015",
      horizonUrl: "https://horizon-testnet.stellar.org",
      verifierContractId: "",
      escrowContractId: "",
      usdcAssetIssuer: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
      deployerIdentity: "employer",
      deployerPublicKey: "",
      deployerSecretKey: "",
      adapterMode: "stub",
    },
    reflector: { adapterMode: "stub", contractId: "", maxAgeSeconds: 300 },
    trustlessWork: {
      adapterMode: "stub",
      apiUrl: "https://beta.api.trustlesswork.com",
      apiKey: "",
      escrowFactory: "",
    },
    passkey: {
      adapterMode: "stub",
      walletWasmHash: "",
      relayerBaseUrl: "",
      relayerApiKey: "",
    },
    zk: {
      adapterMode: "stub",
      circuitArtifactsDir: "circom/build",
      circuitDepth: 20,
      claimSigningSecret: "",
      setupEntropy: "",
    },
    fystack: {
      adapterMode: "stub",
      environment: "sandbox",
      apiUrl: "https://api.enterprise-sandbox.fystack.io/api/v1",
      apiKey: "",
      apiSecret: "",
      workspaceId: "",
      walletId: "",
      usdcAssetId: "",
      xlmAssetId: "",
    },
    database,
  };
}

test.describe("PostgreSQL configuration, migrations & health endpoint", () => {
  test("validates [database] config for postgres and pglite drivers", () => {
    const pglite = ConfigSchema.safeParse(
      configWithDatabase({
        driver: "pglite",
        url: "",
        pgliteDataDir: "memory://",
        ssl: "disable",
      }),
    );
    expect(pglite.success).toBe(true);

    const postgres = ConfigSchema.safeParse(
      configWithDatabase({
        driver: "postgres",
        url: "postgresql://confide:secret@localhost:5439/confide_payroll",
        pgliteDataDir: ".data/pglite",
        ssl: "disable",
      }),
    );
    expect(postgres.success).toBe(true);

    const missingUrl = ConfigSchema.safeParse(
      configWithDatabase({
        driver: "postgres",
        url: "",
        pgliteDataDir: ".data/pglite",
        ssl: "disable",
      }),
    );
    expect(missingUrl.success).toBe(false);

    const invalidUrl = ConfigSchema.safeParse(
      configWithDatabase({
        driver: "postgres",
        url: "mysql://localhost:3306/confide",
        pgliteDataDir: ".data/pglite",
        ssl: "disable",
      }),
    );
    expect(invalidUrl.success).toBe(false);

    const invalidSsl = ConfigSchema.safeParse(
      configWithDatabase({
        driver: "postgres",
        url: "postgresql://confide:secret@localhost:5439/confide_payroll",
        pgliteDataDir: ".data/pglite",
        ssl: "allow",
      }),
    );
    expect(invalidSsl.success).toBe(false);
  });

  test("process.env database overrides select the driver without bypassing URL validation", () => {
    const previousDriver = process.env.DATABASE_DRIVER;
    const previousUrl = process.env.DATABASE_URL;
    try {
      process.env.DATABASE_DRIVER = "pglite";
      process.env.DATABASE_URL = "postgresql://confide:secret@localhost:5439/confide_payroll";
      const pgliteConfig = buildConfig();
      expect(pgliteConfig.database.driver).toBe("pglite");

      process.env.DATABASE_DRIVER = "postgres";
      process.env.DATABASE_URL = "not-a-postgres-url";
      expect(() => buildConfig()).toThrow(/Invalid configuration/);
    } finally {
      if (previousDriver === undefined) delete process.env.DATABASE_DRIVER;
      else process.env.DATABASE_DRIVER = previousDriver;
      if (previousUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = previousUrl;
    }
  });

  test("GET /api/health/db reports connectivity and migration readiness without leaking credentials", async ({ request }) => {
    const response = await request.get("/api/health/db");
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.status).toBe("ok");
    expect(["postgres", "pglite"]).toContain(body.driver);
    expect(body.migrationsApplied).toBe(true);
    const serialized = JSON.stringify(body);
    expect(serialized).not.toContain("postgresql://");
    expect(serialized).not.toContain("postgres://");
    expect(serialized).not.toContain("confide_local_dev");
    expect(serialized).not.toContain("password");
  });
});
