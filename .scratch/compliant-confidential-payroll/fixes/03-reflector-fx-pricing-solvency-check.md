# Fix Record 03: Live Reflector Oracle FX Pricing & 100% Solvency Verification

- **Ticket:** `.scratch/compliant-confidential-payroll/issues/03-reflector-fx-pricing-solvency-check.md`
- **Completed:** 2026-12-15

## Problem
Approved multi-currency payroll batches could not be priced into exact USDC amounts from Reflector Oracle data, stale/missing quotes did not block funding, and no deterministic 100% reserve invariant guarded escrow locking.

## Fix
- Added exact decimal/bigint stroops arithmetic (`parseDecimal`, `convertToStroops` half-up rounding, `formatStroops`, `verifySolvency`) with JSON boundaries using integer strings.
- Added swappable `ReflectorOracleAdapter`: deterministic stub with CLP/TRY/IDR/USD rates and reserved `XST`/`XNA` stale/unavailable test currencies, plus a live Testnet Pulse `lastprice` adapter using Soroban RPC simulation behind configuration.
- Added `POST /api/fx/quote` returning per-recipient rate, USDC amount, integer stroops, oracle timestamp/age/staleness, errors, total batch USDC, and solvency result; it rejects pricing while blocking audit errors remain.
- Added `POST /api/fx/solvency` enforcing `fundingTotalStroops === sum(leaf stroops)` with `422 SOLVENCY_MISMATCH` and exact difference.
- Extended the Employer Dashboard with FX quote table, freshness badges, total USDC/stroops, 100% Solvency / Reserve Check status, and disabled Lock Batch Escrow whenever quotes are stale/unavailable or the invariant fails.

## Evidence
- API tests pass for CLP/TRY/IDR quotes (`12600000000`, `12180000000`, `11655000000` stroops; total `36435000000`), fresh timestamps, stale `QUOTE_STALE`, missing `QUOTE_UNAVAILABLE`, blocking audit errors, and `SOLVENCY_MISMATCH` ±1 stroop.
- Browser tests pass for healthy FX quote display/total/solvency and disabled locking on stale/unavailable quotes.
- Full suite: `23 passed`.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/e2e exec playwright test
```

## Residual Risks
- Live Reflector Pulse reads require a funded Testnet source account in `env.ini` (`stellar.deployer_public_key`) and configured `reflector.contract_id`; default tests use the stub adapter.
- Exchange rates are decimal strings with 7-decimal stroop half-up rounding; future currency pairs with very high precision may require adjusting the rate decimal scale.
