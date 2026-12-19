import { Keypair } from "@stellar/stellar-sdk";
import { z } from "zod";
import { getConfig, FYSTACK_SANDBOX_API_URL } from "../config";
import { parseDecimal, formatStroops } from "../fx/math";
import { readStore, updateStore } from "../store";
import { TreasuryDomainError } from "../fystack/errors";
import {
  StellarAddressSchema,
  TreasuryWalletSummarySchema,
} from "../fystack/schema";
import type { TreasuryWalletSummary } from "../fystack/schema";

export type FystackTreasuryAdapter = {
  name: string;
  getTreasuryWallet(): Promise<TreasuryWalletSummary>;
  provisionTreasuryWallet(): Promise<TreasuryWalletSummary>;
};

export const STUB_MPC_WALLET_ID = "stub-fystack-mpc-wallet-testnet";
export const STUB_MPC_WALLET_CREATED_AT = "2026-01-01T00:00:00.000Z";

function deriveStubStellarAddress(): string {
  return Keypair.fromRawEd25519Seed(Buffer.alloc(32, 0x46)).publicKey();
}

export const STUB_MPC_STELLAR_ADDRESS = deriveStubStellarAddress();

function buildStubSummary(
  wallet: { walletId: string; stellarAddress: string },
  state: {
    xlmBalanceStroops: string;
    usdcBalanceStroops: string;
    usdcTrustlineActive: boolean;
  },
): TreasuryWalletSummary {
  const usdcStroops = BigInt(state.usdcBalanceStroops);
  return TreasuryWalletSummarySchema.parse({
    adapter: "stub-fystack-mpc-treasury",
    walletId: wallet.walletId,
    stellarAddress: wallet.stellarAddress,
    xlmBalanceStroops: state.xlmBalanceStroops,
    usdcBalanceStroops: state.usdcBalanceStroops,
    usdcBalance: formatStroops(usdcStroops),
    usdcTrustlineActive: state.usdcTrustlineActive,
    network: "testnet",
  });
}

export const stubFystackTreasuryAdapter: FystackTreasuryAdapter = {
  name: "stub-fystack-mpc-treasury",
  async getTreasuryWallet() {
    const store = readStore();
    const wallet = store.fystack.wallet;
    if (!wallet) {
      throw new TreasuryDomainError(
        "TREASURY_WALLET_NOT_CONFIGURED",
        "No Fystack MPC Treasury wallet is provisioned yet. Provision a Stellar Testnet MPC wallet to continue.",
        404,
      );
    }
    return buildStubSummary(wallet, store.fystack.stub);
  },
  async provisionTreasuryWallet() {
    const store = readStore();
    if (store.fystack.wallet) {
      return buildStubSummary(store.fystack.wallet, store.fystack.stub);
    }
    const created = {
      walletId: STUB_MPC_WALLET_ID,
      stellarAddress: STUB_MPC_STELLAR_ADDRESS,
      provisionedAt: STUB_MPC_WALLET_CREATED_AT,
    };
    const updated = updateStore((state) => {
      if (!state.fystack.wallet) state.fystack.wallet = created;
    });
    const wallet = updated.fystack.wallet ?? created;
    return buildStubSummary(wallet, updated.fystack.stub);
  },
};

const LiveWalletAssetSchema = z
  .object({
    id: z.string().optional(),
    asset_id: z.string().optional(),
    deposit_address: z.string().optional(),
    balance: z.union([z.string(), z.number()]).optional(),
    available_balance: z.union([z.string(), z.number()]).optional(),
    asset: z
      .object({
        id: z.string().optional(),
        symbol: z.string().optional(),
        decimals: z.number().int().nonnegative().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

const LiveWalletBalanceSchema = z
  .object({
    asset_id: z.string(),
    symbol: z.string(),
    balance: z.union([z.string(), z.number()]),
    available_balance: z.union([z.string(), z.number()]).optional(),
  })
  .passthrough();

type LiveWalletAsset = z.infer<typeof LiveWalletAssetSchema>;
type LiveWalletBalance = z.infer<typeof LiveWalletBalanceSchema>;

function decimalToStroops(value: string | number): bigint {
  const fraction = parseDecimal(typeof value === "number" ? value.toString() : value);
  if (fraction.numerator < 0n) {
    throw new Error(`Fystack balance cannot be negative: ${String(value)}`);
  }
  const scale = 10_000_000n;
  const numerator = fraction.numerator * scale;
  const denominator = fraction.denominator;
  return (numerator + denominator / 2n) / denominator;
}

function assertSandboxLiveOptions(options: {
  environment: string;
  apiUrl: string;
}): void {
  if (options.environment !== "sandbox") {
    throw new Error("Fystack live adapter refuses non-Sandbox environment values");
  }
  let hostname: string;
  try {
    hostname = new URL(options.apiUrl).hostname.toLowerCase();
  } catch {
    throw new Error("Fystack live adapter requires a valid Sandbox API URL");
  }
  if (
    hostname === "api.fystack.io" ||
    hostname.includes("production") ||
    hostname.includes(".prod") ||
    !hostname.includes("sandbox")
  ) {
    throw new Error("Fystack live adapter only supports the Sandbox host (production hosts rejected)");
  }
}

async function fetchLiveWalletBalances(options: {
  apiUrl: string;
  apiKey: string;
  apiSecret: string;
  walletId: string;
}): Promise<LiveWalletBalance[]> {
  const { buildCanonicalString, computeHMAC } = await import("@fystack/sdk");
  void buildCanonicalString;
  const baseUrl = (options.apiUrl || FYSTACK_SANDBOX_API_URL).replace(/\/$/, "");
  const url = `${baseUrl}/wallets/${encodeURIComponent(options.walletId)}/balances`;
  const timestamp = String(Math.floor(Date.now() / 1000));
  const path = new URL(url).pathname;
  const signature = await computeHMAC(options.apiSecret, {
    method: "GET",
    path,
    timestamp,
    body: "",
  });
  const response = await fetch(url, {
    method: "GET",
    headers: {
      "ACCESS-API-KEY": options.apiKey,
      "ACCESS-TIMESTAMP": timestamp,
      "ACCESS-SIGN": btoa(signature),
    },
  });
  if (!response.ok) {
    throw new Error(`Fystack wallet balances request failed (${response.status})`);
  }
  const json: unknown = await response.json();
  const envelope = z
    .object({
      success: z.boolean().optional(),
      data: z.array(LiveWalletBalanceSchema),
    })
    .parse(json);
  return envelope.data;
}

function findAssetEntry(
  assets: LiveWalletAsset[],
  assetId: string,
  symbol: string,
): LiveWalletAsset | undefined {
  return assets.find((entry) => {
    const entryId = entry.asset_id ?? entry.asset?.id ?? entry.id;
    const entrySymbol = entry.asset?.symbol?.toUpperCase();
    return (assetId !== "" && entryId === assetId) || entrySymbol === symbol.toUpperCase();
  });
}

function findBalanceEntry(
  balances: LiveWalletBalance[],
  assetId: string,
  symbol: string,
): LiveWalletBalance | undefined {
  return balances.find(
    (entry) =>
      (assetId !== "" && entry.asset_id === assetId) ||
      entry.symbol.toUpperCase() === symbol.toUpperCase(),
  );
}

function readAssetBalance(entry: LiveWalletAsset | undefined): string | number | undefined {
  return entry?.available_balance ?? entry?.balance;
}

export function createLiveFystackTreasuryAdapter(options: {
  environment: "sandbox";
  apiUrl: string;
  apiKey: string;
  apiSecret: string;
  workspaceId: string;
  walletId: string;
  usdcAssetId: string;
  xlmAssetId: string;
}): FystackTreasuryAdapter {
  assertSandboxLiveOptions(options);

  async function createSdk(): Promise<import("@fystack/sdk").FystackSDK> {
    const { FystackSDK, Environment } = await import("@fystack/sdk");
    return new FystackSDK({
      credentials: {
        apiKey: options.apiKey,
        apiSecret: options.apiSecret,
      },
      workspaceId: options.workspaceId,
      environment: Environment.Sandbox,
      debug: false,
    });
  }

  async function loadWalletSummary(walletId: string): Promise<TreasuryWalletSummary> {
    const sdk = await createSdk();
    const rawAssets: unknown = await sdk.getWalletAssets(walletId);
    const parsedAssets = z.array(LiveWalletAssetSchema).safeParse(Array.isArray(rawAssets) ? rawAssets : []);
    const assets: LiveWalletAsset[] = parsedAssets.success ? parsedAssets.data : [];

    let balances: LiveWalletBalance[] = [];
    try {
      balances = await fetchLiveWalletBalances({
        apiUrl: options.apiUrl,
        apiKey: options.apiKey,
        apiSecret: options.apiSecret,
        walletId,
      });
    } catch {
      // Older Sandbox responses may include balances inline on /wallets/:id/assets.
      balances = [];
    }

    const xlmAsset = findAssetEntry(assets, options.xlmAssetId, "XLM");
    const usdcAsset = findAssetEntry(assets, options.usdcAssetId, "USDC");
    const xlmBalanceEntry = findBalanceEntry(balances, options.xlmAssetId, "XLM");
    const usdcBalanceEntry = findBalanceEntry(balances, options.usdcAssetId, "USDC");

    const xlmRaw = xlmBalanceEntry?.balance ?? readAssetBalance(xlmAsset) ?? "0";
    const usdcRaw = usdcBalanceEntry?.balance ?? readAssetBalance(usdcAsset) ?? "0";
    const xlmStroops = decimalToStroops(xlmRaw).toString();
    const usdcStroops = decimalToStroops(usdcRaw).toString();

    let stellarAddress = [xlmAsset, usdcAsset]
      .map((entry) => entry?.deposit_address)
      .find((address): address is string => typeof address === "string" && /^G[A-Z2-7]{55}$/.test(address));
    if (!stellarAddress) {
      try {
        const deposit = await sdk.getDepositAddressByAssetId(walletId, options.xlmAssetId);
        const parsedDeposit = z.object({ address: StellarAddressSchema }).passthrough().safeParse(deposit);
        if (parsedDeposit.success) stellarAddress = parsedDeposit.data.address;
      } catch {
        stellarAddress = undefined;
      }
    }
    if (!stellarAddress) {
      throw new Error("Fystack Sandbox wallet did not return a Stellar Testnet G... deposit address");
    }

    const trustlineActive = Boolean(usdcBalanceEntry || usdcAsset);
    return TreasuryWalletSummarySchema.parse({
      adapter: "fystack-sandbox-mpc",
      walletId,
      stellarAddress,
      xlmBalanceStroops: xlmStroops,
      usdcBalanceStroops: usdcStroops,
      usdcBalance: formatStroops(BigInt(usdcStroops)),
      usdcTrustlineActive: trustlineActive,
      network: "testnet",
    });
  }

  function resolveWalletId(): string {
    const stored = readStore().fystack.wallet;
    const walletId = stored?.walletId || options.walletId;
    if (!walletId) {
      throw new TreasuryDomainError(
        "TREASURY_WALLET_NOT_CONFIGURED",
        "No Fystack MPC Treasury wallet is configured. Provision a Sandbox MPC wallet or set fystack.wallet_id.",
        404,
      );
    }
    return walletId;
  }

  return {
    name: "fystack-sandbox-mpc",
    async getTreasuryWallet() {
      const walletId = resolveWalletId();
      const summary = await loadWalletSummary(walletId);
      const stored = readStore().fystack.wallet;
      if (!stored || stored.walletId !== summary.walletId) {
        updateStore((state) => {
          state.fystack.wallet = {
            walletId: summary.walletId,
            stellarAddress: summary.stellarAddress,
            provisionedAt: new Date().toISOString(),
          };
        });
      }
      return summary;
    },
    async provisionTreasuryWallet() {
      const existing = readStore().fystack.wallet;
      if (existing) return loadWalletSummary(existing.walletId);
      if (options.walletId) return loadWalletSummary(options.walletId);
      const sdk = await createSdk();
      const { WalletPurpose, WalletType } = await import("@fystack/sdk");
      const created = await sdk.createWallet({
        name: "Compliance Payroll MPC Treasury",
        walletType: WalletType.MPC,
        walletPurpose: WalletPurpose.General,
      });
      if (String(created.status) === "error") {
        throw new TreasuryDomainError(
          "TREASURY_PROVISION_FAILED",
          "Fystack Sandbox could not provision the MPC treasury wallet",
          502,
        );
      }
      const summary = await loadWalletSummary(created.wallet_id);
      updateStore((state) => {
        state.fystack.wallet = {
          walletId: summary.walletId,
          stellarAddress: summary.stellarAddress,
          provisionedAt: new Date().toISOString(),
        };
      });
      return summary;
    },
  };
}

export function getFystackTreasuryAdapter(): FystackTreasuryAdapter {
  const config = getConfig();
  if (config.fystack.adapterMode === "live") {
    return createLiveFystackTreasuryAdapter({
      environment: config.fystack.environment,
      apiUrl: config.fystack.apiUrl,
      apiKey: config.fystack.apiKey,
      apiSecret: config.fystack.apiSecret,
      workspaceId: config.fystack.workspaceId,
      walletId: config.fystack.walletId,
      usdcAssetId: config.fystack.usdcAssetId,
      xlmAssetId: config.fystack.xlmAssetId,
    });
  }
  return stubFystackTreasuryAdapter;
}
