# Fix Record 08: Stellar Testnet Deployment, Live Demo Verification & Builder SDK Docs

- **Ticket:** `.scratch/compliant-confidential-payroll/issues/08-testnet-deployment-live-demo-and-sdk-docs.md`
- **Completed:** 2026-12-15

## Problem
The project needed a live Stellar Testnet verifier deployment, a real on-chain proof verification demo, documented Testnet contract IDs/evidence, complete local setup and architecture docs, and a builder-ready SDK guide.

## Fix
- Generated a local Stellar Testnet deployer keypair into gitignored `env.ini` and funded it via Friendbot (public address `GAUMBZ3YTWVCDH37KBZIULVXJAJRNKCUQCC5TC4HUFZ4NNG2QXGASDP6`; secret never committed).
- Deployed the compiled `zk-payroll-verifier` WASM to Stellar Testnet with embedded BN254 verifying key (`CDXJPJ2YHBQYMZ4XTMJOYVSCYQ47B6ZIJRM3C3WUG7U2C5CMDXB5DR6S`) and recorded the public Contract ID in `env.ini`, `env.example.ini`, and `README.md`.
- Added and deployed a minimal Testnet escrow release hook contract (`CBLSUXIJHAKXNOPI6ZS6O7A6UG6PTHBZMZZSB7FEX43Z56NZDB4B5WUK`) implementing the verifier's `release_funds(recipient, amount, claim_ref)` trigger for the live end-to-end claim transaction.
- Added `packages/zk-compliance/scripts/live-testnet-demo.ts` to build a 3-recipient batch, commit only its Merkle root via `commit_batch`, generate a real Groth16 proof via the SDK, submit `verify_claim` live on Stellar Testnet, and read back nullifier/release state plus a live Reflector Pulse Testnet price query.
- Wrote root `README.md` (setup, architecture diagram, deployed Contract IDs, live tx evidence, 2-minute judges walkthrough, adapter modes, security boundaries), `packages/zk-compliance/README.md` (API reference + copy-paste examples), updated `e2e/README.md`, `docs/adr/README.md`, and kept `env.example.ini` up to date.

## Evidence
- Verifier WASM upload tx: `d5f0d8334b6c2f9b59c79d1cf14810058d24ca184e488d8d68559a7c7b2f2743` (WASM hash `c8d4fc302adc20bd708ca7c3903bc8537ed7b9f34a3aedd7c379d807052726d3`).
- Verifier deploy tx: `db4625198573c5c0bd66a479db428432ddacdb2f06fa6a8a624f0dcd8f5cb692`; live readback `verification_key_len = 772`.
- Escrow hook deploy tx: `ac180f82e97cbe9ca5fe0171fdcf71123a2642d83cfe68bdfc40ec73a5d45de9`.
- Live end-to-end verifier claim (real proof, `batch-live-1797347626247`, root `1ab67f1142f045ac9f6e6b1027a97b1c9ff08e595fbc01a28465d474cba6a719`):
  - `commit_batch`: https://stellar.expert/explorer/testnet/tx/deb0d107bf1039570e48481f8a201b45a8042d25f736d2596d75a032b040fd42
  - `verify_claim`: https://stellar.expert/explorer/testnet/tx/3d7d6b290658b45780e3fe645106f09b743ea1fca145ca0719b08a170d9ee65d
  - readbacks: `is_nullifier_used = true`, escrow hook `release_count = 2` (two live runs)
  - Evidence JSON: `.scratch/compliant-confidential-payroll/fixes/08-live-testnet-evidence.json`
- Live Reflector Pulse Testnet read-only query on `CAVLP5DH2GJPZMVO7IJY4CVOD5MWEFTJFVPD2YY2FQXOQHRGHK4D6HLP` for Stellar asset `CAWH4XMRQL7AJZCXEJVRHHMT6Y7ZPFCQCSKLIFJL3AVIQNC5TSVWKQOR` returned `priceRaw = 45333085158`, `decimals = 14`, timestamp `1797347400`.
- Verification suite: `37` Playwright E2E tests passed (API + browser, including real client-side Groth16 proving), `5` SDK real-crypto tests passed, `9` Soroban contract cross-runtime tests passed, `pnpm typecheck` passed, production `next build` passed.

## Verification Command
```bash
bash scripts/build-zk.sh
pnpm --filter @payroll/zk-compliance fixtures
pnpm typecheck
pnpm --filter @payroll/zk-compliance test
pnpm --filter @payroll/e2e exec playwright test
(cd contracts/zk-payroll-verifier && PATH="$HOME/.rustup/toolchains/stable-aarch64-apple-darwin/bin:$PATH" cargo test)
pnpm --filter @payroll/zk-compliance exec tsx scripts/live-testnet-demo.ts
```

## Residual Risks
- Public Reflector Pulse on Stellar Testnet exposes Stellar-asset feeds only; CLP/TRY/IDR fiat feeds are not published there, so the default 2-minute demo prices those three fiat currencies with the deterministic stub adapter. Live Reflector adapter/query was verified against an available Testnet Pulse asset feed.
- Live Trustless Work REST deploy/fund/release and live Passkey Kit relayer submission require third-party credentials (`trustless_work.api_key`, `passkey.relayer_base_url` / `passkey.relayer_api_key`, and Testnet wallet WASM hash) that are not available in this environment; they are implemented behind the swappable adapters and `env.example.ini` placeholders, while all E2E tests use the deterministic stub adapters and real Groth16 proofs. Live verifier commit/claim/release-hook transactions were executed on Stellar Testnet.
- The Testnet escrow release hook is a minimal receiver used to prove the on-chain release trigger on Testnet; production settlement should point the verifier's escrow contract linkage at the Trustless Work escrow adapter deployment once credentials/factory configuration are available.
- The health/indexer/webhook observability for production deployment and a multi-party trusted setup ceremony remain hackathon follow-ups.
