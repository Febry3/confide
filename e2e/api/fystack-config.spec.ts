import { expect, test } from "@playwright/test";
import { ConfigSchema, buildConfig } from "../../apps/web/lib/config";

function baseConfig() {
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
  };
}

test.describe("Fystack Sandbox-only and Stellar Testnet config guards", () => {
  test("accepts a Sandbox stub configuration", () => {
    const parsed = ConfigSchema.safeParse(baseConfig());
    expect(parsed.success).toBe(true);
  });

  test("rejects production environment and production Fystack hosts at runtime", () => {
    const productionEnv = baseConfig();
    productionEnv.fystack.environment = "production";
    expect(ConfigSchema.safeParse(productionEnv).success).toBe(false);

    const productionHost = baseConfig();
    productionHost.fystack.apiUrl = "https://api.fystack.io/api/v1";
    expect(ConfigSchema.safeParse(productionHost).success).toBe(false);

    const productionNamedHost = baseConfig();
    productionNamedHost.fystack.apiUrl = "https://api.production.fystack.io/api/v1";
    expect(ConfigSchema.safeParse(productionNamedHost).success).toBe(false);
  });

  test("rejects non-testnet Stellar settings", () => {
    const mainnet = baseConfig();
    mainnet.stellar.network = "mainnet";
    expect(ConfigSchema.safeParse(mainnet).success).toBe(false);

    const pubnetUrl = baseConfig();
    pubnetUrl.stellar.rpcUrl = "https://soroban-mainnet.stellar.org";
    expect(ConfigSchema.safeParse(pubnetUrl).success).toBe(false);
  });

  test("requires Sandbox API credentials and asset identifiers in live Fystack mode", () => {
    const missing = baseConfig();
    missing.fystack.adapterMode = "live";
    const failed = ConfigSchema.safeParse(missing);
    expect(failed.success).toBe(false);
    if (!failed.success) {
      const paths = failed.error.issues.map((issue) => issue.path.join("."));
      expect(paths).toEqual(
        expect.arrayContaining([
          "fystack.apiKey",
          "fystack.apiSecret",
          "fystack.workspaceId",
          "fystack.usdcAssetId",
          "fystack.xlmAssetId",
        ]),
      );
    }

    const valid = baseConfig();
    valid.fystack = {
      ...valid.fystack,
      adapterMode: "live",
      apiKey: "sandbox-api-key",
      apiSecret: "sandbox-api-secret",
      workspaceId: "00000000-0000-4000-8000-000000000001",
      usdcAssetId: "00000000-0000-4000-8000-000000000002",
      xlmAssetId: "00000000-0000-4000-8000-000000000003",
    };
    expect(ConfigSchema.safeParse(valid).success).toBe(true);
  });

  test("process.env overrides cannot bypass the Sandbox guard", () => {
    const previous = process.env.FYSTACK_ENVIRONMENT;
    process.env.FYSTACK_ENVIRONMENT = "production";
    try {
      expect(() => buildConfig()).toThrow(/Invalid configuration/);
    } finally {
      if (previous === undefined) {
        delete process.env.FYSTACK_ENVIRONMENT;
      } else {
        process.env.FYSTACK_ENVIRONMENT = previous;
      }
    }
  });
});
