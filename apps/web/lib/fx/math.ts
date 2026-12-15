const STROOPS_DECIMALS = 7;
const STROOPS_SCALE = 10n ** BigInt(STROOPS_DECIMALS);

export type Fraction = { numerator: bigint; denominator: bigint };

function expandExponent(value: string): string {
  const trimmed = value.trim();
  if (!/[eE]/.test(trimmed)) return trimmed;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) throw new Error(`Invalid decimal: ${value}`);
  return parsed.toFixed(18).replace(/0+$/, "").replace(/\.$/, "");
}

export function numberToDecimalString(value: number): string {
  if (!Number.isFinite(value)) throw new Error(`Invalid number: ${value}`);
  return expandExponent(value.toString());
}

export function parseDecimal(value: string): Fraction {
  const expanded = expandExponent(value);
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(expanded);
  if (!match) throw new Error(`Invalid decimal value: ${value}`);
  const sign = match[1] === "-" ? -1n : 1n;
  const whole = match[2] ?? "0";
  const fractional = match[3] ?? "";
  const digits = `${whole}${fractional}`;
  const numerator = sign * BigInt(digits || "0");
  const denominator = 10n ** BigInt(fractional.length);
  return { numerator, denominator };
}

/** Exact conversion: localAmount * rate * 10^7, rounded half-up to integer stroops. */
export function convertToStroops(localAmount: string, rate: string): bigint {
  const amount = parseDecimal(localAmount);
  const quote = parseDecimal(rate);
  if (amount.numerator < 0n || quote.numerator <= 0n) {
    throw new Error("Local amount and rate must be positive");
  }
  const numerator = amount.numerator * quote.numerator * STROOPS_SCALE;
  const denominator = amount.denominator * quote.denominator;
  return (numerator + denominator / 2n) / denominator;
}

export function formatStroops(stroops: bigint): string {
  const negative = stroops < 0n;
  const absolute = negative ? -stroops : stroops;
  const whole = absolute / STROOPS_SCALE;
  const fractional = (absolute % STROOPS_SCALE).toString().padStart(STROOPS_DECIMALS, "0");
  return `${negative ? "-" : ""}${whole.toString()}.${fractional}`;
}

export function parseStroopsInteger(value: string): bigint {
  if (!/^-?\d+$/.test(value)) throw new Error(`Invalid stroops integer: ${value}`);
  return BigInt(value);
}

export function sumStroops(values: readonly bigint[]): bigint {
  return values.reduce((total, value) => total + value, 0n);
}

export function sumStroopsStrings(values: readonly string[]): bigint {
  return sumStroops(values.map(parseStroopsInteger));
}

export type SolvencyResult = {
  balanced: boolean;
  leafSumStroops: string;
  fundingTotalStroops: string;
  differenceStroops: string;
};

export function verifySolvency(
  leafAmountsStroops: readonly string[],
  fundingTotalStroops: string,
): SolvencyResult {
  const leafSum = sumStroopsStrings(leafAmountsStroops);
  const funding = parseStroopsInteger(fundingTotalStroops);
  const difference = funding - leafSum;
  return {
    balanced: difference === 0n,
    leafSumStroops: leafSum.toString(),
    fundingTotalStroops: funding.toString(),
    differenceStroops: difference.toString(),
  };
}
