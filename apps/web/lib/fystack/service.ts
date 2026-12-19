import { getConfig } from "../config";
import { readStore, updateStore } from "../store";
import { getFystackTreasuryAdapter } from "../adapters/fystack-treasury-adapter";
import type { FystackTreasuryAdapter } from "../adapters/fystack-treasury-adapter";
import { TreasuryDomainError } from "./errors";
import {
  StubStateResponseSchema,
  StubStateUpdateSchema,
  createEmptyFystackStoreState,
} from "./schema";
import type { StubStateResponse, StubStateUpdate, TreasuryWalletSummary } from "./schema";

export async function getTreasuryWallet(
  adapter: FystackTreasuryAdapter = getFystackTreasuryAdapter(),
): Promise<TreasuryWalletSummary> {
  return adapter.getTreasuryWallet();
}

export async function provisionTreasuryWallet(
  adapter: FystackTreasuryAdapter = getFystackTreasuryAdapter(),
): Promise<TreasuryWalletSummary> {
  return adapter.provisionTreasuryWallet();
}

export async function ensureTreasuryWallet(
  adapter: FystackTreasuryAdapter = getFystackTreasuryAdapter(),
): Promise<TreasuryWalletSummary> {
  try {
    return await adapter.getTreasuryWallet();
  } catch (error) {
    if (error instanceof TreasuryDomainError && error.code === "TREASURY_WALLET_NOT_CONFIGURED") {
      return adapter.provisionTreasuryWallet();
    }
    throw error;
  }
}

function assertStubControlEnabled(): void {
  const config = getConfig();
  if (config.fystack.adapterMode !== "stub") {
    throw new TreasuryDomainError(
      "STUB_CONTROL_DISABLED",
      "Stub treasury controls are only available when fystack.adapter_mode=stub",
      403,
    );
  }
}

export function readStubTreasuryState(): StubStateResponse {
  assertStubControlEnabled();
  const store = readStore();
  return StubStateResponseSchema.parse({
    adapter: "stub-fystack-mpc-treasury",
    environment: "sandbox",
    network: "testnet",
    walletProvisioned: Boolean(store.fystack.wallet),
    stub: store.fystack.stub,
  });
}

export function updateStubTreasuryState(input: unknown): StubStateResponse {
  assertStubControlEnabled();
  const parsed: StubStateUpdate = StubStateUpdateSchema.parse(input);
  const updated = updateStore((state) => {
    if (parsed.reset) {
      state.fystack = createEmptyFystackStoreState();
      state.pendingBatches = {};
    }
    if (parsed.xlmBalanceStroops !== undefined) {
      state.fystack.stub.xlmBalanceStroops = parsed.xlmBalanceStroops;
    }
    if (parsed.usdcBalanceStroops !== undefined) {
      state.fystack.stub.usdcBalanceStroops = parsed.usdcBalanceStroops;
    }
    if (parsed.usdcTrustlineActive !== undefined) {
      state.fystack.stub.usdcTrustlineActive = parsed.usdcTrustlineActive;
    }
    if (parsed.transferBehavior !== undefined) {
      state.fystack.stub.transferBehavior = parsed.transferBehavior;
    }
    if (parsed.pendingPollsBeforeExecuted !== undefined) {
      state.fystack.stub.pendingPollsBeforeExecuted = parsed.pendingPollsBeforeExecuted;
    }
  });
  return StubStateResponseSchema.parse({
    adapter: "stub-fystack-mpc-treasury",
    environment: "sandbox",
    network: "testnet",
    walletProvisioned: Boolean(updated.fystack.wallet),
    stub: updated.fystack.stub,
  });
}

export function getPublicFystackConfig() {
  const config = getConfig();
  return {
    adapterMode: config.fystack.adapterMode,
    environment: config.fystack.environment,
    credentialsConfigured:
      config.fystack.adapterMode === "live" &&
      Boolean(
        config.fystack.apiKey.trim() &&
          config.fystack.apiSecret.trim() &&
          config.fystack.workspaceId.trim(),
      ),
    walletConfigured:
      config.fystack.adapterMode === "live" && Boolean(config.fystack.walletId.trim()),
  };
}
