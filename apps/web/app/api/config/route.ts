import { NextResponse } from "next/server";
import { getConfig } from "@/lib/config";

export const runtime = "nodejs";

export async function GET() {
  const config = getConfig();
  return NextResponse.json({
    app: { baseUrl: config.app.baseUrl },
    stellar: {
      network: config.stellar.network,
      rpcUrl: config.stellar.rpcUrl,
      networkPassphrase: config.stellar.networkPassphrase,
      horizonUrl: config.stellar.horizonUrl,
      verifierContractId: config.stellar.verifierContractId,
      escrowContractId: config.stellar.escrowContractId,
      usdcAssetIssuer: config.stellar.usdcAssetIssuer,
      adapterMode: config.stellar.adapterMode,
    },
    passkeyAdapterMode: config.passkey.adapterMode,
    passkey: {
      walletWasmHash: config.passkey.walletWasmHash,
    },
    reflectorAdapterMode: config.reflector.adapterMode,
    trustlessWorkAdapterMode: config.trustlessWork.adapterMode,
    zkAdapterMode: config.zk.adapterMode,
    fystackAdapterMode: config.fystack.adapterMode,
    fystack: {
      adapterMode: config.fystack.adapterMode,
      environment: config.fystack.environment,
      credentialsConfigured: Boolean(
        config.fystack.apiKey.trim() &&
          config.fystack.apiSecret.trim() &&
          config.fystack.workspaceId.trim(),
      ),
      walletConfigured: Boolean(config.fystack.walletId.trim()),
    },
  });
}
