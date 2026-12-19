import { formatStroops } from "../fx/math";

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatUsdFromNumber(value: number): string {
  return usdFormatter.format(Number.isFinite(value) ? value : 0);
}

export function formatUsdFromStroops(stroops: string | bigint): string {
  let decimal: string;
  try {
    decimal = formatStroops(typeof stroops === "bigint" ? stroops : BigInt(stroops));
  } catch {
    decimal = "0.0000000";
  }
  const numeric = Number(decimal);
  return usdFormatter.format(Number.isFinite(numeric) ? numeric : 0);
}

/** Bank-grade headline currency, e.g. `$3,643.50 USDC`. */
export function formatUsdcHeadline(stroops: string | bigint): string {
  return `${formatUsdFromStroops(stroops)} USDC`;
}

/** Exact 7-decimal settlement notation, e.g. `3643.5000000 USDC`. */
export function formatStroopsExact(stroops: string | bigint): string {
  try {
    return `${formatStroops(typeof stroops === "bigint" ? stroops : BigInt(stroops))} USDC`;
  } catch {
    return "0.0000000 USDC";
  }
}

export function formatXlmBalance(stroops: string | bigint): string {
  try {
    return `${formatStroops(typeof stroops === "bigint" ? stroops : BigInt(stroops))} XLM`;
  } catch {
    return "0.0000000 XLM";
  }
}

export function shortenMiddle(value: string, head = 8, tail = 6): string {
  if (value.length <= head + tail + 1) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function stellarExpertContractUrl(contractId: string): string {
  return `https://stellar.expert/explorer/testnet/contract/${contractId}`;
}

export function stellarExpertTxUrl(txHash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${txHash}`;
}
