# Fix Record 06: Indonesian PPh 21 Withholding Estimator

- **Ticket:** `.scratch/payroll-operations/issues/06-pph21-withholding-estimator.md`
- **Completed:** 2026-12-20

## Problem
Indonesian employers had to compute PPh 21 withholding manually. There was no optional per-organization gross-to-net estimate, no payee tax profile integration, and no way to track withheld amounts as an off-chain liability without sending tax data to the chain or Fystack.

## Fix
- Added a pure `Pph21Estimator` interface and `indonesianPph21Estimator` implementation (`lib/tax/pph21.ts`) with exact rational/bigint arithmetic covering monthly TER Categories A/B/C, non-resident 20%, resident freelancer 50% DPP progressive Article 17 rates and the no-NPWP 20% surcharge. Official regulatory sources (PP 58/2023, PMK 168/PMK.03/2023, UU HPP 7/2021, UU PPh Pasal 26) are cited in module documentation and surfaced on every estimate surface.
- Added per-organization `taxEstimatorEnabled` (off by default, configurable via typed `[tax] estimator_enabled_default` and `TAX_ESTIMATOR_ENABLED_DEFAULT`) with a settings toggle; `tax_summary` is persisted on payroll drafts (`0006_strange_ender_wiggin.sql`).
- When enabled, draft creation/editing (manual, invoice, payee-directory and schedule sources) applies the estimator per payee using the payee tax profile: gross, estimated PPh 21 and net are stored, the net local amount becomes the Payout Leaf, and solvency remains exact. Withholding stays an off-chain liability only and is never included in Fystack or Soroban payloads.
- Added tax profile fields to the Payee Directory (only visible when enabled), estimate-labelled gross/withheld/net breakdown plus off-chain liability total in the Approval Queue, and `tax_withheld_total` in CSV report exports.

## Evidence
- `e2e/api/tax.spec.ts`: 2 tests pass covering pure calculator examples for TER A/B/C, non-resident, freelancer and no-NPWP; disabled-by-default invisibility; enabling via org settings; draft gross/net breakdown; net Payout Leaf total (`6174000000` stroops for net IDR 9,800,000); lock/Fystack exact net amount with no tax on-chain; CSV `tax_withheld_total=200000.00`.
- `e2e/browser/tax.spec.ts`: 1 test passes covering enabling the estimator in settings, adding a tax-profile payee, reviewing the estimate in the Approval Queue and checker approval/lock.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/e2e exec playwright test api/tax.spec.ts browser/tax.spec.ts --trace=off
```

## Residual Risks
- The estimator is advisory only and uses fixed month-1 TER tables without cumulative annual true-up; it does not handle January/December recalculation or filing/remittance.
- Mixed-currency drafts summarize gross/withheld/net nominal local amounts in the first item's currency; Indonesian payroll runs normally use IDR.
