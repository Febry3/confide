import crypto from "node:crypto";
import { Keypair } from "@stellar/stellar-sdk";
import { z } from "zod";
import { getConfig, FYSTACK_SANDBOX_API_URL } from "../config";
import { parseDecimal, formatStroops } from "../fx/math";
import { getDb } from "../db/client";
import {
  debitStubBalance,
  findTransferById,
  findTransferByIdempotencyKey,
  findWalletRow,
  findWalletRowByAdapter,
  getStubTreasuryState,
  getTransferPollCount,
  insertTransfer,
  updateTransfer,
  upsertTransferRecord,
  upsertWallet,
} from "../db/repositories/treasury";
import { TreasuryDomainError } from "../fystack/errors";
import {
  FystackTransferRecordSchema,
  StellarAddressSchema,
  TreasuryWalletSummarySchema,
  isFailedTransferStatus,
  isTerminalTransferStatus,
} from "../fystack/schema";
import type {
  FystackTransferRecord,
  FystackTransferStatus,
  TreasuryWalletSummary,
} from "../fystack/schema";
import { testnetExplorerTxUrl } from "./escrow-adapter";

export type FystackFundingInput = {
  batchId: string;
  amountStroops: string;
  destinationAddress: string;
  idempotencyKey: string;
  organizationId?: string;
};

export type FystackFundingStatusInput = {
  batchId: string;
  transferId: string;
  idempotencyKey: string;
};

export type FystackTreasuryAdapter = {
  name: string;
  getTreasuryWallet(): Promise<TreasuryWalletSummary>;
  provisionTreasuryWallet(): Promise<TreasuryWalletSummary>;
  createFundingTransfer(input: FystackFundingInput): Promise<FystackTransferRecord>;
  getFundingTransferStatus(input: FystackFundingStatusInput): Promise<FystackTransferRecord>;
};

export const STUB_MPC_WALLET_ID = "stub-fystack-mpc-wallet-testnet";
export const STUB_MPC_WALLET_CREATED_AT = "2026-01-01T00:00:00.000Z";
export const STUB_USDC_ASSET_ID = "stellar-testnet-usdc-stub-asset";

function deriveStubStellarAddress(): string {
  return Keypair.fromRawEd25519Seed(Buffer.alloc(32, 0x46)).publicKey();
}

export const STUB_MPC_STELLAR_ADDRESS = deriveStubStellarAddress();

function randomTxHash(): string {
  return crypto.randomBytes(32).toString("hex");
}

function assertPositiveStroops(amountStroops: string): bigint {
  if (!/^\d+$/.test(amountStroops) || BigInt(amountStroops) <= 0n) {
    throw new TreasuryDomainError(
      "VALIDATION_FAILED",
      "Fystack funding amountStroops must be a positive integer Stroops string",
      400,
    );
  }
  return BigInt(amountStroops);
}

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
    const db = await getDb();
    const wallet = await findWalletRow(db, STUB_MPC_WALLET_ID);
    if (!wallet) {
      throw new TreasuryDomainError(
        "TREASURY_WALLET_NOT_CONFIGURED",
        "No Fystack MPC Treasury wallet is provisioned yet. Provision a Stellar Testnet MPC wallet to continue.",
        404,
      );
    }
    const state = await getStubTreasuryState(db);
    return buildStubSummary(wallet, state);
  },
  async provisionTreasuryWallet() {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const existing = await findWalletRow(tx, STUB_MPC_WALLET_ID);
      const state = await getStubTreasuryState(tx);
      if (existing) {
        return buildStubSummary(existing, state);
      }
      const created = await upsertWallet(tx, {
        walletId: STUB_MPC_WALLET_ID,
        organizationId: null,
        workspaceId: "",
        stellarAddress: STUB_MPC_STELLAR_ADDRESS,
        xlmBalanceStroops: state.xlmBalanceStroops,
        usdcBalanceStroops: state.usdcBalanceStroops,
        usdcTrustlineActive: state.usdcTrustlineActive,
        adapterMode: "stub-fystack-mpc-treasury",
        stubConfig: state,
        provisionedAt: new Date(STUB_MPC_WALLET_CREATED_AT),
        updatedAt: new Date(),
      });
      return buildStubSummary(created, state);
    });
  },
  async createFundingTransfer(input) {
    const amount = assertPositiveStroops(input.amountStroops);
    const db = await getDb();
    return db.transaction(async (tx) => {
      const existing = await findTransferByIdempotencyKey(tx, input.idempotencyKey);
      if (existing) {
        return FystackTransferRecordSchema.parse(existing);
      }
      const wallet = await findWalletRow(tx, STUB_MPC_WALLET_ID);
      if (!wallet) {
        throw new TreasuryDomainError(
          "TREASURY_WALLET_NOT_CONFIGURED",
          "No Fystack MPC Treasury wallet is provisioned yet.",
          404,
        );
      }
      const stub = await getStubTreasuryState(tx);
      if (!stub.usdcTrustlineActive) {
        throw new TreasuryDomainError(
          "TREASURY_TRUSTLINE_INACTIVE",
          "Fystack MPC Treasury USDC trustline is not active.",
          422,
        );
      }
      const balance = BigInt(stub.usdcBalanceStroops);
      if (balance < amount) {
        const shortfall = (amount - balance).toString();
        throw new TreasuryDomainError(
          "TREASURY_INSUFFICIENT_BALANCE",
          `Fystack MPC Treasury USDC balance is below the batch funding total (shortfall ${shortfall} stroops).`,
          422,
          [`shortfallStroops: ${shortfall}`],
        );
      }

      const now = new Date().toISOString();
      const transferId = `fys_stub_${crypto.randomBytes(8).toString("hex")}`;
      let status: FystackTransferStatus;
      let failureReason: string | null = null;
      let txHash: string | null = null;
      let pollsRemaining = 0;
      switch (stub.transferBehavior) {
        case "auto":
          status = "EXECUTED";
          txHash = randomTxHash();
          break;
        case "pending":
          status = "PENDING_APPROVAL";
          pollsRemaining = stub.pendingPollsBeforeExecuted;
          break;
        case "fail":
          status = "FAILED";
          failureReason = "Stub Fystack MPC policy rejected the withdrawal";
          break;
        case "cancel":
          status = "CANCELLED";
          failureReason = "Cancelled by finance approver before signing";
          break;
        default:
          status = "FAILED";
          failureReason = "Unsupported stub transfer behavior";
          break;
      }

      const record = FystackTransferRecordSchema.parse({
        adapter: "stub-fystack-mpc-treasury",
        walletId: wallet.walletId,
        transferId,
        idempotencyKey: input.idempotencyKey,
        status,
        amountStroops: amount.toString(),
        assetId: STUB_USDC_ASSET_ID,
        destinationAddress: input.destinationAddress,
        batchRef: input.batchId,
        txHash,
        explorerUrl: txHash ? testnetExplorerTxUrl(txHash) : null,
        failureReason,
        createdAt: now,
        updatedAt: now,
      });
      const inserted = await insertTransfer(tx, record, {
        pollCount: status === "PENDING_APPROVAL" ? pollsRemaining : 0,
        organizationId: input.organizationId ?? wallet.organizationId,
      });
      if (!inserted.inserted) {
        return inserted.record;
      }
      if (status === "EXECUTED") {
        await debitStubBalance(tx, amount.toString(), wallet.walletId);
      }
      return inserted.record;
    });
  },
  async getFundingTransferStatus(input) {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const record =
        (await findTransferById(tx, input.transferId)) ??
        (await findTransferByIdempotencyKey(tx, input.idempotencyKey));
      if (!record || record.idempotencyKey !== input.idempotencyKey) {
        throw new TreasuryDomainError(
          "TRANSFER_NOT_FOUND",
          `Fystack MPC funding transfer ${input.transferId} was not found`,
          404,
        );
      }
      if (isTerminalTransferStatus(record.status)) {
        return FystackTransferRecordSchema.parse(record);
      }
      const now = new Date().toISOString();
      const remaining = await getTransferPollCount(tx, record.transferId);
      if (remaining > 1) {
        const nextStatus: FystackTransferStatus =
          record.status === "PENDING_APPROVAL"
            ? "QUEUED"
            : record.status === "QUEUED"
              ? "FUNDING_GAS"
              : "PROCESSING";
        const advanced = FystackTransferRecordSchema.parse({
          ...record,
          status: nextStatus,
          updatedAt: now,
        });
        const updated = await updateTransfer(tx, advanced, {
          pollCount: remaining - 1,
          expectedStatus: record.status,
        });
        return updated.record;
      }

      const txHash = randomTxHash();
      const executed = FystackTransferRecordSchema.parse({
        ...record,
        status: "EXECUTED",
        txHash,
        explorerUrl: testnetExplorerTxUrl(txHash),
        failureReason: null,
        updatedAt: now,
      });
      const updated = await updateTransfer(tx, executed, {
        pollCount: 0,
        expectedStatus: record.status,
      });
      if (!updated.updated) {
        return updated.record;
      }
      await debitStubBalance(tx, record.amountStroops, record.walletId);
      return updated.record;
    });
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

const LiveWithdrawalSchema = z
  .object({
    id: z.string(),
    status: z.string(),
    amount: z.string(),
    recipient_address: z.string(),
    asset_id: z.string(),
    wallet_id: z.string(),
    created_at: z.string().nullable().optional(),
    updated_at: z.string().nullable().optional(),
    error_reason: z.string().nullable().optional(),
    transaction: z
      .object({
        tx_hash: z.string().nullable().optional(),
        hash: z.string().nullable().optional(),
        status: z.string().nullable().optional(),
      })
      .nullable()
      .optional(),
  })
  .passthrough();

type LiveWalletAsset = z.infer<typeof LiveWalletAssetSchema>;
type LiveWalletBalance = z.infer<typeof LiveWalletBalanceSchema>;
type LiveWithdrawal = z.infer<typeof LiveWithdrawalSchema>;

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

function mapFystackWithdrawalStatus(status: string): FystackTransferStatus {
  switch (status) {
    case "PENDING_APPROVAL":
      return "PENDING_APPROVAL";
    case "QUEUED":
    case "PENDING":
      return "QUEUED";
    case "FUNDING_GAS":
      return "FUNDING_GAS";
    case "PROCESSING":
      return "PROCESSING";
    case "EXECUTED":
    case "SUCCESS":
      return "EXECUTED";
    case "FAILED":
    case "DENIED_BY_POLICY":
      return "FAILED";
    case "CANCELLED":
      return "CANCELLED";
    default:
      throw new Error(`Unexpected Fystack withdrawal status: ${status}`);
  }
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

function isSignatureReplayError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /signature already used/i.test(message);
}

async function waitForNextSignatureSecond(): Promise<void> {
  const delayMs = 1000 - (Date.now() % 1000) + 75;
  await new Promise<void>((resolve) => {
    setTimeout(resolve, delayMs);
  });
}

let liveRequestTail: Promise<void> = Promise.resolve();

async function runLiveFystackRequest<T>(task: () => Promise<T>): Promise<T> {
  const previous = liveRequestTail;
  let release!: () => void;
  liveRequestTail = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous.catch(() => undefined);
  try {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await task();
      } catch (error) {
        if (!isSignatureReplayError(error) || attempt === 2) throw error;
        await waitForNextSignatureSecond();
      }
    }
    throw new Error("Fystack live request failed after retries");
  } finally {
    release();
  }
}

async function fetchLiveWalletBalances(options: {
  apiUrl: string;
  apiKey: string;
  apiSecret: string;
  walletId: string;
}): Promise<LiveWalletBalance[]> {
  const { computeHMAC } = await import("@fystack/sdk");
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
    const rawText = await response.text().catch(() => "");
    throw new Error(
      rawText
        ? `Fystack wallet balances request failed (${response.status}): ${rawText}`
        : `Fystack wallet balances request failed (${response.status})`,
    );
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
    const rawAssets: unknown = await runLiveFystackRequest(() => sdk.getWalletAssets(walletId));
    const parsedAssets = z.array(LiveWalletAssetSchema).safeParse(Array.isArray(rawAssets) ? rawAssets : []);
    const assets: LiveWalletAsset[] = parsedAssets.success ? parsedAssets.data : [];

    let balances: LiveWalletBalance[] = [];
    try {
      balances = await runLiveFystackRequest(() =>
        fetchLiveWalletBalances({
          apiUrl: options.apiUrl,
          apiKey: options.apiKey,
          apiSecret: options.apiSecret,
          walletId,
        }),
      );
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
        const deposit = await runLiveFystackRequest(() =>
          sdk.getDepositAddressByAssetId(walletId, options.xlmAssetId),
        );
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

  const LIVE_WALLET_ADAPTER = "fystack-sandbox-mpc";

  async function resolveWalletId(): Promise<string> {
    const db = await getDb();
    const stored = await findWalletRowByAdapter(db, LIVE_WALLET_ADAPTER);
    const walletId = options.walletId.trim() || stored?.walletId || "";
    if (!walletId) {
      throw new TreasuryDomainError(
        "TREASURY_WALLET_NOT_CONFIGURED",
        "No Fystack MPC Treasury wallet is configured. Provision a Sandbox MPC wallet or set fystack.wallet_id.",
        404,
      );
    }
    return walletId;
  }

  function liveTransferRecord(params: {
    withdrawal: LiveWithdrawal;
    existing: FystackTransferRecord | undefined;
    idempotencyKey: string;
    batchId: string;
    walletId: string;
    amountStroops?: string;
  }): FystackTransferRecord {
    const { withdrawal, existing, idempotencyKey, batchId, walletId } = params;
    const status = mapFystackWithdrawalStatus(withdrawal.status);
    const txHash =
      withdrawal.transaction?.tx_hash ?? withdrawal.transaction?.hash ?? existing?.txHash ?? null;
    const now = new Date().toISOString();
    return FystackTransferRecordSchema.parse({
      adapter: "fystack-sandbox-mpc",
      walletId: existing?.walletId ?? withdrawal.wallet_id ?? walletId,
      transferId: withdrawal.id,
      idempotencyKey: existing?.idempotencyKey ?? idempotencyKey,
      status,
      amountStroops:
        existing?.amountStroops ?? params.amountStroops ?? decimalToStroops(withdrawal.amount).toString(),
      assetId: existing?.assetId ?? withdrawal.asset_id ?? options.usdcAssetId,
      destinationAddress: existing?.destinationAddress ?? withdrawal.recipient_address,
      batchRef: existing?.batchRef ?? batchId,
      txHash,
      explorerUrl: txHash ? testnetExplorerTxUrl(txHash) : null,
      failureReason: withdrawal.error_reason ?? existing?.failureReason ?? null,
      createdAt: existing?.createdAt ?? withdrawal.created_at ?? now,
      updatedAt: withdrawal.updated_at ?? now,
    });
  }

  async function persistSummary(
    summary: TreasuryWalletSummary,
    existingProvisionedAt?: Date,
  ): Promise<TreasuryWalletSummary> {
    const db = await getDb();
    const existing = await findWalletRow(db, summary.walletId);
    await upsertWallet(db, {
      walletId: summary.walletId,
      organizationId: existing?.organizationId ?? null,
      workspaceId: options.workspaceId,
      stellarAddress: summary.stellarAddress,
      xlmBalanceStroops: summary.xlmBalanceStroops,
      usdcBalanceStroops: summary.usdcBalanceStroops,
      usdcTrustlineActive: summary.usdcTrustlineActive,
      adapterMode: "fystack-sandbox-mpc",
      stubConfig: null,
      provisionedAt: existing?.provisionedAt ?? existingProvisionedAt ?? new Date(),
      updatedAt: new Date(),
    });
    return summary;
  }

  return {
    name: "fystack-sandbox-mpc",
    async getTreasuryWallet() {
      const walletId = await resolveWalletId();
      const summary = await loadWalletSummary(walletId);
      return persistSummary(summary);
    },
    async provisionTreasuryWallet() {
      const db = await getDb();
      if (options.walletId.trim()) {
        return persistSummary(await loadWalletSummary(options.walletId.trim()));
      }
      const existing = await findWalletRowByAdapter(db, LIVE_WALLET_ADAPTER);
      if (existing) return persistSummary(await loadWalletSummary(existing.walletId));
      const sdk = await createSdk();
      const { WalletPurpose, WalletType } = await import("@fystack/sdk");
      const created = await runLiveFystackRequest(() =>
        sdk.createWallet({
          name: "Compliance Payroll MPC Treasury",
          walletType: WalletType.MPC,
          walletPurpose: WalletPurpose.General,
        }),
      );
      if (String(created.status) === "error") {
        throw new TreasuryDomainError(
          "TREASURY_PROVISION_FAILED",
          "Fystack Sandbox could not provision the MPC treasury wallet",
          502,
        );
      }
      const summary = await loadWalletSummary(created.wallet_id);
      return persistSummary(summary);
    },
    async createFundingTransfer(input) {
      const amount = assertPositiveStroops(input.amountStroops);
      const sdk = await createSdk();
      const walletId = await resolveWalletId();
      const response = await runLiveFystackRequest(() =>
        sdk.requestWithdrawal(
          walletId,
          {
            assetId: options.usdcAssetId,
            amount: formatStroops(amount),
            recipientAddress: input.destinationAddress,
            notes: `batch ${input.batchId}`,
          },
          { idempotencyKey: input.idempotencyKey },
        ),
      );
      const withdrawal = LiveWithdrawalSchema.parse(response.withdrawal);
      const db = await getDb();
      const existing = (await findTransferById(db, withdrawal.id)) ?? undefined;
      const record = liveTransferRecord({
        withdrawal,
        existing,
        idempotencyKey: input.idempotencyKey,
        batchId: input.batchId,
        walletId,
        amountStroops: amount.toString(),
      });
      return upsertTransferRecord(db, record, {
        pollCount: 0,
        organizationId: input.organizationId ?? null,
      });
    },
    async getFundingTransferStatus(input) {
      const db = await getDb();
      const existing = (await findTransferById(db, input.transferId)) ?? undefined;
      const sdk = await createSdk();
      const walletId = existing?.walletId ?? (await resolveWalletId());
      const raw: unknown = await runLiveFystackRequest(() =>
        sdk.getWithdrawalStatus(walletId, input.transferId),
      );
      const withdrawal = LiveWithdrawalSchema.parse(raw);
      const record = liveTransferRecord({
        withdrawal,
        existing,
        idempotencyKey: input.idempotencyKey,
        batchId: input.batchId,
        walletId,
      });
      return upsertTransferRecord(db, record);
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
