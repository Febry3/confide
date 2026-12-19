# Compliant Confidential B2B Payroll & Vendor Escrow

Stellar Testnet hackathon project for **Build Your Bridge: Hackathon** (Payments & Remittances track). Companies pay global contractors and vendors in USDC confidentially while mathematically enforcing KYC compliance on-chain using Groth16 zero-knowledge proofs on Soroban.

## Bonus Tools Integrated

| Tool | Integration |
| --- | --- |
| **ZK on Soroban** | Circom BN254 Groth16 payroll compliance circuit + Soroban verifier contract using Protocol 25 native BN254 host functions (`env.crypto().bn254()`) |
| **Trustless Work** | Swappable escrow adapter (`@trustless-work/escrow` REST live mode + deterministic stub) for deploy/fund/release lifecycle |
| **Passkey Smart Wallets** | Swappable `passkey-kit` WebAuthn adapter (stub mode for headless E2E + live browser wallet provisioning via relayer proxy route) |
| **Reflector Oracle** | Swappable Reflector Pulse price-feed adapter with Soroban RPC `lastprice` simulation + deterministic stub quotes (CLP, TRY, IDR, USD) |

## Repository Structure

```text
.
├── apps/web/                         # Next.js App Router employer dashboard, claim portal & API routes
│   ├── app/employer/                 # AI upload/audit, FX pricing, escrow lock, claim links
│   ├── app/claim/[token]/            # Passkey onboarding + client-side snarkjs ZK claim portal
│   ├── app/api/                      # /audit, /fx/*, /batches/*, /claims/*, /zk/artifacts/*
│   └── lib/                          # env.ini Zod config loader, domain services, adapters, store
├── packages/zk-compliance/           # Reusable ZK Compliance SDK (Merkle, claim credential, prover, Soroban bindings)
├── circuits/payroll_compliance.circom# Circom circuit (Merkle inclusion + KYC flag + nullifier)
├── contracts/
│   ├── zk-payroll-verifier/          # Soroban Rust verifier contract (BN254 pairing + nullifier registry)
│   └── escrow-release-hook/          # Minimal Testnet release receiver used behind verifier escrow hook
├── e2e/                              # Playwright API + browser E2E suite (real Groth16 proofs)
├── docs/                             # Glossary, ADRs, agent configuration
├── env.example.ini                   # Committed configuration template (copy to gitignored env.ini)
└── scripts/                          # ZK build/vk export helpers
```

## Architecture Diagram

```text
Employer Dashboard (Next.js)
  │
  ├─ Upload CSV / PDF / image ──► /api/audit
  │                                  └─ Read-only AI adapter (stub / generateObject+Zod)
  │                                     + Deterministic Validator (duplicates, math, KYC, caps)
  │
  ├─ Approve clean batch ──► /api/fx/quote & /api/fx/solvency
  │                                  └─ Reflector Oracle adapter (stub / Testnet Pulse RPC)
  │                                     + exact bigint stroops + 100% reserve invariant
  │
  └─ Lock Batch Escrow ──► /api/batches/lock
                             ├─ ZK Compliance SDK: secrets + Poseidon Merkle root (depth 20)
                             ├─ Trustless Work escrow adapter: deploy + fund exact total USDC
                             ├─ Soroban verifier adapter: commit_batch(root, escrow, total)
                             └─ Off-chain Private Claim Links (secret + Merkle path in URL fragment token)

Contractor Claim Portal (/claim/[token])
  │
  ├─ Parse claim credential client-side + verify committed batch root
  ├─ Passkey Smart Wallet adapter (stub / passkey-kit) ──► fresh C... smart account
  ├─ Client-side snarkjs Groth16 proof (WASM + zkey fetched from /api/zk/artifacts/*)
  │     public inputs: merkleRoot, nullifierHash, recipientAddress(field), amountUsdc
  │     private inputs: secret, kycVerified=1, batchId, pathElements[20], pathIndices[20]
  └─ /api/claims/submit ──► Soroban verifier (verify_claim)
                               ├─ root committed/active check
                               ├─ nullifierHash -> bool persistent anti-replay
                               ├─ recipientAddress binding + Groth16 pairing check
                               └─ escrow release trigger(recipient, exact amountUsdc)
```

## Local Setup

### Prerequisites

- Node.js >= 22 and pnpm 12 (`corepack`/mise works)
- Rust stable with `wasm32v1-none` target (`rustup target add wasm32v1-none`)
- Stellar CLI >= 30 (`stellar --version`)
- `circom2` and `snarkjs` are installed via pnpm workspace dependencies (no global circom install needed)

### Configure `env.ini`

```bash
cp env.example.ini env.ini
```

Generate local secrets into the gitignored `env.ini`:

```bash
# Example: generate local setup entropy + claim signing secret
node -e "const c=require('crypto'); console.log(c.randomBytes(32).toString('hex'))"
# Put values in [zk] setup_entropy / claim_signing_secret
```

For Testnet live signing, generate a deployer keypair (never commit it) and fund it via Friendbot:

```bash
node - <<'JS'
const { Keypair } = require('./apps/web/node_modules/@stellar/stellar-sdk');
const kp = Keypair.random();
console.log('deployer_public_key=' + kp.publicKey());
console.log('deployer_secret_key=' + kp.secret());
JS
curl "https://friendbot.stellar.org?addr=<deployer_public_key>"
```

Add `deployer_public_key` and `deployer_secret_key` to `[stellar]` in `env.ini`. `process.env` overrides exist for CI/hosting (e.g. `AI_PROVIDER`, `STELLAR_VERIFIER_CONTRACT_ID`, `*_ADAPTER_MODE`, `DATA_DIR`, `ENV_INI_PATH`).

> **Testnet-only guard:** The Zod config loader rejects `mainnet`/`pubnet`, requires the Testnet passphrase `Test SDF Network ; September 2015`, and requires Testnet RPC/Horizon URLs.

### Build Circuit & Trusted Setup Artifacts

```bash
pnpm zk:build
```

This compiles `circuits/payroll_compliance.circom` with `circom2`, generates a local Powers of Tau + Groth16 zkey using `[zk] setup_entropy`, exports `verification_key.json`, serializes `verification_key.bin`, and regenerates `contracts/zk-payroll-verifier/src/vk_generated.rs`.

If you change circuit/zkey artifacts, regenerate the contract cross-runtime fixture:

```bash
pnpm --filter @payroll/zk-compliance fixtures
```

### Run the App

```bash
pnpm dev
# Employer Dashboard: http://localhost:3100/employer
# Claim Portal opens from generated Private Claim Links
```

### Run Tests

```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/zk-compliance test
pnpm --filter @payroll/e2e exec playwright test
cd contracts/zk-payroll-verifier && cargo test
```

The Playwright suite starts its own Next.js dev server on port 3100 with stub adapters and runs real Groth16 proof generation in both Node and browser.

## Deployed Stellar Testnet Contracts

| Contract | Testnet Contract ID | Deployment / Verification Evidence |
| --- | --- | --- |
| **ZK Payroll Verifier** | `CDXJPJ2YHBQYMZ4XTMJOYVSCYQ47B6ZIJRM3C3WUG7U2C5CMDXB5DR6S` | WASM upload tx [`d5f0d833…f2743`](https://stellar.expert/explorer/testnet/tx/d5f0d8334b6c2f9b59c79d1cf14810058d24ca184e488d8d68559a7c7b2f2743), deploy tx [`db462519…5cb692`](https://stellar.expert/explorer/testnet/tx/db4625198573c5c0bd66a479db428432ddacdb2f06fa6a8a624f0dcd8f5cb692) |
| **Escrow Release Hook** (Testnet demo receiver behind verifier release hook) | `CBLSUXIJHAKXNOPI6ZS6O7A6UG6PTHBZMZZSB7FEX43Z56NZDB4B5WUK` | deploy tx [`ac180f82…5de9`](https://stellar.expert/explorer/testnet/tx/ac180f82e97cbe9ca5fe0171fdcf71123a2642d83cfe68bdfc40ec73a5d45de9) |

Live end-to-end verifier transactions (real Groth16 proof verified on-chain, nullifier recorded, escrow release hook invoked):

- Batch `batch-live-1797347626247` Merkle root `1ab67f1142f045ac9f6e6b1027a97b1c9ff08e595fbc01a28465d474cba6a719`
- `commit_batch` tx: https://stellar.expert/explorer/testnet/tx/deb0d107bf1039570e48481f8a201b45a8042d25f736d2596d75a032b040fd42
- `verify_claim` tx: https://stellar.expert/explorer/testnet/tx/3d7d6b290658b45780e3fe645106f09b743ea1fca145ca0719b08a170d9ee65d
- On-chain readbacks: `is_nullifier_used = true`, escrow hook `release_count = 2` (after two live demo runs)
- Full evidence JSON: `.scratch/compliant-confidential-payroll/fixes/08-live-testnet-evidence.json`

Live Reflector Pulse Testnet read-only query (Soroban RPC simulation on `CAVLP5DH2GJPZMVO7IJY4CVOD5MWEFTJFVPD2YY2FQXOQHRGHK4D6HLP`, asset `CAWH4XMRQL7AJZCXEJVRHHMT6Y7ZPFCQCSKLIFJL3AVIQNC5TSVWKQOR`, `decimals = 14`, timestamp `1797347400`) succeeded. Note: the public Testnet Pulse deployment exposes Stellar-asset feeds only; the CLP/TRY/IDR fiat symbols used in the 2-minute demo are served by the deterministic stub adapter unless a Testnet fiat feed contract is configured in `[reflector] contract_id`.

The AI extraction adapter is provider-agnostic: set `[ai] provider=openai-compatible` with any OpenAI-format endpoint (`base_url`, `api_key`, `model`, and `api_style=chat` for `/chat/completions` or `responses` for `/responses`). OpenAI, OpenRouter, Groq, Together, Ollama, LM Studio, and vLLM all work through the same adapter; legacy `provider=openai` / `openai_api_key` / `openai_model` keys remain accepted.

Live `Reflector` adapter, `Trustless Work` REST adapter, and `passkey-kit` live adapter are selected with `adapter_mode=live` in `[reflector]`, `[trustless_work]`, and `[passkey]`. Third-party credentials required for live Trustless Work / relayer submissions (`trustless_work.api_key`, `passkey.relayer_base_url` + `passkey.relayer_api_key`) are intentionally left blank in `env.example.ini`; the deterministic E2E suite exercises all application boundaries in stub mode while still generating real Groth16 proofs.

## 2-Minute Judges Demo Walkthrough

1. Start `pnpm dev` and open `http://localhost:3100/employer`.
2. Click **Load sample Q4 payroll** (`3` contractors in CLP, TRY, IDR with intentional missing-KYC anomaly) and inspect severity-tagged deterministic anomalies.
3. Click **Resolve missing KYC for INV-IDR-003** in one click; click **Approve batch**.
4. Click **Fetch Reflector FX quotes** to view live/stub oracle rates, exact per-recipient USDC/stroops, total batch USDC (`3643.5000000 USDC`), oracle timestamp, and **100% Solvent / Reserve Check passed**.
5. Click **Lock Batch Escrow** to deploy & fund the exact batch USDC total, commit only the Merkle root, display Stellar Explorer links, and generate copyable **Private Claim Links**.
6. Copy the INV-CLP-001 claim link, open it in a fresh incognito window, verify the claim summary (`1260.0000000 USDC`, batch reference), click **Sign in with Passkey**, then **Generate ZK Proof & Claim**.
7. Inspect the **ZK Proof Inspector** (Groth16 proof JSON, 256-byte Soroban proof hex, public inputs, `nullifierHash`, amount stroops), payout confirmation explorer link, and replay protection (**Already claimed** when reopening/replaying).

## Sample Data

- `apps/web/public/sample_payroll_q4.csv` and `e2e/fixtures/sample_payroll_q4.csv`
- PDF/image fixture builders in `e2e/fixtures/files.ts`
- Contract cross-runtime proof fixture in `contracts/zk-payroll-verifier/test-fixtures/claim_fixtures.json`

## Builder SDK & Documentation

See [`packages/zk-compliance/README.md`](packages/zk-compliance/README.md) for the reusable ZK Compliance SDK API reference and copy-pasteable examples.

Additional docs:

- Domain glossary: `docs/GLOSSARY.md`
- ADR 0001 (Poseidon nullifier + public-input address binding): `docs/adr/0001-poseidon-nullifier-and-address-binding.md`
- E2E suite: `e2e/README.md`
- Ticket fix records: `.scratch/compliant-confidential-payroll/fixes/`

## Security & Non-Custodial Boundaries

- The AI Auditor is strictly read/analyze-only behind an adapter interface; it never holds keys, builds signed XDR, or signs transactions.
- Individual salaries, recipient labels, and claim secrets never enter Soroban contract storage or `commit_batch` payloads; only batch ID, Merkle root, escrow linkage, and total amount are committed.
- Claim secrets stay client-side in the claim link and browser prover; `/api/claims/submit` uses a strict Zod schema that rejects extra fields such as `secret`.
- Nullifiers are recorded persistently on-chain (and in the stub verifier store for tests) to prevent double-claiming.
- Public inputs bind recipient address field and exact stroops amount, preventing relayer front-running/tampering.
