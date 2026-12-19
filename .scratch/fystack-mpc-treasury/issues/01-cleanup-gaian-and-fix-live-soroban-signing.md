# 01: Clean Up Unused Gaian Dependency & Fix Live Soroban Claim Signing

**What to build:** Restore a clean workspace dependency graph by removing the unused Gaian SDK package added during brainstorming, fix the live Stellar Testnet Soroban verifier adapter so `verify_claim` properly signs its fee-payer transaction before submission to Soroban RPC (matching the verified Testnet demonstration behavior), and update the domain glossary with canonical definitions for **Fystack MPC Treasury** and **OpenZeppelin Relayer** so downstream tickets share consistent ubiquitous language.

**Blocked by:** None (can start immediately)

**Status:** done

**Labels:** bug, enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/fystack-mpc-treasury/fixes/01-cleanup-gaian-and-fix-live-soroban-signing.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [x] The unused `@gaian-network/sdk` dependency is removed from the web package manifest and workspace lockfile, leaving zero orphaned Gaian references.
- [x] The live Soroban verifier adapter signs prepared `verify_claim` transactions using the configured Testnet fee-payer keypair before calling `sendTransaction`, preventing unsigned-transaction failures when running the web app in live Stellar Testnet mode.
- [x] Automated test coverage verifies that live `verify_claim` transaction preparation invokes signing with the configured Testnet keypair (without requiring live network calls in CI).
- [x] The domain glossary defines **Fystack MPC Treasury** (upstream corporate XLM/USDC MPC custody and policy-gated batch funding) and **OpenZeppelin Relayer** (gasless fee-sponsored submission powering Passkey Smart Wallets), distinguishing both clearly from **Trustless Work Escrow**.
- [x] Typechecking (`tsc --noEmit`), ZK SDK tests, Soroban contract tests, and the existing Playwright E2E suite all pass with zero regressions.
