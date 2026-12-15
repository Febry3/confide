# Fix Record 07: Contractor Passkey Smart Wallet Onboarding & Client-Side ZK Private Claim

- **Ticket:** `.scratch/compliant-confidential-payroll/issues/07-passkey-onboarding-and-zk-private-claim.md`
- **Completed:** 2026-12-15

## Problem
Contractors had no seedless claim portal: they could not open private claim tokens in a clean browser, authenticate via a Passkey smart wallet, prove KYC-gated Merkle membership client-side, inspect the Groth16 proof/nullifier, trigger escrow payout, or see double-claim rejection.

## Fix
- Added `/claim/[token]` portal with client-side claim credential parsing and clear invalid-link errors, verified claim summary (USDC amount, batch reference, committed Merkle root match, KYC flag), Passkey Smart Wallet onboarding behind a swappable adapter (`stub-passkey` for deterministic local tests and dynamic `passkey-kit` live implementation with `/api/passkey/relay` server relay), and client-side strkey contract-address generation for stub wallets.
- Added ZK artifact delivery routes (`/api/zk/artifacts/wasm`, `zkey`, `vk`) and `@payroll/zk-compliance` subpath exports so the browser imports only browser-safe modules.
- Implemented "Generate ZK Proof & Claim" using real client-side `snarkjs` Groth16 proving via `generateClaimProof` binding committed root, nullifier, fresh passkey recipient field, and exact stroops amount; the claim request is strictly schema-validated without any `secret` field.
- Added ZK Proof Inspector showing full Groth16 proof JSON, 256-byte Soroban proof hex, public inputs, nullifierHash, payout status; added payout confirmation with Stellar Explorer link.
- Added `/api/claims/submit` with client-side proof verification (real VK), recipient-binding/front-running rejection, nullifier anti-replay persistent store, escrow release invocation, and `409 ALREADY_CLAIMED`; added `/api/claims/status` and automatic "Already claimed" state on reload/replay.
- Added public non-secret `/api/config` endpoint and `/api/passkey/relay` route.

## Evidence
- API tests pass: ZK artifacts/config served, real Groth16 proof claims once with exact `12600000000` stroops and payout explorer link, nullifier status used, replay `409 ALREADY_CLAIMED`, secret transmission rejected 400, front-running recipient tampering rejected, tampered amount rejected, unknown batch rejected.
- Browser tests pass: invalid claim token error state; full fresh-context journey includes passkey `C...` wallet onboarding, real browser Groth16 proof generation, ZK Proof Inspector payload/256-byte hex/nullifier/amount, payout explorer link, submitted request contains no secret, and second fresh-context replay shows disabled "Already claimed" state.
- Ticket-focused suite: `8 passed` (2 API + 6 browser claims tests total combined in runs; full suite validated next).

## Verification Command
```bash
bash scripts/build-zk.sh
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/e2e exec playwright test --project=api api/claims.spec.ts
pnpm --filter @payroll/e2e exec playwright test --project=browser browser/claim.spec.ts
```

## Residual Risks
- Live `passkey-kit` onboarding and relayer submission require configured Testnet wallet WASM hash and relayer credentials in `env.ini`; E2E runs use the deterministic stub Passkey adapter while proving itself is real client-side Groth16.
- Webpack emits non-fatal warnings from `ffjavascript`/`web-worker` during Next dev bundling; proof generation works in browser E2E.
