# Fix Record 02: Fystack MPC Treasury Config, Wallet Status & Live Solvency Reserve Check

- **Ticket:** `.scratch/fystack-mpc-treasury/issues/02-fystack-mpc-treasury-config-wallet-and-solvency.md`
- **Completed:** 2026-12-19

## Problem
Corporate payroll funding had no enterprise MPC custody layer or treasury reserve visibility: the app could not inspect or provision a Fystack Stellar Testnet MPC wallet, the Solvency / Reserve Check only compared leaf sums to funding totals without checking the treasury's actual USDC balance or trustline, and configuration had no Testnet-guarded Fystack section.

## Fix
- Extended the typed Zod configuration loader with a `[fystack]` section (`adapterMode`, `environment`, `apiUrl`, `apiKey`, `apiSecret`, `workspaceId`, `walletId`, `usdcAssetId`, `xlmAssetId`) plus `FYSTACK_*` environment overrides and matching `env.example.ini` placeholders. The schema requires `environment = "sandbox"`, rejects production hosts such as `api.fystack.io`/`api.production.fystack.io`, and fails fast in `live` mode when Sandbox credentials or Stellar Testnet asset IDs are missing.
- Added the public `/api/config` Fystack status projection containing only adapter mode, sandbox environment, credentials-configured boolean, and wallet-configured boolean; never API keys or secrets.
- Implemented a port-based `FystackTreasuryAdapter` with a deterministic store-backed `stub` adapter (exact integer Stroops balances, deterministic Stellar `G...` MPC address, trustline flag, stub-state control endpoint for repeatable tests) and a `live` adapter using the official `@fystack/sdk` with `Environment.Sandbox` for MPC wallet creation, Stellar address lookup, asset/balance retrieval, and explicit production-host/environment rejection.
- Added `/api/treasury` (read), `/api/treasury/provision` (provision when missing), and `/api/treasury/refresh` (refresh balances) endpoints validated with Zod, plus `/api/treasury/stub-state` restricted to stub mode for deterministic tests.
- Extended `/api/fx/solvency` to require both `sum(leaf) === fundingTotal` and `usdcBalanceStroops >= fundingTotal` with an active USDC trustline, returning structured `TREASURY_INSUFFICIENT_BALANCE` (exact `shortfallStroops`) and `TREASURY_TRUSTLINE_INACTIVE` errors; `lockBatch` now refuses to deploy/commit when treasury coverage fails.
- Upgraded the Employer Dashboard Step 03 with a Fystack MPC Treasury panel showing the Stellar `G...` address, XLM gas balance, USDC balance (human + exact Stroops), USDC trustline badge, provision action, balance refresh action, and explicit shortfall/trustline blocking feedback that also disables Lock Batch Escrow.

## Evidence
- `pnpm --filter @payroll/web typecheck` and `pnpm --filter @payroll/e2e typecheck` — passed.
- `pnpm --filter @payroll/web build` — passed.
- `pnpm --filter @payroll/zk-compliance test` — 5/5 passed.
- `pnpm --filter @payroll/e2e exec playwright test` — 51/51 passed, including `api/fystack-config.spec.ts` sandbox/testnet guards, `api/fystack-treasury.spec.ts` provisioning/refresh/solvency/insufficient-balance/trustline checks, and `browser/treasury.spec.ts` panel, refresh, and blocking feedback flows.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/web build
pnpm --filter @payroll/zk-compliance test
pnpm --filter @payroll/e2e exec playwright test
```

## Residual Risks
The live Fystack Sandbox adapter is implemented against `@fystack/sdk` (`Environment.Sandbox`) but is not exercised against real Sandbox credentials in CI; operators must supply Fystack Sandbox API key/secret, workspace ID, and Stellar Testnet XLM/USDC asset IDs in local `env.ini` for live verification. Stub balances are persisted in the local store and are intended only for deterministic testing/demo offline mode.
