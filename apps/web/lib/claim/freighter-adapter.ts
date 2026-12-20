"use client";

import { z } from "zod";
import type { PasskeyWallet } from "./passkey-adapter";

const PublicConfigSchema = z.object({
  stellar: z.object({
    networkPassphrase: z.string(),
    horizonUrl: z.string().url(),
    usdcAssetIssuer: z.string(),
  }),
});

const FreighterAccountSchema = z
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

export async function connectFreighterWallet(): Promise<PasskeyWallet> {
  const configResponse = await fetch("/api/config");
  if (!configResponse.ok) {
    throw new Error("Could not load application configuration");
  }
  const config = PublicConfigSchema.parse(await configResponse.json());
  let freighter: typeof import("@stellar/freighter-api");
  try {
    freighter = await import("@stellar/freighter-api");
  } catch {
    throw new Error("Freighter extension is not available in this browser");
  }

  const connection = await freighter.isConnected();
  if (connection.error) {
    throw new Error(connection.error.message || "Freighter extension is not available");
  }
  if (!connection.isConnected) {
    throw new Error(
      "Freighter extension not detected. Install Freighter, unlock it, and switch to Stellar Testnet.",
    );
  }

  const access = await freighter.requestAccess();
  if (access.error || !access.address) {
    throw new Error(access.error?.message || "Freighter did not authorize this site");
  }
  const address = access.address.trim();
  if (!/^G[A-Z2-7]{55}$/.test(address)) {
    throw new Error("Freighter returned an invalid Stellar Testnet address");
  }

  const network = await freighter.getNetwork();
  if (network.error) {
    throw new Error(network.error.message || "Could not read Freighter network");
  }
  if (network.networkPassphrase !== config.stellar.networkPassphrase) {
    throw new Error(
      "Freighter is not on Stellar Testnet. Switch Freighter to Testnet and try again.",
    );
  }

  const accountResponse = await fetch(
    `${config.stellar.horizonUrl.replace(/\/$/, "")}/accounts/${encodeURIComponent(address)}`,
  );
  if (accountResponse.status === 404) {
    throw new Error(
      "This Freighter account is not funded on Stellar Testnet. Fund it with Friendbot first.",
    );
  }
  if (!accountResponse.ok) {
    throw new Error(`Could not verify Freighter account on Testnet (HTTP ${accountResponse.status})`);
  }
  const account = FreighterAccountSchema.parse(await accountResponse.json());
  const hasUsdcTrustline = account.balances.some(
    (balance) =>
      balance.asset_type === "credit_alphanum4" &&
      balance.asset_code === "USDC" &&
      balance.asset_issuer === config.stellar.usdcAssetIssuer,
  );
  if (!hasUsdcTrustline) {
    throw new Error(
      `Add a USDC trustline for ${config.stellar.usdcAssetIssuer} to this Freighter Testnet account before claiming.`,
    );
  }

  return {
    address,
    adapter: "freighter",
    label: "Freighter Wallet",
  };
}
