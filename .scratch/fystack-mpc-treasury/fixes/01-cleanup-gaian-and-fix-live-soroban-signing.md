# Fix Record 01: Clean Up Unused Gaian Dependency & Fix Live Soroban Claim Signing

- **Ticket:** `.scratch/fystack-mpc-treasury/issues/01-cleanup-gaian-and-fix-live-soroban-signing.md`
- **Completed:** 2026-12-19

## Problem
The workspace accidentally carried the unused `@gaian-network/sdk` package in `apps/web/package.json` and `pnpm-lock.yaml`. In addition, the live Stellar Testnet Soroban verifier adapter called `submitInvocation("verify_claim", args, false)`, which skipped signing the prepared fee-payer transaction before `sendTransaction`, causing live web claims to fail with an unsigned-transaction error even though CLI live demos succeeded. The domain glossary also lacked canonical definitions for the Fystack MPC Treasury and OpenZeppelin Relayer layers.

## Fix
- Removed `@gaian-network/sdk` from the web package manifest, lockfile, and local node_modules, leaving no orphaned dependency references in the workspace. Deleted the superseded brainstorming ticket under `.scratch/compliant-confidential-payroll/issues/`.
- Updated the live Soroban verifier adapter so `verify_claim` calls `submitInvocation("verify_claim", args, true)` and signs the prepared transaction with the configured Testnet deployer/fee-payer keypair.
- Added an injectable RPC/store seam to `createLiveSorobanVerifierAdapter` (no production behavior change) and a Playwright API regression test that drives `verify_claim` through a fake RPC client, asserting the sent transaction is sourced from and signed by the configured Testnet fee-payer without any live network call.
- Added canonical **Fystack MPC Treasury**, **Fystack Transfer Lifecycle**, **Trustless Work Escrow**, and **OpenZeppelin Relayer** definitions to `docs/GLOSSARY.md`, clearly separating custody, per-batch escrow, and gasless fee sponsorship.

## Evidence
- `pnpm --filter @payroll/web typecheck` — passed.
- `pnpm --filter @payroll/e2e typecheck` — passed.
- `pnpm --filter @payroll/web build` — passed.
- `pnpm --filter @payroll/zk-compliance test` — 5/5 tests passed.
- `pnpm --filter @payroll/e2e exec playwright test` — 38/38 passed, including `api/live-soroban-signing.spec.ts` verifying the live `verify_claim` transaction carries the fee-payer signature.
- `cargo test` in `contracts/zk-payroll-verifier` — 9/9 contract tests passed.
- `grep -rn -i "gaian-network\|@gaian"` over app/package/workspace files returned no matches.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/web build
pnpm --filter @payroll/zk-compliance test
pnpm --filter @payroll/e2e exec playwright test
(cd contracts/zk-payroll-verifier && cargo test)
```

## Residual Risks
The live Soroban RPC network path is verified through the injected RPC signing seam rather than a live Testnet transaction in CI. Cargo was invoked through the installed stable toolchain (`~/.rustup/toolchains/stable-aarch64-apple-darwin/bin`) because it was not on the default shell PATH.
