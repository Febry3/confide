"use client";

import { z } from "zod";

const PublicConfigSchema = z.object({
  passkeyAdapterMode: z.enum(["stub", "live"]),
  stellar: z.object({
    rpcUrl: z.string(),
    networkPassphrase: z.string(),
    horizonUrl: z.string().url(),
    usdcAssetIssuer: z.string(),
  }),
  passkey: z.object({
    walletWasmHash: z.string(),
  }),
});

type WalletPublicConfig = z.infer<typeof PublicConfigSchema>;

export type PasskeyWalletSession = {
  address: string;
  getUsdcBalanceStroops(): Promise<string>;
  sendUsdcTransfer(input: { recipient: string; amountStroops: string }): Promise<{ txHash: string }>;
};

async function loadWalletConfig(): Promise<WalletPublicConfig> {
  const response = await fetch("/api/config");
  if (!response.ok) throw new Error("Could not load passkey wallet configuration");
  return PublicConfigSchema.parse(await response.json());
}

function extractRelayError(payload: unknown, status: number): string {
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
  return `Relayer submission failed with HTTP ${status}`;
}

export function isValidStellarRecipient(address: string): boolean {
  return /^(G[A-Z2-7]{55}|C[A-Z2-7]{55})$/.test(address.trim());
}

const HorizonAccountSchema = z
  .object({
    balances: z.array(
      z
        .object({
          asset_type: z.string(),
          asset_code: z.string().optional(),
          asset_issuer: z.string().optional(),
        })
        .passthrough(),
    ),
  })
  .passthrough();

async function assertRecipientCanReceiveUsdc(
  config: WalletPublicConfig,
  recipient: string,
): Promise<void> {
  if (!recipient.startsWith("G")) return;
  const response = await fetch(
    `${config.stellar.horizonUrl.replace(/\/$/, "")}/accounts/${encodeURIComponent(recipient)}`,
  );
  if (response.status === 404) {
    throw new Error(
      "Recipient Freighter account is not funded on Stellar Testnet. Fund it with Friendbot first.",
    );
  }
  if (!response.ok) {
    throw new Error(`Could not verify recipient account on Testnet (HTTP ${response.status})`);
  }
  const account = HorizonAccountSchema.parse(await response.json());
  const hasTrustline = account.balances.some(
    (balance) =>
      balance.asset_type === "credit_alphanum4" &&
      balance.asset_code === "USDC" &&
      balance.asset_issuer === config.stellar.usdcAssetIssuer,
  );
  if (!hasTrustline) {
    throw new Error(
      `Recipient has no USDC trustline on Stellar Testnet. In Freighter (on Testnet) add asset USDC with issuer ${config.stellar.usdcAssetIssuer}, then try again.`,
    );
  }
}

export async function connectPasskeyWalletSession(): Promise<PasskeyWalletSession> {
  const config = await loadWalletConfig();
  if (config.passkeyAdapterMode !== "live") {
    throw new Error(
      "Passkey wallet live mode is disabled. Set passkey.adapter_mode=live to use the smart wallet.",
    );
  }
  if (!config.passkey.walletWasmHash) {
    throw new Error("Passkey live mode requires PASSKEY_WALLET_WASM_HASH in .env or the environment");
  }
  const { PasskeyKit, SACClient } = await import("passkey-kit");
  const { LocalStorageAdapter } = await import("passkey-kit/storage");
  const { Asset } = await import("@stellar/stellar-sdk");
  const storage = new LocalStorageAdapter();
  const stored = await storage.getAll().catch(() => []);
  if (stored.length === 0) {
    throw new Error(
      "No passkey wallet found in this browser. Open your claim link and sign in with Passkey once on this origin.",
    );
  }
  const kit = new PasskeyKit({
    rpcUrl: config.stellar.rpcUrl,
    networkPassphrase: config.stellar.networkPassphrase,
    walletWasmHash: config.passkey.walletWasmHash,
    storage,
  });
  const connected = await kit.connectWallet();
  const address = connected.contractId;
  const usdcContractId = new Asset("USDC", config.stellar.usdcAssetIssuer).contractId(
    config.stellar.networkPassphrase,
  );
  const sac = new SACClient({
    rpcUrl: config.stellar.rpcUrl,
    networkPassphrase: config.stellar.networkPassphrase,
  });
  const token = sac.getSACClient(usdcContractId);

  return {
    address,
    async getUsdcBalanceStroops(): Promise<string> {
      const tx = await token.balance({ id: address });
      return String(tx.result ?? 0n);
    },
    async sendUsdcTransfer(input): Promise<{ txHash: string }> {
      const recipient = input.recipient.trim();
      if (!isValidStellarRecipient(recipient)) {
        throw new Error("Enter a valid Stellar recipient address (G... or C...)");
      }
      if (!/^\d+$/.test(input.amountStroops) || BigInt(input.amountStroops) <= 0n) {
        throw new Error("Amount must be a positive USDC amount");
      }
      await assertRecipientCanReceiveUsdc(config, recipient);
      const tx = await token.transfer({
        from: address,
        to: recipient,
        amount: BigInt(input.amountStroops),
      });
      await kit.sign(tx);
      const signedTx = tx.toXDR();
      const response = await fetch("/api/passkey/relay", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ signedTx }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (
        !response.ok ||
        typeof payload !== "object" ||
        payload === null ||
        !("success" in payload) ||
        payload.success !== true ||
        !("hash" in payload) ||
        typeof payload.hash !== "string"
      ) {
        throw new Error(extractRelayError(payload, response.status));
      }
      return { txHash: payload.hash };
    },
  };
}
