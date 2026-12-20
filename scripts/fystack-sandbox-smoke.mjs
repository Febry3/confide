#!/usr/bin/env node
/**
 * Optional live Fystack Sandbox smoke test for Stellar Testnet MPC treasury readiness.
 *
 * Guardrails:
 * - Only runs against Fystack Sandbox (`environment=sandbox`, sandbox host).
 * - Refuses production environment values or production hosts before any network call.
 * - Fails clearly when Sandbox credentials are absent.
 * - Does not run as part of CI or the Playwright offline suite.
 *
 * Usage:
 *   pnpm fystack:smoke                 # look up an existing MPC wallet and inspect balances
 *   pnpm fystack:smoke --create        # create an MPC wallet if none exists in the Sandbox workspace
 *   pnpm fystack:smoke --wallet-id=<id>
 *   pnpm fystack:smoke --json
 */

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const SANDBOX_DEFAULT_API_URL = "https://api.enterprise-sandbox.fystack.io/api/v1";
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
      value = value.slice(1, -1);
    } else {
      const commentIndex = value.search(/\s#/);
      if (commentIndex >= 0) value = value.slice(0, commentIndex).trim();
    }
    result[key] = value;
  }
  return result;
}

function loadEnvFile() {
  const explicit = process.env.ENV_FILE_PATH?.trim();
  const candidates = explicit
    ? [explicit]
    : [
        path.resolve(process.cwd(), ".env"),
        path.resolve(process.cwd(), "../.env"),
        path.resolve(process.cwd(), "../../.env"),
      ];
  const existing = candidates.find((candidate) => fs.existsSync(candidate));
  return existing ? parseEnvFile(fs.readFileSync(existing, "utf8")) : {};
}

function firstNonEmpty(...values) {
  return (
    values.find((value) => typeof value === "string" && value.trim() !== "")?.trim() ?? ""
  );
}

function fail(message, details = []) {
  console.error(`[fystack-smoke] ERROR: ${message}`);
  for (const detail of details) console.error(`  - ${detail}`);
  process.exit(1);
}

function assertSandboxGuard(environment, apiUrl) {
  if (environment.trim().toLowerCase() !== "sandbox") {
    fail("Fystack smoke test only allows environment=sandbox (Stellar Testnet).", [
      `Received environment: ${environment || "(empty)"}`,
      "Set FYSTACK_ENVIRONMENT=sandbox in .env or the environment.",
    ]);
  }
  let hostname;
  try {
    hostname = new URL(apiUrl).hostname.toLowerCase();
  } catch {
    fail("Fystack Sandbox API URL is not a valid URL.", [`Received api_url: ${apiUrl}`]);
  }
  if (
    hostname === "api.fystack.io" ||
    hostname.includes("production") ||
    hostname.includes(".prod") ||
    !hostname.includes("sandbox")
  ) {
    fail("Fystack smoke test refuses non-Sandbox hosts (production is never allowed).", [
      `Received api_url host: ${hostname}`,
      `Use ${SANDBOX_DEFAULT_API_URL} as FYSTACK_API_URL.`,
    ]);
  }
}

function usage() {
  console.log("Usage: pnpm fystack:smoke [--create] [--wallet-id=<uuid>] [--json]");
}

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  usage();
  process.exit(0);
}
const shouldCreate = args.includes("--create");
const jsonOutput = args.includes("--json");
const walletIdArg = args.find((arg) => arg.startsWith("--wallet-id="))?.slice("--wallet-id=".length) ?? "";

const envFile = loadEnvFile();
const get = (key, fallback = "") => {
  const envKey = `FYSTACK_${key.toUpperCase()}`;
  return firstNonEmpty(process.env[envKey], envFile[envKey], fallback);
};

const environment = get("environment", "sandbox").toLowerCase();
const apiUrl = get("api_url", SANDBOX_DEFAULT_API_URL);
assertSandboxGuard(environment, apiUrl);

const apiKey = get("api_key");
const apiSecret = get("api_secret");
const workspaceId = get("workspace_id");
const configuredWalletId = walletIdArg || get("wallet_id");
const usdcAssetId = get("usdc_asset_id");
const xlmAssetId = get("xlm_asset_id");

const missing = [];
if (!apiKey) missing.push("FYSTACK_API_KEY (fystack.api_key)");
if (!apiSecret) missing.push("FYSTACK_API_SECRET (fystack.api_secret)");
if (!workspaceId) missing.push("FYSTACK_WORKSPACE_ID (fystack.workspace_id)");
if (missing.length > 0) {
  fail("Missing Fystack Sandbox credentials. Live smoke test skipped without touching the network.", [
    ...missing.map((item) => `Set ${item} in gitignored .env or the process environment.`),
    "Create a free Sandbox API key at https://enterprise-sandbox.fystack.io/.",
  ]);
}

const require = createRequire(path.join(rootDir, "apps/web/package.json"));
const { FystackSDK, Environment, WalletType, WalletPurpose, computeHMAC } = require("@fystack/sdk");

const sdk = new FystackSDK({
  credentials: { apiKey, apiSecret },
  workspaceId,
  environment: Environment.Sandbox,
  debug: false,
});

async function fetchBalances(walletId) {
  const baseUrl = apiUrl.replace(/\/$/, "");
  const url = `${baseUrl}/wallets/${encodeURIComponent(walletId)}/balances`;
  const timestamp = String(Math.floor(Date.now() / 1000));
  const requestPath = new URL(url).pathname;
  const signature = await computeHMAC(apiSecret, {
    method: "GET",
    path: requestPath,
    timestamp,
    body: "",
  });
  const response = await fetch(url, {
    method: "GET",
    headers: {
      "ACCESS-API-KEY": apiKey,
      "ACCESS-TIMESTAMP": timestamp,
      "ACCESS-SIGN": btoa(signature),
    },
  });
  if (!response.ok) {
    throw new Error(`Fystack wallet balances request failed (${response.status}): ${await response.text()}`);
  }
  const body = await response.json();
  return Array.isArray(body?.data) ? body.data : [];
}

function findAsset(assets, assetId, symbol) {
  return assets.find((entry) => {
    const id = entry?.asset_id ?? entry?.asset?.id ?? entry?.id;
    const entrySymbol = (entry?.asset?.symbol ?? entry?.symbol ?? "").toUpperCase();
    return (assetId && id === assetId) || entrySymbol === symbol;
  });
}

function findBalance(balances, assetId, symbol) {
  return balances.find(
    (entry) =>
      (assetId && entry.asset_id === assetId) ||
      String(entry.symbol ?? "").toUpperCase() === symbol,
  );
}

function formatStellarAddress(assets) {
  const addresses = assets
    .map((entry) => entry?.deposit_address)
    .filter((address) => typeof address === "string" && /^G[A-Z2-7]{55}$/.test(address));
  return addresses[0] ?? null;
}

try {
  let walletId = configuredWalletId;
  let walletLookup = "configured-wallet-id";
  if (!walletId) {
    const wallets = await sdk.getWallets();
    const existingMpc =
      wallets.find((wallet) => String(wallet.name ?? "").includes("Compliance Payroll MPC Treasury")) ??
      wallets.find((wallet) => String(wallet.wallet_type ?? "") === "mpc");
    if (existingMpc) {
      walletId = existingMpc.id;
      walletLookup = "workspace-mpc-lookup";
    } else if (shouldCreate) {
      const created = await sdk.createWallet({
        name: "Compliance Payroll MPC Treasury",
        walletType: WalletType.MPC,
        walletPurpose: WalletPurpose.General,
      });
      if (String(created.status) === "error") {
        throw new Error("Fystack Sandbox returned wallet creation status=error");
      }
      walletId = created.wallet_id;
      walletLookup = "created-mpc-wallet";
    } else {
      fail("No MPC wallet found in the Fystack Sandbox workspace.", [
        "Set FYSTACK_WALLET_ID (fystack.wallet_id) in .env, or rerun `pnpm fystack:smoke --create` to provision one in Sandbox.",
      ]);
    }
  }

  const rawAssets = await sdk.getWalletAssets(walletId);
  const assets = Array.isArray(rawAssets) ? rawAssets : [];
  let balances = [];
  try {
    balances = await fetchBalances(walletId);
  } catch (error) {
    console.warn(
      `[fystack-smoke] WARN: could not query /balances (${error instanceof Error ? error.message : "unknown error"}); falling back to /assets fields.`,
    );
  }

  const xlmAsset = findAsset(assets, xlmAssetId, "XLM");
  const usdcAsset = findAsset(assets, usdcAssetId, "USDC");
  const xlmBalance = findBalance(balances, xlmAssetId, "XLM");
  const usdcBalance = findBalance(balances, usdcAssetId, "USDC");
  const stellarAddress = formatStellarAddress(assets);
  if (!stellarAddress) {
    throw new Error(
      "Fystack Sandbox wallet did not expose a Stellar Testnet G... deposit address. Confirm Stellar Testnet is enabled for the wallet/assets.",
    );
  }

  const evidence = {
    checkedAt: new Date().toISOString(),
    environment: "sandbox",
    fystackSdkEnvironment: Environment.Sandbox,
    network: "testnet",
    apiUrl,
    workspaceId,
    walletId,
    walletLookup,
    walletName: assets[0]?.asset?.name ?? null,
    stellarAddress,
    xlmBalance: String(xlmBalance?.balance ?? xlmAsset?.balance ?? "0"),
    xlmBalanceStroopsSource: "fystack-sandbox-decimal",
    usdcBalance: String(usdcBalance?.balance ?? usdcAsset?.balance ?? "0"),
    usdcTrustlineActive: Boolean(usdcBalance || usdcAsset),
    assetIds: {
      xlm: xlmAssetId || xlmAsset?.asset_id || xlmAsset?.asset?.id || null,
      usdc: usdcAssetId || usdcAsset?.asset_id || usdcAsset?.asset?.id || null,
    },
  };

  if (jsonOutput) {
    console.log(JSON.stringify(evidence, null, 2));
  } else {
    console.log("[fystack-smoke] Fystack Sandbox / Stellar Testnet smoke check passed");
    console.log(`  Environment:       sandbox (SDK Environment.Sandbox)`);
    console.log(`  Wallet lookup:     ${walletLookup}`);
    console.log(`  Wallet ID:         ${walletId}`);
    console.log(`  Stellar address:   ${stellarAddress}`);
    console.log(`  XLM balance:       ${evidence.xlmBalance}`);
    console.log(`  USDC balance:      ${evidence.usdcBalance}`);
    console.log(`  USDC trustline:    ${evidence.usdcTrustlineActive ? "active" : "inactive"}`);
    console.log(`  Asset IDs:         XLM=${evidence.assetIds.xlm ?? "unset"}, USDC=${evidence.assetIds.usdc ?? "unset"}`);
    console.log("  Evidence JSON:     rerun with --json to capture machine-readable output.");
  }
} catch (error) {
  fail(error instanceof Error ? error.message : "Fystack Sandbox smoke test failed");
}
