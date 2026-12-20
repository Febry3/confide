import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

export const TESTNET_PASSPHRASE = "Test SDF Network ; September 2015";
export const TESTNET_RPC_URL = "https://soroban-testnet.stellar.org";
export const TESTNET_HORIZON_URL = "https://horizon-testnet.stellar.org";
export const FYSTACK_SANDBOX_API_URL = "https://api.enterprise-sandbox.fystack.io/api/v1";

const AdapterModeSchema = z.enum(["stub", "live"]);

const AppSchema = z.object({
  baseUrl: z.string().url(),
  dataDir: z.string().min(1),
  sessionSecret: z.string().default(""),
});

const AiProviderSchema = z.enum(["stub", "openai-compatible"]);
const AiApiStyleSchema = z.enum(["chat", "responses"]);

const AiSchema = z.object({
  provider: AiProviderSchema,
  baseUrl: z.string().url(),
  apiKey: z.string(),
  model: z.string().min(1),
  apiStyle: AiApiStyleSchema,
  policyCapUsd: z.number().positive(),
});

const StellarSchema = z
  .object({
    network: z.literal("testnet"),
    rpcUrl: z.string().url(),
    networkPassphrase: z.literal(TESTNET_PASSPHRASE),
    horizonUrl: z.string().url(),
    verifierContractId: z.string(),
    escrowContractId: z.string(),
    escrowDeployTxHash: z.string().default(""),
    usdcAssetIssuer: z.string(),
    deployerIdentity: z.string().min(1),
    deployerPublicKey: z.string(),
    deployerSecretKey: z.string(),
    adapterMode: AdapterModeSchema,
  })
  .refine((value) => value.rpcUrl.includes("testnet"), {
    message: "Stellar RPC URL must target Testnet only",
  })
  .refine((value) => value.horizonUrl.includes("testnet"), {
    message: "Stellar Horizon URL must target Testnet only",
  });

const ReflectorSchema = z.object({
  adapterMode: AdapterModeSchema,
  contractId: z.string(),
  maxAgeSeconds: z.number().int().positive(),
});

const TrustlessWorkSchema = z.object({
  adapterMode: AdapterModeSchema,
  apiUrl: z.string().url(),
  apiKey: z.string(),
  escrowFactory: z.string(),
});

const PasskeySchema = z.object({
  adapterMode: AdapterModeSchema,
  walletWasmHash: z.string(),
  relayerBaseUrl: z.string(),
  relayerApiKey: z.string(),
});

const EmailSchema = z
  .object({
    adapterMode: AdapterModeSchema.default("stub"),
    resendApiKey: z.string().default(""),
    fromEmail: z.string().default("payroll@confide.test"),
    fromName: z.string().min(1).default("Confide Payroll"),
  })
  .superRefine((value, context) => {
    if (value.adapterMode === "live") {
      if (value.resendApiKey.trim() === "") {
        context.addIssue({
          code: "custom",
          path: ["resendApiKey"],
          message: "Email live mode requires email.resend_api_key (Resend API key)",
        });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.fromEmail.trim())) {
        context.addIssue({
          code: "custom",
          path: ["fromEmail"],
          message: "Email live mode requires a valid email.from_email address",
        });
      }
    }
  });

const ZkSchema = z.object({
  adapterMode: AdapterModeSchema,
  circuitArtifactsDir: z.string().min(1),
  artifactsBaseUrl: z
    .string()
    .default("")
    .refine(
      (value) => value === "" || /^https?:\/\//i.test(value),
      "zk.artifacts_base_url must be a valid http:// or https:// URL when set",
    ),
  circuitDepth: z.number().int().min(2).max(32),
  claimSigningSecret: z.string(),
  setupEntropy: z.string(),
});

const SchedulerSchema = z.object({
  secret: z.string().default(""),
});

const TaxSchema = z.object({
  estimatorEnabledDefault: z.boolean().default(false),
});

const RemindersSchema = z.object({
  defaultDelayDays: z.number().int().min(0).max(90).default(7),
  defaultMaxReminders: z.number().int().min(1).max(10).default(3),
});

const DatabaseDriverSchema = z.enum(["postgres", "pglite"]);
export type DatabaseDriver = z.infer<typeof DatabaseDriverSchema>;

const DatabaseSslSchema = z.enum(["disable", "require", "no-verify"]);
export type DatabaseSslMode = z.infer<typeof DatabaseSslSchema>;

const DatabaseBaseSchema = z.object({
  driver: DatabaseDriverSchema.default("pglite"),
  url: z.string().default(""),
  pgliteDataDir: z.string().min(1).default(".data/pglite"),
  ssl: DatabaseSslSchema.default("disable"),
  maxConnections: z.number().int().min(1).max(50).default(10),
});

const DatabaseSchema = DatabaseBaseSchema.superRefine((value, context) => {
  if (value.driver !== "postgres") return;
  const rawUrl = value.url.trim();
  if (rawUrl === "") {
    context.addIssue({
      code: "custom",
      path: ["url"],
      message: "database.url is required when database.driver=postgres (set DATABASE_URL)",
    });
    return;
  }
  if (!/^postgres(?:ql)?:\/\//i.test(rawUrl)) {
    context.addIssue({
      code: "custom",
      path: ["url"],
      message: "database.url must be a postgres:// or postgresql:// connection string",
    });
    return;
  }
  try {
    new URL(rawUrl);
  } catch {
    context.addIssue({
      code: "custom",
      path: ["url"],
      message: "database.url must be a valid PostgreSQL connection URL",
    });
  }
});

function isSandboxFystackHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "api.fystack.io" || host.includes("production") || host.includes(".prod")) {
    return false;
  }
  return host.includes("sandbox");
}

const FystackEnvironmentSchema = z.literal("sandbox", {
  message: "Fystack environment must be sandbox on Stellar Testnet",
});

const FystackSchema = z
  .object({
    adapterMode: AdapterModeSchema,
    environment: FystackEnvironmentSchema,
    apiUrl: z.string().url(),
    apiKey: z.string(),
    apiSecret: z.string(),
    workspaceId: z.string(),
    walletId: z.string(),
    usdcAssetId: z.string(),
    xlmAssetId: z.string(),
  })
  .superRefine((value, context) => {
    let hostname: string;
    try {
      hostname = new URL(value.apiUrl).hostname;
    } catch {
      context.addIssue({
        code: "custom",
        path: ["api_url"],
        message: "Fystack API URL must be a valid Sandbox URL",
      });
      return;
    }
    if (!isSandboxFystackHost(hostname)) {
      context.addIssue({
        code: "custom",
        path: ["api_url"],
        message:
          "Fystack API URL must target the Sandbox host (production hosts such as api.fystack.io are rejected)",
      });
    }
    if (value.adapterMode === "live") {
      const required: Array<[keyof typeof value, string]> = [
        ["apiKey", "fystack.api_key"],
        ["apiSecret", "fystack.api_secret"],
        ["workspaceId", "fystack.workspace_id"],
        ["usdcAssetId", "fystack.usdc_asset_id"],
        ["xlmAssetId", "fystack.xlm_asset_id"],
      ];
      for (const [field, label] of required) {
        if (String(value[field] ?? "").trim() === "") {
          context.addIssue({
            code: "custom",
            path: [field],
            message: `Fystack live mode requires ${label} (Sandbox credentials and Stellar Testnet asset IDs)`,
          });
        }
      }
    }
  });

export const ConfigSchema = z.object({
  app: AppSchema,
  ai: AiSchema,
  stellar: StellarSchema,
  reflector: ReflectorSchema,
  trustlessWork: TrustlessWorkSchema,
  passkey: PasskeySchema,
  email: EmailSchema.default({
    adapterMode: "stub",
    resendApiKey: "",
    fromEmail: "payroll@confide.test",
    fromName: "Confide Payroll",
  }),
  zk: ZkSchema,
  fystack: FystackSchema,
  scheduler: SchedulerSchema.default({ secret: "" }),
  tax: TaxSchema.default({ estimatorEnabledDefault: false }),
  reminders: RemindersSchema.default({ defaultDelayDays: 7, defaultMaxReminders: 3 }),
  database: DatabaseSchema.default({
    driver: "pglite",
    url: "",
    pgliteDataDir: ".data/pglite",
    ssl: "disable",
    maxConnections: 10,
  }),
});

export type AppConfig = z.infer<typeof ConfigSchema>;

type IniDocument = Record<string, Record<string, string>>;

function parseIni(content: string): IniDocument {
  const sections: IniDocument = {};
  let currentSection = "app";
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith(";")) continue;
    if (line.startsWith("[") && line.endsWith("]")) {
      currentSection = line.slice(1, -1).trim();
      if (!sections[currentSection]) sections[currentSection] = {};
      continue;
    }
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    const value = line.slice(eq + 1).trim();
    const section = sections[currentSection] ?? {};
    section[key] = value;
    sections[currentSection] = section;
  }
  return sections;
}

function findEnvIniPath(): string | null {
  const explicit = process.env.ENV_INI_PATH;
  if (explicit && fs.existsSync(explicit)) return explicit;
  const candidates = [
    path.resolve(process.cwd(), "env.ini"),
    path.resolve(process.cwd(), "../../env.ini"),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? null;
}

function optionalNumber(value: string | undefined): number | undefined {
  if (value === undefined || value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function firstNonEmpty(...values: Array<string | undefined>): string {
  return values.find((value): value is string => typeof value === "string" && value.trim() !== "")?.trim() ?? "";
}

function normalizeAiProvider(value: string): string {
  const normalized = value.trim().toLowerCase();
  if (normalized === "openai" || normalized === "openai_compatible") return "openai-compatible";
  return normalized;
}

function normalizeAiApiStyle(value: string): string {
  const normalized = value.trim().toLowerCase();
  if (normalized === "chat_completions" || normalized === "chat-completions") return "chat";
  return normalized;
}

export function buildConfig(): AppConfig {
  const iniPath = findEnvIniPath();
  const ini = iniPath ? parseIni(fs.readFileSync(iniPath, "utf8")) : {};
  const get = (section: string, key: string, fallback = ""): string =>
    ini[section]?.[key] ?? fallback;
  const env = (name: string, fallback: string): string => process.env[name] ?? fallback;

  const appDataDir = env("DATA_DIR", get("app", "data_dir", ".data"));
  const databaseUrl = firstNonEmpty(
    env("DATABASE_URL", ""),
    get("database", "url", ""),
  );
  const configuredDriver = firstNonEmpty(
    env("DATABASE_DRIVER", ""),
    get("database", "driver", ""),
  ).toLowerCase();
  const databaseDriver = configuredDriver || (databaseUrl !== "" ? "postgres" : "pglite");
  const configuredSsl = firstNonEmpty(
    env("DATABASE_SSL", ""),
    get("database", "ssl", ""),
  ).toLowerCase();
  const defaultSsl = (() => {
    if (databaseDriver !== "postgres" || databaseUrl === "") return "disable";
    try {
      const hostname = new URL(databaseUrl).hostname.toLowerCase();
      if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") {
        return "disable";
      }
      return "require";
    } catch {
      return "require";
    }
  })();
  const pgliteDataDir = firstNonEmpty(
    env("DATABASE_PGLITE_DATA_DIR", ""),
    get("database", "pglite_data_dir", ""),
    path.join(appDataDir, "pglite"),
  );

  const raw = {
    app: {
      baseUrl: env("APP_BASE_URL", get("app", "base_url", "http://localhost:3100")),
      dataDir: appDataDir,
      sessionSecret: firstNonEmpty(
        env("APP_SESSION_SECRET", ""),
        get("app", "session_secret", ""),
      ),
    },
    ai: {
      provider: normalizeAiProvider(env("AI_PROVIDER", get("ai", "provider", "stub"))),
      baseUrl: firstNonEmpty(
        process.env.AI_BASE_URL,
        process.env.OPENAI_BASE_URL,
        get("ai", "base_url"),
        get("ai", "openai_base_url"),
        "https://api.openai.com/v1",
      ),
      apiKey: firstNonEmpty(
        process.env.AI_API_KEY,
        process.env.OPENAI_API_KEY,
        get("ai", "api_key"),
        get("ai", "openai_api_key"),
      ),
      model: firstNonEmpty(
        process.env.AI_MODEL,
        process.env.AI_OPENAI_MODEL,
        get("ai", "model"),
        get("ai", "openai_model"),
        "gpt-4o-mini",
      ),
      apiStyle: normalizeAiApiStyle(
        firstNonEmpty(process.env.AI_API_STYLE, get("ai", "api_style"), "chat"),
      ),
      policyCapUsd:
        optionalNumber(process.env.AI_POLICY_CAP_USD) ??
        optionalNumber(get("ai", "policy_cap_usd")) ??
        10000,
    },
    stellar: {
      network: env("STELLAR_NETWORK", get("stellar", "network", "testnet")),
      rpcUrl: env("STELLAR_RPC_URL", get("stellar", "rpc_url", TESTNET_RPC_URL)),
      networkPassphrase: env(
        "STELLAR_NETWORK_PASSPHRASE",
        get("stellar", "network_passphrase", TESTNET_PASSPHRASE),
      ),
      horizonUrl: env(
        "STELLAR_HORIZON_URL",
        get("stellar", "horizon_url", TESTNET_HORIZON_URL),
      ),
      verifierContractId: env(
        "STELLAR_VERIFIER_CONTRACT_ID",
        get("stellar", "verifier_contract_id", ""),
      ),
      escrowContractId: env(
        "STELLAR_ESCROW_CONTRACT_ID",
        get("stellar", "escrow_contract_id", ""),
      ),
      escrowDeployTxHash: env(
        "STELLAR_ESCROW_DEPLOY_TX_HASH",
        get("stellar", "escrow_deploy_tx_hash", ""),
      ),
      usdcAssetIssuer: env(
        "STELLAR_USDC_ASSET_ISSUER",
        get("stellar", "usdc_asset_issuer", "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"),
      ),
      deployerIdentity: env(
        "STELLAR_DEPLOYER_IDENTITY",
        get("stellar", "deployer_identity", "employer"),
      ),
      deployerPublicKey: env(
        "STELLAR_DEPLOYER_PUBLIC_KEY",
        get("stellar", "deployer_public_key", ""),
      ),
      deployerSecretKey: env(
        "STELLAR_DEPLOYER_SECRET_KEY",
        get("stellar", "deployer_secret_key", ""),
      ),
      adapterMode: env("STELLAR_ADAPTER_MODE", get("stellar", "adapter_mode", "stub")),
    },
    reflector: {
      adapterMode: env("REFLECTOR_ADAPTER_MODE", get("reflector", "adapter_mode", "stub")),
      contractId: env("REFLECTOR_CONTRACT_ID", get("reflector", "contract_id", "")),
      maxAgeSeconds:
        optionalNumber(process.env.REFLECTOR_MAX_AGE_SECONDS) ??
        optionalNumber(get("reflector", "max_age_seconds")) ??
        300,
    },
    trustlessWork: {
      adapterMode: env(
        "TRUSTLESS_WORK_ADAPTER_MODE",
        get("trustless_work", "adapter_mode", "stub"),
      ),
      apiUrl: env(
        "TRUSTLESS_WORK_API_URL",
        get("trustless_work", "api_url", "https://beta.api.trustlesswork.com"),
      ),
      apiKey: env("TRUSTLESS_WORK_API_KEY", get("trustless_work", "api_key", "")),
      escrowFactory: env(
        "TRUSTLESS_WORK_ESCROW_FACTORY",
        get("trustless_work", "escrow_factory", ""),
      ),
    },
    passkey: {
      adapterMode: env("PASSKEY_ADAPTER_MODE", get("passkey", "adapter_mode", "stub")),
      walletWasmHash: env("PASSKEY_WALLET_WASM_HASH", get("passkey", "wallet_wasm_hash", "")),
      relayerBaseUrl: env(
        "PASSKEY_RELAYER_BASE_URL",
        get("passkey", "relayer_base_url", ""),
      ),
      relayerApiKey: env(
        "PASSKEY_RELAYER_API_KEY",
        get("passkey", "relayer_api_key", ""),
      ),
    },
    email: {
      adapterMode: env("EMAIL_ADAPTER_MODE", get("email", "adapter_mode", "stub")),
      resendApiKey: firstNonEmpty(
        env("EMAIL_RESEND_API_KEY", ""),
        env("RESEND_API_KEY", ""),
        get("email", "resend_api_key", ""),
      ),
      fromEmail: firstNonEmpty(
        env("EMAIL_FROM_EMAIL", ""),
        get("email", "from_email", ""),
        "payroll@confide.test",
      ),
      fromName: firstNonEmpty(
        env("EMAIL_FROM_NAME", ""),
        get("email", "from_name", ""),
        "Confide Payroll",
      ),
    },
    zk: {
      adapterMode: env("ZK_ADAPTER_MODE", get("zk", "adapter_mode", "stub")),
      circuitArtifactsDir: env(
        "ZK_CIRCUIT_ARTIFACTS_DIR",
        get("zk", "circuit_artifacts_dir", "circom/build"),
      ),
      artifactsBaseUrl: firstNonEmpty(
        env("ZK_ARTIFACTS_BASE_URL", ""),
        get("zk", "artifacts_base_url", ""),
      ).replace(/\/+$/, ""),
      circuitDepth:
        optionalNumber(process.env.ZK_CIRCUIT_DEPTH) ??
        optionalNumber(get("zk", "circuit_depth")) ??
        20,
      claimSigningSecret: env(
        "ZK_CLAIM_SIGNING_SECRET",
        get("zk", "claim_signing_secret", ""),
      ),
      setupEntropy: env("ZK_SETUP_ENTROPY", get("zk", "setup_entropy", "")),
    },
    fystack: {
      adapterMode: env("FYSTACK_ADAPTER_MODE", get("fystack", "adapter_mode", "stub")),
      environment: env("FYSTACK_ENVIRONMENT", get("fystack", "environment", "sandbox"))
        .trim()
        .toLowerCase(),
      apiUrl: env("FYSTACK_API_URL", get("fystack", "api_url", FYSTACK_SANDBOX_API_URL)),
      apiKey: env("FYSTACK_API_KEY", get("fystack", "api_key", "")),
      apiSecret: env("FYSTACK_API_SECRET", get("fystack", "api_secret", "")),
      workspaceId: env("FYSTACK_WORKSPACE_ID", get("fystack", "workspace_id", "")),
      walletId: env("FYSTACK_WALLET_ID", get("fystack", "wallet_id", "")),
      usdcAssetId: env("FYSTACK_USDC_ASSET_ID", get("fystack", "usdc_asset_id", "")),
      xlmAssetId: env("FYSTACK_XLM_ASSET_ID", get("fystack", "xlm_asset_id", "")),
    },
    scheduler: {
      secret: firstNonEmpty(
        env("SCHEDULER_SECRET", ""),
        get("scheduler", "secret", ""),
      ),
    },
    tax: {
      estimatorEnabledDefault: (() => {
        const raw = firstNonEmpty(
          env("TAX_ESTIMATOR_ENABLED_DEFAULT", ""),
          get("tax", "estimator_enabled_default", ""),
        ).toLowerCase();
        return raw === "true" || raw === "1" || raw === "yes";
      })(),
    },
    reminders: {
      defaultDelayDays:
        optionalNumber(process.env.REMINDER_DELAY_DAYS) ??
        optionalNumber(get("reminders", "default_delay_days")) ??
        7,
      defaultMaxReminders:
        optionalNumber(process.env.REMINDER_MAX_REMINDERS) ??
        optionalNumber(get("reminders", "default_max_reminders")) ??
        3,
    },
    database: {
      driver: databaseDriver,
      url: databaseUrl,
      pgliteDataDir,
      ssl: configuredSsl || defaultSsl,
      maxConnections:
        optionalNumber(process.env.DATABASE_MAX_CONNECTIONS) ??
        optionalNumber(get("database", "max_connections")) ??
        10,
    },
  };

  const result = ConfigSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`Invalid configuration: ${result.error.message}`);
  }
  return result.data;
}

declare global {
  var __payrollConfig: AppConfig | undefined;
}

export function getConfig(): AppConfig {
  if (!globalThis.__payrollConfig) {
    globalThis.__payrollConfig = buildConfig();
  }
  return globalThis.__payrollConfig;
}

export function getDataDir(): string {
  const configured = getConfig().app.dataDir;
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(process.cwd(), configured);
}

export function getCircuitArtifactsDir(): string {
  const configured = getConfig().zk.circuitArtifactsDir;
  const candidates = [
    path.isAbsolute(configured) ? configured : path.resolve(process.cwd(), configured),
    path.isAbsolute(configured) ? configured : path.resolve(process.cwd(), "../../", configured),
  ];
  const existing = candidates.find((dir) => fs.existsSync(dir));
  return existing ?? path.resolve(process.cwd(), configured);
}
