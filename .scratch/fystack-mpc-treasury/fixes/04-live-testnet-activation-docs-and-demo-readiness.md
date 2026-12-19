# Fix Record 04: Live Testnet Activation Guide, Architecture Docs & Dual-Track Demo Readiness

- **Ticket:** `.scratch/fystack-mpc-treasury/issues/04-live-testnet-activation-docs-and-demo-readiness.md`
- **Completed:** 2026-12-19

## Problem
Hackathon judges and operators lacked a clear dual-track explanation of how Fystack MPC Treasury, Reflector Oracle, Trustless Work Escrow, ZK on Soroban, Passkey Smart Wallets, and OpenZeppelin Relayer work together without overlapping custody. The landing page and README did not position the project for both *Build Your Bridge* and *Stellar Payments with Fystack & Gaian*, the README had no free Stellar Testnet credential activation guide, and there was no optional live Fystack Sandbox smoke-test script for recording Testnet MPC treasury evidence.

## Fix
- Updated the landing page (`apps/web/app/page.tsx`) to present the 4/4 Build Your Bridge + Fystack Sandbox positioning, a six-layer non-overlapping responsibility grid (including explicit "never does" boundaries), a Fystack MPC treasury aggregate-funding step in the protocol flow, and updated hero/protocol copy covering Fystack corporate custody → Reflector FX → Trustless Work per-batch escrow → Soroban ZK verifier → Passkey Smart Wallet + OpenZeppelin Relayer.
- Reworked the root `README.md` with a non-overlapping architecture responsibility table, updated architecture diagram showing Fystack treasury/solvency/funding lifecycle and OpenZeppelin Relayer, new Fystack API contracts and safety invariants, and an updated 2-minute judges walkthrough incorporating the Fystack MPC Treasury panel, solvency check, idempotent lump-sum funding, pending approval refresh, Trustless Work escrow, Passkey onboarding, OpenZeppelin Relayer gasless claim, and client-side Groth16 ZK claim.
- Added a concise **Free Stellar Testnet Activation Guide** covering Fystack Sandbox credentials and Stellar Testnet XLM/USDC asset IDs, Trustless Work Devnet API key setup, OpenZeppelin Relayer Channels Testnet key generation plus Passkey Kit wallet WASM hash configuration, Reflector Pulse Testnet RPC contract configuration, Friendbot XLM and Circle Testnet USDC faucets, and the Testnet/Sandbox guardrails.
- Added the optional `scripts/fystack-sandbox-smoke.mjs` runner wired to `pnpm fystack:smoke` (`--create`, `--wallet-id=<id>`, `--json`) that strictly enforces Sandbox environment/host and Stellar Testnet before any SDK call, fails clearly with actionable missing-credential guidance when Sandbox keys are absent, validates MPC wallet lookup or creation plus Stellar `G...` address/trustline/balance inspection when configured, and remains outside offline CI.
- Added Playwright API guard tests (`e2e/api/fystack-smoke-script.spec.ts`) proving the smoke script fails clearly without Sandbox credentials and rejects production environment/host values without network access; updated `e2e/README.md` with the new API/browser Fystack specs.

## Evidence
- `pnpm --filter @payroll/web typecheck` — passed.
- `pnpm --filter @payroll/e2e typecheck` — passed.
- `pnpm --filter @payroll/zk-compliance typecheck` — passed.
- `pnpm --filter @payroll/web build` — passed, including updated landing page and all treasury/funding routes.
- `pnpm --filter @payroll/zk-compliance test` — 5/5 tests passed.
- `pnpm --filter @payroll/e2e exec playwright test` — 60/60 tests passed, including new smoke-script guard tests and full Fystack end-to-end API/browser journeys.
- `(cd contracts/zk-payroll-verifier && cargo test)` — 9/9 contract tests passed.
- `pnpm fystack:smoke` without Sandbox credentials exits non-zero with clear missing `fystack.api_key`, `fystack.api_secret`, `fystack.workspace_id` guidance (verified by automated test).

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/e2e typecheck
pnpm --filter @payroll/zk-compliance typecheck
pnpm --filter @payroll/web build
pnpm --filter @payroll/zk-compliance test
pnpm --filter @payroll/e2e exec playwright test
(cd contracts/zk-payroll-verifier && cargo test)
```

## Residual Risks
Live Fystack Sandbox, Trustless Work Devnet, OpenZeppelin Relayer Channels Testnet, and Reflector Pulse Testnet calls require external free-account credentials and are intentionally verified through optional manual smoke runs rather than headless CI; operators must populate the gitignored local `env.ini` with Sandbox/Testnet keys and asset IDs, fund the Fystack MPC treasury Stellar address via Friendbot/Circle, and run `pnpm fystack:smoke` to record live Testnet evidence. The full `[fystack]` stub placeholder block was also appended to the gitignored local `env.ini` for convenience (never committed).
