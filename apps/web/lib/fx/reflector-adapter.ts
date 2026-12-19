import { Address, Contract, TransactionBuilder, BASE_FEE, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import { getConfig } from "../config";

export type OracleQuote = {
  currency: string;
  rate: string;
  timestamp: number;
  oracle: string;
};

export type ReflectorOracleAdapter = {
  name: string;
  getRate(currency: string): Promise<OracleQuote | null>;
};

const STUB_RATES: Readonly<Record<string, string>> = {
  USD: "1",
  USDC: "1",
  CLP: "0.00105",
  TRY: "0.029",
  IDR: "0.000063",
  EUR: "1.08",
  BRL: "0.19",
  MXN: "0.055",
  ARS: "0.0009",
};

export const stubReflectorAdapter: ReflectorOracleAdapter = {
  name: "stub-reflector",
  async getRate(currency) {
    const code = currency.toUpperCase();
    const now = Math.floor(Date.now() / 1000);
    if (code === "XNA") return null;
    if (code === "XST") {
      return {
        currency: code,
        rate: "1",
        timestamp: now - 7200,
        oracle: "stub-reflector:stale",
      };
    }
    const rate = STUB_RATES[code];
    if (!rate) return null;
    return {
      currency: code,
      rate,
      timestamp: now,
      oracle: "stub-reflector:testnet",
    };
  },
};

export function buildReflectorAssetScVal(currency: string): xdr.ScVal {
  if (/^C[A-Z2-7]{55}$/.test(currency)) {
    return xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Stellar"), new Address(currency).toScVal()]);
  }
  // Reflector's SEP-40 Asset enum encodes the Other variant as a Soroban Symbol, not a String.
  return xdr.ScVal.scvVec([
    xdr.ScVal.scvSymbol("Other"),
    xdr.ScVal.scvSymbol(currency.toUpperCase()),
  ]);
}

export function createLiveReflectorAdapter(options: {
  rpcUrl: string;
  contractId: string;
  sourceAccount: string;
  networkPassphrase: string;
}): ReflectorOracleAdapter {
  return {
    name: "reflector-pulse-testnet",
    async getRate(currency) {
      if (!options.contractId) {
        throw new Error("Reflector live adapter requires reflector.contract_id");
      }
      if (!options.sourceAccount) {
        throw new Error("Reflector live adapter requires stellar.deployer_public_key for simulation");
      }
      const server = new rpc.Server(options.rpcUrl, { allowHttp: options.rpcUrl.startsWith("http://") });
      const account = await server.getAccount(options.sourceAccount);
      const contract = new Contract(options.contractId);
      const operation = contract.call("lastprice", buildReflectorAssetScVal(currency));
      const transaction = new TransactionBuilder(account, {
        fee: BASE_FEE,
        networkPassphrase: options.networkPassphrase,
      })
        .addOperation(operation)
        .setTimeout(30)
        .build();
      const simulation = await server.simulateTransaction(transaction);
      if (!rpc.Api.isSimulationSuccess(simulation) || !simulation.result) {
        return null;
      }
      const native = scValToNative(simulation.result.retval);
      if (native === null || native === undefined) return null;
      if (typeof native !== "object" || !("price" in native) || !("timestamp" in native)) {
        throw new Error("Unexpected Reflector PriceData response shape");
      }
      const rawPrice = native.price;
      const rawTimestamp = native.timestamp;
      const price = typeof rawPrice === "bigint" ? rawPrice : BigInt(String(rawPrice));
      const timestamp = Number(rawTimestamp);
      if (price <= 0n || !Number.isFinite(timestamp)) return null;
      const decimals = 14;
      const rate = formatRateDecimal(price, decimals);
      return {
        currency: currency.toUpperCase(),
        rate,
        timestamp,
        oracle: `reflector-pulse:${options.contractId}`,
      };
    },
  };
}

function formatRateDecimal(price: bigint, decimals: number): string {
  const scale = 10n ** BigInt(decimals);
  const whole = price / scale;
  const fraction = (price % scale).toString().padStart(decimals, "0").replace(/0+$/, "");
  return fraction.length > 0 ? `${whole.toString()}.${fraction}` : whole.toString();
}

export function getReflectorAdapter(): ReflectorOracleAdapter {
  const config = getConfig();
  if (config.reflector.adapterMode === "live") {
    return createLiveReflectorAdapter({
      rpcUrl: config.stellar.rpcUrl,
      contractId: config.reflector.contractId,
      sourceAccount: config.stellar.deployerPublicKey,
      networkPassphrase: config.stellar.networkPassphrase,
    });
  }
  return stubReflectorAdapter;
}
