import { getConfig } from "../config";
import { getFystackTreasuryAdapter } from "../adapters/fystack-treasury-adapter";
import type { FystackTreasuryAdapter } from "../adapters/fystack-treasury-adapter";
import { getDb } from "../db/client";
import {
  anyWalletProvisioned,
  applyStubTreasuryStateUpdate,
  getStubTreasuryState,
} from "../db/repositories/treasury";
import { TreasuryDomainError } from "./errors";
import { StubStateResponseSchema, StubStateUpdateSchema } from "./schema";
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

export async function readStubTreasuryState(): Promise<StubStateResponse> {
  assertStubControlEnabled();
  const db = await getDb();
  const [walletProvisioned, stub] = await Promise.all([
    anyWalletProvisioned(db),
    getStubTreasuryState(db),
  ]);
  return StubStateResponseSchema.parse({
    adapter: "stub-fystack-mpc-treasury",
    environment: "sandbox",
    network: "testnet",
    walletProvisioned,
    stub,
  });
}

export async function updateStubTreasuryState(input: unknown): Promise<StubStateResponse> {
  assertStubControlEnabled();
  const parsed: StubStateUpdate = StubStateUpdateSchema.parse(input);
  const updated = await applyStubTreasuryStateUpdate(parsed);
  return StubStateResponseSchema.parse({
    adapter: "stub-fystack-mpc-treasury",
    environment: "sandbox",
    network: "testnet",
    walletProvisioned: updated.walletProvisioned,
    stub: updated.stub,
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
