import { z } from "zod";
import { randomContractAddress } from "./stellar-address";

export type PasskeyWallet = {
  address: string;
  adapter: string;
  label: string;
};

export type PasskeyConnectInput = {
  appName: string;
  userName: string;
  claimId: string;
};

export type PasskeyAdapter = {
  name: string;
  connectOrCreate(input: PasskeyConnectInput): Promise<PasskeyWallet>;
};

export const stubPasskeyAdapter: PasskeyAdapter = {
  name: "stub-passkey",
  async connectOrCreate() {
    return {
      address: randomContractAddress(),
      adapter: "stub-passkey",
      label: "Stub Passkey Smart Wallet",
    };
  },
};

const PublicConfigSchema = z.object({
  passkeyAdapterMode: z.enum(["stub", "live"]),
  stellar: z.object({
    rpcUrl: z.string(),
    networkPassphrase: z.string(),
  }),
  passkey: z.object({
    walletWasmHash: z.string(),
  }),
});

type PublicConfig = z.infer<typeof PublicConfigSchema>;

async function loadPublicConfig(): Promise<PublicConfig> {
  const response = await fetch("/api/config");
  if (!response.ok) throw new Error("Could not load application configuration");
  const payload: unknown = await response.json();
  return PublicConfigSchema.parse(payload);
}

type LivePasskeyKit = InstanceType<typeof import("passkey-kit").PasskeyKit>;

async function connectLiveExisting(kit: LivePasskeyKit): Promise<string> {
  const connected = await kit.connectWallet();
  return connected.contractId;
}

function relayErrorMessage(payload: unknown, status: number): string {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof payload.error === "object" &&
    payload.error !== null &&
    "message" in payload.error &&
    typeof payload.error.message === "string"
  ) {
    return payload.error.message;
  }
  return `Passkey relayer failed with HTTP ${status}`;
}

async function connectLivePasskey(
  input: PasskeyConnectInput,
  config: PublicConfig,
): Promise<PasskeyWallet> {
  if (!config.passkey.walletWasmHash) {
    throw new Error("Passkey live mode requires PASSKEY_WALLET_WASM_HASH in .env or the environment");
  }
  const { PasskeyKit } = await import("passkey-kit");
  const { LocalStorageAdapter } = await import("passkey-kit/storage");
  const storage = new LocalStorageAdapter();
  const kit = new PasskeyKit({
    rpcUrl: config.stellar.rpcUrl,
    networkPassphrase: config.stellar.networkPassphrase,
    walletWasmHash: config.passkey.walletWasmHash,
    storage,
  });

  const storedPasskeys = await storage.getAll().catch(() => []);
  if (storedPasskeys.length > 0) {
    try {
      const address = await connectLiveExisting(kit);
      return {
        address,
        adapter: "passkey-kit",
        label: "Passkey Smart Wallet",
      };
    } catch {
      // No matching wallet for the selected passkey; continue with a fresh wallet.
    }
  }

  const created = await kit.createWallet(input.appName, input.userName);
  const relayResponse = await fetch("/api/passkey/relay", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ signedTx: created.signedTx }),
  });
  const relayPayload: unknown = await relayResponse.json().catch(() => null);
  if (
    !relayResponse.ok ||
    typeof relayPayload !== "object" ||
    relayPayload === null ||
    !("success" in relayPayload) ||
    relayPayload.success !== true ||
    !("hash" in relayPayload) ||
    typeof relayPayload.hash !== "string"
  ) {
    throw new Error(
      relayErrorMessage(
        relayPayload,
        relayResponse.ok ? 500 : relayResponse.status,
      ),
    );
  }
  await kit.confirmWalletCreation(created, relayPayload.hash);
  const connected = await kit.connectWallet({ keyId: created.keyIdBase64 });
  return {
    address: connected.contractId,
    adapter: "passkey-kit",
    label: "Passkey Smart Wallet",
  };
}

export async function getPasskeyAdapter(): Promise<PasskeyAdapter> {
  const config = await loadPublicConfig();
  if (config.passkeyAdapterMode === "live") {
    return {
      name: "passkey-kit",
      async connectOrCreate(input) {
        return connectLivePasskey(input, config);
      },
    };
  }
  return stubPasskeyAdapter;
}
