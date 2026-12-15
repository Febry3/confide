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

async function connectLivePasskey(
  input: PasskeyConnectInput,
  config: PublicConfig,
): Promise<PasskeyWallet> {
  if (!config.passkey.walletWasmHash) {
    throw new Error("Passkey live mode requires passkey.wallet_wasm_hash in env.ini");
  }
  const { PasskeyKit } = await import("passkey-kit");
  const kit = new PasskeyKit({
    rpcUrl: config.stellar.rpcUrl,
    networkPassphrase: config.stellar.networkPassphrase,
    walletWasmHash: config.passkey.walletWasmHash,
  });
  let address: string | undefined;
  try {
    const created = await kit.createWallet(input.appName, input.userName);
    const relayResponse = await fetch("/api/passkey/relay", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ signedTx: created.signedTx }),
    });
    const relayPayload: unknown = await relayResponse.json();
    if (
      relayResponse.ok &&
      typeof relayPayload === "object" &&
      relayPayload !== null &&
      "success" in relayPayload &&
      relayPayload.success === true &&
      "hash" in relayPayload &&
      typeof relayPayload.hash === "string"
    ) {
      await kit.confirmWalletCreation(created, relayPayload.hash);
      const connected = await kit.connectWallet({ keyId: created.keyIdBase64 });
      address = connected.contractId;
    } else {
      address = await connectLiveExisting(kit);
    }
  } catch {
    address = await connectLiveExisting(kit);
  }
  if (!address) throw new Error("Passkey wallet did not return a contract address");
  return {
    address,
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
