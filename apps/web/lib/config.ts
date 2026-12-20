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

const EmailProviderSchema = z.enum(["resend", "gmail"]);

const SmtpTimeoutSchema = z
  .string()
  .min(1)
  .default("30s")
  .refine(
    (value) => /^\d+(?:\.\d+)?\s*(?:ms|s|m)?$/i.test(value.trim()),
    "GMAIL_SMTP_TIMEOUT must be a duration such as 30s, 500ms, or 2m",
  );

const EmailSchema = z
  .object({
    adapterMode: AdapterModeSchema.default("stub"),
    provider: EmailProviderSchema.default("resend"),
    resendApiKey: z.string().default(""),
    fromEmail: z.string().default("payroll@confide.test"),
    fromName: z.string().min(1).default("Confide Payroll"),
    gmailUsername: z.string().default(""),
    gmailAppPassword: z.string().default(""),
    gmailFromName: z.string().default(""),
    gmailSmtpTimeout: SmtpTimeoutSchema,
  })
  .superRefine((value, context) => {
    if (value.adapterMode !== "live") return;
    if (value.provider === "gmail") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.gmailUsername.trim())) {
        context.addIssue({
          code: "custom",
          path: ["gmailUsername"],
          message: "Email live mode with provider=gmail requires a valid GMAIL_USERNAME address",
        });
      }
      if (value.gmailAppPassword.trim() === "") {
        context.addIssue({
          code: "custom",
          path: ["gmailAppPassword"],
          message: "Email live mode with provider=gmail requires GMAIL_APP_PASSWORD",
        });
      }
      return;
    }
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
    provider: "resend",
    resendApiKey: "",
    fromEmail: "payroll@confide.test",
    fromName: "Confide Payroll",
    gmailUsername: "",
    gmailAppPassword: "",
    gmailFromName: "",
    gmailSmtpTimeout: "30s",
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

function parseEnvFile(content: string): Record<string, string> {
  const result: Record<string, string> = {};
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

function findEnvFilePath(): string | null {
  const explicit = process.env.ENV_FILE_PATH?.trim();
  if (explicit && fs.existsSync(explicit)) return explicit;
  const candidates = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "../.env"),
    path.resolve(process.cwd(), "../../.env"),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? null;
}

function loadEnvFile(): void {
  const envPath = findEnvFilePath();
  if (!envPath) return;
  const parsed = parseEnvFile(fs.readFileSync(envPath, "utf8"));
  for (const [key, value] of Object.entries(parsed)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnvFile();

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
  const appDataDir = firstNonEmpty(process.env.DATA_DIR, ".data");
  const databaseUrl = firstNonEmpty(process.env.DATABASE_URL);
  const configuredDriver = firstNonEmpty(process.env.DATABASE_DRIVER).toLowerCase();
  const databaseDriver = configuredDriver || (databaseUrl !== "" ? "postgres" : "pglite");
  const configuredSsl = firstNonEmpty(process.env.DATABASE_SSL).toLowerCase();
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
    process.env.DATABASE_PGLITE_DATA_DIR,
    path.join(appDataDir, "pglite"),
  );

  const raw = {
    app: {
      baseUrl: firstNonEmpty(process.env.APP_BASE_URL, "http://localhost:3100"),
      dataDir: appDataDir,
      sessionSecret: firstNonEmpty(process.env.APP_SESSION_SECRET),
    },
    ai: {
      provider: normalizeAiProvider(firstNonEmpty(process.env.AI_PROVIDER, "stub")),
      baseUrl: firstNonEmpty(
        process.env.AI_BASE_URL,
        process.env.OPENAI_BASE_URL,
        "https://api.openai.com/v1",
      ),
      apiKey: firstNonEmpty(process.env.AI_API_KEY, process.env.OPENAI_API_KEY),
      model: firstNonEmpty(
        process.env.AI_MODEL,
        process.env.AI_OPENAI_MODEL,
        "gpt-4o-mini",
      ),
      apiStyle: normalizeAiApiStyle(
        firstNonEmpty(process.env.AI_API_STYLE, "chat"),
      ),
      policyCapUsd: optionalNumber(process.env.AI_POLICY_CAP_USD) ?? 10000,
    },
    stellar: {
      network: firstNonEmpty(process.env.STELLAR_NETWORK, "testnet"),
      rpcUrl: firstNonEmpty(process.env.STELLAR_RPC_URL, TESTNET_RPC_URL),
      networkPassphrase: firstNonEmpty(
        process.env.STELLAR_NETWORK_PASSPHRASE,
        TESTNET_PASSPHRASE,
      ),
      horizonUrl: firstNonEmpty(process.env.STELLAR_HORIZON_URL, TESTNET_HORIZON_URL),
      verifierContractId: firstNonEmpty(process.env.STELLAR_VERIFIER_CONTRACT_ID),
      escrowContractId: firstNonEmpty(process.env.STELLAR_ESCROW_CONTRACT_ID),
      escrowDeployTxHash: firstNonEmpty(process.env.STELLAR_ESCROW_DEPLOY_TX_HASH),
      usdcAssetIssuer: firstNonEmpty(
        process.env.STELLAR_USDC_ASSET_ISSUER,
        "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
      ),
      deployerIdentity: firstNonEmpty(
        process.env.STELLAR_DEPLOYER_IDENTITY,
        "employer",
      ),
      deployerPublicKey: firstNonEmpty(process.env.STELLAR_DEPLOYER_PUBLIC_KEY),
      deployerSecretKey: firstNonEmpty(process.env.STELLAR_DEPLOYER_SECRET_KEY),
      adapterMode: firstNonEmpty(process.env.STELLAR_ADAPTER_MODE, "stub"),
    },
    reflector: {
      adapterMode: firstNonEmpty(process.env.REFLECTOR_ADAPTER_MODE, "stub"),
      contractId: firstNonEmpty(process.env.REFLECTOR_CONTRACT_ID),
      maxAgeSeconds: optionalNumber(process.env.REFLECTOR_MAX_AGE_SECONDS) ?? 300,
    },
    trustlessWork: {
      adapterMode: firstNonEmpty(process.env.TRUSTLESS_WORK_ADAPTER_MODE, "stub"),
      apiUrl: firstNonEmpty(
        process.env.TRUSTLESS_WORK_API_URL,
        "https://beta.api.trustlesswork.com",
      ),
      apiKey: firstNonEmpty(process.env.TRUSTLESS_WORK_API_KEY),
      escrowFactory: firstNonEmpty(process.env.TRUSTLESS_WORK_ESCROW_FACTORY),
    },
    passkey: {
      adapterMode: firstNonEmpty(process.env.PASSKEY_ADAPTER_MODE, "stub"),
      walletWasmHash: firstNonEmpty(process.env.PASSKEY_WALLET_WASM_HASH),
      relayerBaseUrl: firstNonEmpty(process.env.PASSKEY_RELAYER_BASE_URL),
      relayerApiKey: firstNonEmpty(process.env.PASSKEY_RELAYER_API_KEY),
    },
    email: (() => {
      const provider = firstNonEmpty(process.env.EMAIL_PROVIDER, "resend").toLowerCase();
      const gmailUsername = firstNonEmpty(process.env.GMAIL_USERNAME);
      const gmailFromName = firstNonEmpty(process.env.GMAIL_FROM_NAME);
      const configuredFromName = firstNonEmpty(
        process.env.EMAIL_FROM_NAME,
        "Confide Payroll",
      );
      const isGmail = provider === "gmail";
      return {
        adapterMode: firstNonEmpty(process.env.EMAIL_ADAPTER_MODE, "stub"),
        provider,
        resendApiKey: firstNonEmpty(
          process.env.EMAIL_RESEND_API_KEY,
          process.env.RESEND_API_KEY,
        ),
        fromEmail: isGmail
          ? firstNonEmpty(gmailUsername, process.env.EMAIL_FROM_EMAIL, "payroll@confide.test")
          : firstNonEmpty(process.env.EMAIL_FROM_EMAIL, "payroll@confide.test"),
        fromName: isGmail
          ? firstNonEmpty(gmailFromName, configuredFromName)
          : configuredFromName,
        gmailUsername,
        gmailAppPassword: firstNonEmpty(process.env.GMAIL_APP_PASSWORD),
        gmailFromName,
        gmailSmtpTimeout: firstNonEmpty(process.env.GMAIL_SMTP_TIMEOUT, "30s"),
      };
    })(),
    zk: {
      adapterMode: firstNonEmpty(process.env.ZK_ADAPTER_MODE, "stub"),
      circuitArtifactsDir: firstNonEmpty(
        process.env.ZK_CIRCUIT_ARTIFACTS_DIR,
        "circom/build",
      ),
      artifactsBaseUrl: firstNonEmpty(process.env.ZK_ARTIFACTS_BASE_URL).replace(/\/+$/, ""),
      circuitDepth: optionalNumber(process.env.ZK_CIRCUIT_DEPTH) ?? 20,
      claimSigningSecret: firstNonEmpty(process.env.ZK_CLAIM_SIGNING_SECRET),
      setupEntropy: firstNonEmpty(process.env.ZK_SETUP_ENTROPY),
    },
    fystack: {
      adapterMode: firstNonEmpty(process.env.FYSTACK_ADAPTER_MODE, "stub"),
      environment: firstNonEmpty(
        process.env.FYSTACK_ENVIRONMENT,
        "sandbox",
      )
        .trim()
        .toLowerCase(),
      apiUrl: firstNonEmpty(process.env.FYSTACK_API_URL, FYSTACK_SANDBOX_API_URL),
      apiKey: firstNonEmpty(process.env.FYSTACK_API_KEY),
      apiSecret: firstNonEmpty(process.env.FYSTACK_API_SECRET),
      workspaceId: firstNonEmpty(process.env.FYSTACK_WORKSPACE_ID),
      walletId: firstNonEmpty(process.env.FYSTACK_WALLET_ID),
      usdcAssetId: firstNonEmpty(process.env.FYSTACK_USDC_ASSET_ID),
      xlmAssetId: firstNonEmpty(process.env.FYSTACK_XLM_ASSET_ID),
    },
    scheduler: {
      secret: firstNonEmpty(process.env.SCHEDULER_SECRET),
    },
    tax: {
      estimatorEnabledDefault: (() => {
        const rawValue = firstNonEmpty(process.env.TAX_ESTIMATOR_ENABLED_DEFAULT).toLowerCase();
        return rawValue === "true" || rawValue === "1" || rawValue === "yes";
      })(),
    },
    reminders: {
      defaultDelayDays: optionalNumber(process.env.REMINDER_DELAY_DAYS) ?? 7,
      defaultMaxReminders: optionalNumber(process.env.REMINDER_MAX_REMINDERS) ?? 3,
    },
    database: {
      driver: databaseDriver,
      url: databaseUrl,
      pgliteDataDir,
      ssl: configuredSsl || defaultSsl,
      maxConnections: optionalNumber(process.env.DATABASE_MAX_CONNECTIONS) ?? 10,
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
