import { parseDecimal } from "../fx/math";
import {
  PayeeTaxProfileSchema,
  type PayeeTaxProfile,
} from "../payees/schema";
import { TaxEstimateSchema } from "./schema";
import type { TaxCategory, TaxEstimate } from "./schema";

/**
 * Indonesian PPh 21 withholding estimator (advisory estimate only).
 *
 * Regulatory basis verified against official Indonesian tax authority sources:
 * - PP No. 58 Tahun 2023 (Pajak Penghasilan Pasal 21) — monthly TER for employees.
 * - PMK No. 168/PMK.03/2023 — monthly Effective Rate (TER) categories A/B/C tables
 *   and 50% DPP rules for non-employee (freelancer) recipients; effective 1 Jan 2024.
 *   https://ortax.org/files/peraturan/pmk-168-tahun-2023.pdf (official source:
 *   https://pajak.go.id/id/peraturan/menteri-keuangan-168tahun-2023)
 * - UU No. 7 Tahun 2021 (HPP) — Article 17 progressive brackets and Article 21(5a)
 *   20% higher withholding when a resident recipient has no NPWP.
 * - UU PPh Pasal 26 — 20% final withholding for non-resident recipients.
 *
 * This module never files or remits taxes; it calculates an exact decimal estimate
 * behind a narrow interface so the rest of the app can treat it as advisory.
 */
export type Pph21Input = {
  grossAmount: string;
  profile: PayeeTaxProfile;
  currency: string;
};

export interface Pph21Estimator {
  readonly name: string;
  estimate(input: Pph21Input): TaxEstimate;
}

type Fraction = { numerator: bigint; denominator: bigint };

type Bracket = { upTo: string | null; rate: string };

const REGULATION_SOURCE =
  "PP 58/2023; PMK 168/PMK.03/2023; UU HPP 7/2021 Pasal 17 & 21(5a); UU PPh Pasal 26";

// Monthly TER Category A (PTKP TK/0, TK/1, K/0) — PMK 168/PMK.03/2023.
const TER_CATEGORY_A: readonly Bracket[] = [
  { upTo: "5400000", rate: "0" },
  { upTo: "5650000", rate: "0.25" },
  { upTo: "5950000", rate: "0.5" },
  { upTo: "6300000", rate: "0.75" },
  { upTo: "6750000", rate: "1" },
  { upTo: "7500000", rate: "1.25" },
  { upTo: "8550000", rate: "1.5" },
  { upTo: "9650000", rate: "1.75" },
  { upTo: "10050000", rate: "2" },
  { upTo: "10350000", rate: "2.25" },
  { upTo: "10700000", rate: "2.5" },
  { upTo: "11050000", rate: "3" },
  { upTo: "11600000", rate: "3.5" },
  { upTo: "12500000", rate: "4" },
  { upTo: "13750000", rate: "5" },
  { upTo: "15100000", rate: "6" },
  { upTo: "16950000", rate: "7" },
  { upTo: "19750000", rate: "8" },
  { upTo: "24150000", rate: "9" },
  { upTo: "26450000", rate: "10" },
  { upTo: "28000000", rate: "11" },
  { upTo: "30050000", rate: "12" },
  { upTo: "32400000", rate: "13" },
  { upTo: "35400000", rate: "14" },
  { upTo: "39100000", rate: "15" },
  { upTo: "43850000", rate: "16" },
  { upTo: "47800000", rate: "17" },
  { upTo: "51400000", rate: "18" },
  { upTo: "56300000", rate: "19" },
  { upTo: "62200000", rate: "20" },
  { upTo: "68600000", rate: "21" },
  { upTo: "74500000", rate: "22" },
  { upTo: "83200000", rate: "23" },
  { upTo: "91000000", rate: "24" },
  { upTo: "96500000", rate: "25" },
  { upTo: "100500000", rate: "26" },
  { upTo: "105800000", rate: "27" },
  { upTo: "112600000", rate: "28" },
  { upTo: "120400000", rate: "29" },
  { upTo: "129000000", rate: "30" },
  { upTo: "137600000", rate: "31" },
  { upTo: "151800000", rate: "32" },
  { upTo: "169200000", rate: "33" },
  { upTo: "197100000", rate: "34" },
  { upTo: null, rate: "35" },
];

// Monthly TER Category B (PTKP K/1, K/2) — PMK 168/PMK.03/2023.
const TER_CATEGORY_B: readonly Bracket[] = [
  { upTo: "6200000", rate: "0" },
  { upTo: "6500000", rate: "0.25" },
  { upTo: "6750000", rate: "0.5" },
  { upTo: "7000000", rate: "0.75" },
  { upTo: "7250000", rate: "1" },
  { upTo: "7500000", rate: "1.25" },
  { upTo: "7750000", rate: "1.5" },
  { upTo: "8000000", rate: "1.75" },
  { upTo: "8250000", rate: "2" },
  { upTo: "8500000", rate: "2.25" },
  { upTo: "8750000", rate: "2.5" },
  { upTo: "9000000", rate: "3" },
  { upTo: "9250000", rate: "3.5" },
  { upTo: "9500000", rate: "4" },
  { upTo: "10750000", rate: "5" },
  { upTo: "11250000", rate: "6" },
  { upTo: "12250000", rate: "7" },
  { upTo: "13500000", rate: "8" },
  { upTo: "15000000", rate: "9" },
  { upTo: "16500000", rate: "10" },
  { upTo: "17750000", rate: "11" },
  { upTo: "19500000", rate: "12" },
  { upTo: "22750000", rate: "13" },
  { upTo: "25500000", rate: "14" },
  { upTo: "28000000", rate: "15" },
  { upTo: "30000000", rate: "16" },
  { upTo: "32500000", rate: "17" },
  { upTo: "35500000", rate: "18" },
  { upTo: "39500000", rate: "19" },
  { upTo: "44000000", rate: "20" },
  { upTo: "49000000", rate: "21" },
  { upTo: "54000000", rate: "22" },
  { upTo: "59000000", rate: "23" },
  { upTo: "64000000", rate: "24" },
  { upTo: "69000000", rate: "25" },
  { upTo: "74000000", rate: "26" },
  { upTo: "79000000", rate: "27" },
  { upTo: "84000000", rate: "28" },
  { upTo: "89000000", rate: "29" },
  { upTo: "94000000", rate: "30" },
  { upTo: "104000000", rate: "31" },
  { upTo: "114000000", rate: "32" },
  { upTo: "124000000", rate: "33" },
  { upTo: "139000000", rate: "34" },
  { upTo: null, rate: "35" },
];

// Monthly TER Category C (PTKP K/3) — PMK 168/PMK.03/2023.
const TER_CATEGORY_C: readonly Bracket[] = [
  { upTo: "6600000", rate: "0" },
  { upTo: "6950000", rate: "0.25" },
  { upTo: "7200000", rate: "0.5" },
  { upTo: "7400000", rate: "0.75" },
  { upTo: "7600000", rate: "1" },
  { upTo: "7850000", rate: "1.25" },
  { upTo: "8100000", rate: "1.5" },
  { upTo: "8350000", rate: "1.75" },
  { upTo: "8600000", rate: "2" },
  { upTo: "8850000", rate: "2.25" },
  { upTo: "9100000", rate: "2.5" },
  { upTo: "9350000", rate: "3" },
  { upTo: "9600000", rate: "3.5" },
  { upTo: "9850000", rate: "4" },
  { upTo: "10500000", rate: "5" },
  { upTo: "11750000", rate: "6" },
  { upTo: "12750000", rate: "7" },
  { upTo: "14000000", rate: "8" },
  { upTo: "15500000", rate: "9" },
  { upTo: "17000000", rate: "10" },
  { upTo: "18500000", rate: "11" },
  { upTo: "20500000", rate: "12" },
  { upTo: "23000000", rate: "13" },
  { upTo: "25500000", rate: "14" },
  { upTo: "28500000", rate: "15" },
  { upTo: "31500000", rate: "16" },
  { upTo: "34500000", rate: "17" },
  { upTo: "37500000", rate: "18" },
  { upTo: "41500000", rate: "19" },
  { upTo: "46000000", rate: "20" },
  { upTo: "50500000", rate: "21" },
  { upTo: "55000000", rate: "22" },
  { upTo: "59500000", rate: "23" },
  { upTo: "64000000", rate: "24" },
  { upTo: "68500000", rate: "25" },
  { upTo: "73000000", rate: "26" },
  { upTo: "77500000", rate: "27" },
  { upTo: "82000000", rate: "28" },
  { upTo: "86500000", rate: "29" },
  { upTo: "93000000", rate: "30" },
  { upTo: "100000000", rate: "31" },
  { upTo: "108000000", rate: "32" },
  { upTo: "117000000", rate: "33" },
  { upTo: "128000000", rate: "34" },
  { upTo: null, rate: "35" },
];

// Article 17 progressive annual brackets (UU HPP 7/2021) used for resident freelancers.
const ARTICLE_17_BRACKETS: readonly Bracket[] = [
  { upTo: "60000000", rate: "5" },
  { upTo: "250000000", rate: "15" },
  { upTo: "500000000", rate: "25" },
  { upTo: "5000000000", rate: "30" },
  { upTo: null, rate: "35" },
];

function compareFractions(left: Fraction, right: Fraction): number {
  const diff = left.numerator * right.denominator - right.numerator * left.denominator;
  return diff < 0n ? -1 : diff > 0n ? 1 : 0;
}

function toFraction(value: string): Fraction {
  const parsed = parseDecimal(value);
  return { numerator: parsed.numerator, denominator: parsed.denominator };
}

function addFractions(left: Fraction, right: Fraction): Fraction {
  return {
    numerator: left.numerator * right.denominator + right.numerator * left.denominator,
    denominator: left.denominator * right.denominator,
  };
}

function subFractions(left: Fraction, right: Fraction): Fraction {
  return {
    numerator: left.numerator * right.denominator - right.numerator * left.denominator,
    denominator: left.denominator * right.denominator,
  };
}

function multiplyFraction(left: Fraction, right: Fraction): Fraction {
  return {
    numerator: left.numerator * right.numerator,
    denominator: left.denominator * right.denominator,
  };
}

function percentFraction(ratePercent: string): Fraction {
  return multiplyFraction(toFraction(ratePercent), { numerator: 1n, denominator: 100n });
}

/** Round half-up to 2 decimal places as an exact integer string. */
function toFixed2(value: Fraction): string {
  const negative = value.numerator < 0n;
  const absolute = negative ? -value.numerator : value.numerator;
  const scaledNumerator = absolute * 100n;
  const rounded = (scaledNumerator + value.denominator / 2n) / value.denominator;
  const whole = rounded / 100n;
  const fraction = (rounded % 100n).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${whole.toString()}.${fraction}`;
}

function categoryForEmployee(profile: PayeeTaxProfile): "TER_CATEGORY_A" | "TER_CATEGORY_B" | "TER_CATEGORY_C" {
  if (profile.maritalStatus === "married") {
    if (profile.dependents >= 3) return "TER_CATEGORY_C";
    if (profile.dependents >= 1) return "TER_CATEGORY_B";
    return "TER_CATEGORY_A";
  }
  if (profile.dependents >= 2) return "TER_CATEGORY_B";
  return "TER_CATEGORY_A";
}

function bracketRate(brackets: readonly Bracket[], amount: Fraction): string {
  for (const bracket of brackets) {
    if (bracket.upTo === null) return bracket.rate;
    if (compareFractions(amount, toFraction(bracket.upTo)) <= 0) return bracket.rate;
  }
  return brackets[brackets.length - 1]?.rate ?? "35";
}

function progressiveTax(amount: Fraction, brackets: readonly Bracket[]): Fraction {
  let total: Fraction = { numerator: 0n, denominator: 1n };
  let lower: Fraction = { numerator: 0n, denominator: 1n };
  for (const bracket of brackets) {
    if (compareFractions(amount, lower) <= 0) break;
    const upper = bracket.upTo === null ? amount : toFraction(bracket.upTo);
    const taxableUpper = compareFractions(amount, upper) < 0 ? amount : upper;
    const slice = subFractions(taxableUpper, lower);
    total = addFractions(total, multiplyFraction(slice, percentFraction(bracket.rate)));
    if (bracket.upTo === null) break;
    lower = toFraction(bracket.upTo);
  }
  return total;
}

export const indonesianPph21Estimator: Pph21Estimator = {
  name: "pph21-ter-estimator-v1",
  estimate(input) {
    const profile = PayeeTaxProfileSchema.parse(input.profile);
    const gross = toFraction(input.grossAmount);
    if (gross.numerator <= 0n) {
      throw new Error("grossAmount must be positive");
    }
    let category: TaxCategory;
    let basis: string;
    let withheld: Fraction;

    if (profile.residentStatus === "non_resident") {
      category = "NON_RESIDENT_20_PERCENT";
      basis = "Non-resident PPh 21 final 20% of gross (UU PPh Pasal 26)";
      withheld = multiplyFraction(gross, percentFraction("20"));
    } else if (profile.employmentType === "freelancer") {
      category = "FREELANCER_50DPP";
      basis =
        "Resident freelancer (bukan pegawai): 50% of gross as DPP × Article 17 progressive rates (PMK 168/2023; PP 58/2023; UU HPP)";
      const dpp = multiplyFraction(gross, { numerator: 1n, denominator: 2n });
      withheld = progressiveTax(dpp, ARTICLE_17_BRACKETS);
      if (!profile.npwpPresent) {
        basis = `${basis}; plus 20% no-NPWP surcharge (UU PPh Pasal 21(5a))`;
        withheld = multiplyFraction(withheld, { numerator: 6n, denominator: 5n });
      }
    } else {
      category = categoryForEmployee(profile);
      const table =
        category === "TER_CATEGORY_A"
          ? TER_CATEGORY_A
          : category === "TER_CATEGORY_B"
            ? TER_CATEGORY_B
            : TER_CATEGORY_C;
      const categoryLabel =
        category === "TER_CATEGORY_A"
          ? "Category A (PTKP TK/0, TK/1, K/0)"
          : category === "TER_CATEGORY_B"
            ? "Category B (PTKP K/1, K/2)"
            : "Category C (PTKP K/3)";
      basis = `Monthly TER ${categoryLabel} applied to gross (PMK 168/PMK.03/2023; PP 58/2023)`;
      const rate = bracketRate(table, gross);
      withheld = multiplyFraction(gross, percentFraction(rate));
      if (!profile.npwpPresent) {
        basis = `${basis}; plus 20% no-NPWP surcharge (UU PPh Pasal 21(5a))`;
        withheld = multiplyFraction(withheld, { numerator: 6n, denominator: 5n });
      }
    }
    const withheldRounded = toFixed2(withheld);
    const withheldForNet = toFraction(withheldRounded);
    const net = subFractions(gross, withheldForNet);
    const netNonNegative = net.numerator < 0n ? { numerator: 0n, denominator: 1n } : net;
    const grossFixed = toFixed2(gross);
    const grossForRate = toFraction(grossFixed);
    const effectiveRatePercent =
      grossForRate.numerator > 0n
        ? Math.round(
            (Number(withheldForNet.numerator) /
              Number(withheldForNet.denominator) /
              (Number(grossForRate.numerator) / Number(grossForRate.denominator))) *
              10000,
          ) / 100
        : 0;
    return TaxEstimateSchema.parse({
      isEstimate: true,
      estimator: "PPh 21 (Indonesia) — estimate only",
      category,
      basis,
      source: REGULATION_SOURCE,
      currency: input.currency.toUpperCase(),
      grossLocalAmount: grossFixed,
      withheldLocalAmount: withheldRounded,
      netLocalAmount: toFixed2(netNonNegative),
      effectiveRatePercent,
    });
  },
};

export function defaultTaxProfileForPayeeType(
  payeeType: "employee" | "contractor" | "vendor" | undefined,
): PayeeTaxProfile {
  return PayeeTaxProfileSchema.parse({
    residentStatus: "resident",
    maritalStatus: "single",
    dependents: 0,
    npwpPresent: false,
    employmentType: payeeType === "employee" ? "employee" : "freelancer",
  });
}
