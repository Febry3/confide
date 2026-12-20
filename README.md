<div align="center">

# Confide

**Compliant Confidential B2B Payroll & Vendor Escrow on Stellar**

Pay global contractors and vendors in USDC without publishing a single salary — while proving, in zero knowledge, that every payout is KYC-compliant.

`Stellar Testnet only` · `Soroban ZK (Groth16 / BN254)` · `Passkey wallets` · `Non-custodial escrow`

Built for the **Build Your Bridge: Hackathon** (4/4 bonus tools: ZK on Soroban, Trustless Work, Passkey Smart Wallets, Reflector Oracle) and **Stellar Payments with Fystack & Gaian**.

</div>

---

## Demo

- Landing-page product film: [`demos/confide-45s-social-cut.mp4`](demos/confide-45s-social-cut.mp4)
- Kinetic hero film: [`demos/confide-hero-demo.mp4`](demos/confide-hero-demo.mp4)
- Full operations walkthrough: [`demos/confide-payroll-operations-demo.webm`](demos/confide-payroll-operations-demo.webm)

## Hackathon tracks

Confide is submitted to two tracks.

### 1. Build Your Bridge: Hackathon (Stellar Chile, Stellar Türkiye, Rise In)

> Build on Stellar in any of these areas: **Payments & Remittances**, **DeFi & Savings**, or **Open / Builder Tools**. Using two or more ecosystem tools (Reflector, Trustless Work, Passkey Kit / Smart Wallets, ZK on Soroban) earns a bonus. Prizes: 1st 600 USDC · 2nd 300 USDC · 3rd 200 USDC.

| Requirement | How Confide meets it |
| --- | --- |
| **Area: Payments & Remittances** (primary) | Cross-border B2B payroll and vendor payouts in USDC for contractors paid in CLP, TRY and IDR. |
| **Area: Open / Builder Tools** (secondary) | The `packages/zk-compliance` SDK (Merkle builder, claim credentials, browser Groth16 prover, Soroban verifier bindings) is reusable by other Stellar builders. See [`packages/zk-compliance/README.md`](packages/zk-compliance/README.md). |
| **Bonus: 2+ ecosystem tools** | **All four are integrated (4/4).** |
| ↳ **ZK on Soroban** | Circom Groth16 (BN254) compliance circuit, verified on-chain by the Soroban verifier using Protocol 25 BN254 host functions, with a nullifier registry. |
| ↳ **Trustless Work** | Non-custodial per-batch escrow: deploy, fund and release through the `@trustless-work/escrow` adapter. |
| ↳ **Passkey Kit / Smart Wallets** | `passkey-kit` creates a fresh `C...` smart wallet from Face ID / Touch ID for each claim, with no seed phrase. Fees are sponsored through an OpenZeppelin Relayer. |
| ↳ **Reflector** | Reflector oracle quotes (with timestamp and staleness checks) price CLP/TRY/IDR/USD obligations into exact USDC stroops. |

Each integration has a `stub` and a `live` mode. See [Free Stellar Testnet Activation Guide](#free-stellar-testnet-activation-guide) and [Deployed Stellar Testnet Contracts](#deployed-stellar-testnet-contracts) for what runs live on Testnet.

### 2. Stellar Payments with Fystack & Gaian

> Build a payments or remittances app on Stellar using the Fystack or Gaian APIs. Use Fystack for MPC wallets and custody with XLM and USDC, or Gaian to let users pay local QR codes and bank accounts with crypto on Stellar. The project must integrate at least one of these APIs.

| Requirement | How Confide meets it |
| --- | --- |
| **Payments or remittances app on Stellar** | Confidential USDC payroll and vendor escrow on Stellar Testnet. |
| **Integrates at least one API** | **Fystack** (official `@fystack/sdk`, `Environment.Sandbox`). |
| **MPC wallets and custody with XLM and USDC** | The corporate treasury is a Fystack Sandbox MPC wallet on Stellar Testnet. The app provisions it, reads XLM and USDC balances and the USDC trustline, and gates batch locking on `mpcUsdc >= batchTotal`. |
| **Funding flow** | One idempotent aggregate USDC transfer (`X-Idempotency-Key` derived from the batch ID) moves funds from the MPC treasury into the escrow. It follows the full lifecycle (`PENDING_APPROVAL` to `EXECUTED`, with `FAILED` and `CANCELLED` aborting cleanly). The Merkle root is committed only after `EXECUTED`. |
| **Privacy boundary** | Fystack receives only the aggregate total, destination, asset and an opaque batch reference. It never sees salaries, recipients, Merkle leaves or claim credentials. |
| **Gaian** | Not integrated. Confide uses Fystack for this track. |

Setup steps for Fystack Sandbox are in [Free Stellar Testnet Activation Guide](#1-fystack-sandbox-corporate-mpc-treasury), and the API surface is in [Fystack MPC Treasury APIs & Safety Invariants](#fystack-mpc-treasury-apis--safety-invariants).

## Contents

- [Demo](#demo) · [Hackathon tracks](#hackathon-tracks) · [The problem](#the-problem)
- [Products](#products)
- [Core mechanisms](#core-mechanisms)
- [How a payout flows](#how-a-payout-flows)
- [Who does what](#who-does-what)
- [Tech stack](#tech-stack)
- [Repository structure](#repository-structure) · [Architecture](#architecture-diagram)
- [Local setup](#local-setup) · [Testnet activation guide](#free-stellar-testnet-activation-guide)
- [Demo walkthroughs](#2-minute-judges-demo-walkthrough) · [Deployed contracts](#deployed-stellar-testnet-contracts)
- [Builder SDK & docs](#builder-sdk--documentation) · [Security boundaries](#security--non-custodial-boundaries)

## The problem

On a public ledger every salary, vendor rate and recipient wallet is visible to competitors. Privacy mixers solve that but are unusable for businesses that must enforce KYC. And finance teams still reconcile messy multi-currency CSVs and invoices by hand, while contractors fight seed phrases just to get paid.

**Confide keeps amounts and identities off-chain, proves compliance on-chain, and removes crypto friction for the recipient.**

## Products

| Product | Who it is for | What it does |
| --- | --- | --- |
| **Employer Workspace** (`/employer`) | Finance teams | Upload CSV/PDF/image → AI audit with anomaly flags → live FX + solvency check → lock the batch into escrow → distribute private claim links. |
| **Contractor Claim Portal** (`/claim/[token]`) | Contractors & vendors | Open a private link, sign in with Face ID / Touch ID, generate a ZK proof in the browser and receive USDC in a fresh wallet. No extension, no seed phrase. |
| **Privacy Explorer** (`/dashboard/privacy`) | Finance, auditors, judges | Side-by-side view of what the public chain sees (root, total, nullifiers) vs. the redacted private vault. |
| **Payroll Operations Suite** (`/dashboard/*`) | Finance orgs | Payee Directory, Maker/Checker approvals, recurring schedules, analytics & CSV/PDF export, claim reminders, PPh 21 estimator, batch expiry & refund. |
| **My Payouts** (`/my-payouts`) | Contractors | Device-local payout history (never stored server-side) with export/clear. |
| **ZK Compliance SDK** (`packages/zk-compliance`) | Stellar builders | Reusable Merkle builder, claim credentials, browser Groth16 prover and Soroban verifier bindings. |

<details>
<summary><b>Payroll Operations Suite details</b></summary>

- **Payee Directory** (`/dashboard/payees`) — employees, contractors and vendors with per-org unique email, KYC flag, payout currency, default gross, optional PPh 21 profile, CSV import with row-level errors and one-click **Start payroll run**.
- **Maker/Checker Approvals** (`/dashboard/approvals`) — Payroll Draft lifecycle `draft → submitted → approved/rejected → locked`, server-enforced roles (Finance Admin maker, MPC Approver checker, Compliance Auditor read-only), self-approval block, approval content hash verified at lock.
- **Recurring Schedules** (`/dashboard/schedules`) — weekly/biweekly/monthly, Run now / Simulate next period, secured idempotent trigger. Schedules only create `submitted` drafts; they never approve, lock or move funds.
- **Analytics & Reports** (`/dashboard/analytics`) — exact integer-stroop spend by currency, month-over-month, claim rate, time-to-claim, unclaimed balance, anomaly trends, CSV export and print-ready PDF view.
- **Claim Reminders** — configurable delay/max count, automatic trigger, manual reminders from Batch Detail.
- **Indonesian PPh 21 Estimator** — off by default per org (TER A/B/C, non-resident 20%, freelancer 50% DPP, no-NPWP surcharge); net becomes the payout leaf, withholding is an off-chain liability.
- **Batch Expiry, Cancellation & Refund** — checker-only on-chain cancellation, claims rejected with `BATCH_CANCELLED`, unclaimed escrow refunded only after cancellation.

</details>

## Core mechanisms

| # | Mechanism | How it works | Why it matters |
| --- | --- | --- | --- |
| 1 | **Zero-knowledge compliance proof** | A Circom circuit (Groth16 over BN254) proves Merkle membership, `kycVerified == 1` and a valid nullifier. Proofs are generated in the contractor's browser with `snarkjs` and verified on Soroban using Protocol 25 native BN254 host functions. | Compliance is enforced by math, not by trusting a database — without revealing who is paid or how much. |
| 2 | **Private Merkle commitment** | Each payout is a Poseidon leaf `Poseidon(secret, amount, kycFlag, batchId)` in a depth-20 tree. Only the 32-byte root, aggregate total and escrow link go on-chain. | Salaries and recipient identities never touch the ledger. |
| 3 | **Nullifier anti-replay + public-input binding** | The proof's public inputs bind `merkleRoot`, `nullifierHash`, recipient address and exact stroops amount. Nullifiers are stored on-chain (and in a Postgres primary-key table). | No double claims, no relayer front-running or amount tampering. |
| 4 | **Passkey smart wallets + gasless relay** | `passkey-kit` creates a fresh `C...` Soroban smart wallet from WebAuthn biometrics; OpenZeppelin Relayer Channels sponsors the fees. | Zero seed phrases and zero XLM needed by the contractor; payout wallet is unlinkable to the employer. |
| 5 | **Read-only AI auditor + deterministic validation** | `generateObject` + Zod extracts rows from CSV/PDF/image, then TypeScript re-checks duplicates, math, KYC and policy caps. The AI has no keys, no signing, no treasury access. | AI speeds up intake, but correctness never depends on a probabilistic model. |
| 6 | **Oracle FX pricing + exact solvency** | Reflector oracle quotes (with on-chain timestamp / staleness check) convert CLP/TRY/IDR/USD into integer stroops (`bigint`). Lock is blocked unless `sum(leaves) === funding total` and the treasury balance and USDC trustline cover it. | No rounding drift and no under-funded batches. |
| 7 | **Layered custody** | Fystack MPC treasury sends one idempotent aggregate transfer → Trustless Work / USDC payout escrow holds funds → only the verifier contract can release each claim. | Treasury, escrow and release authority are separated; none sees individual salaries. |
| 8 | **Maker/Checker governance** | Server-enforced roles, approval content hash checked at lock, self-approval blocked, immutable audit log. | Finance-grade controls around every batch. |
| 9 | **Testnet-only guard & swappable adapters** | A single Zod config loader rejects mainnet/pubnet and Fystack production hosts. Every integration (AI, Reflector, Trustless Work, Passkey, Fystack, Soroban) sits behind a port with `stub` and `live` modes. | Safe by default; deterministic offline E2E with real Groth16 proofs. |

## How a payout flows

```mermaid
flowchart LR
  A[Upload CSV / PDF] --> B[AI audit + deterministic checks]
  B --> C[Approve clean batch]
  C --> D[Reflector FX + solvency check]
  D --> E[Fystack MPC aggregate funding]
  E --> F[Trustless Work escrow]
  F --> G[Poseidon Merkle root committed on Soroban]
  G --> H[Private claim links]
  H --> I[Passkey sign-in]
  I --> J[Browser Groth16 proof]
  J --> K[Soroban verifies, records nullifier]
  K --> L[USDC released to fresh wallet]
```

## Who does what

| Layer | Responsibility | Never does |
| --- | --- | --- |
| **Fystack MPC Treasury** (Fystack Sandbox) | Upstream corporate XLM/USDC custody, policy approvals, address screening, USDC trustline readiness, and one idempotent aggregate lump-sum batch funding transfer | Never receives individual salaries, recipient labels, Merkle leaves, or Claim Credentials; never acts as per-batch escrow |
| **Reflector Oracle** (Pulse Testnet) | Converts CLP/TRY/IDR/USD obligations into USDC quotes with on-chain oracle timestamp verification | Never custodies funds or signs payroll transactions |
| **Trustless Work Escrow** (Devnet) | Non-custodial per-batch USDC escrow deployed/funded for each approved batch and released on verified claims | Never holds the company's operating treasury or sees individual salaries |
| **ZK Payroll Verifier on Soroban** | Stores batch Merkle roots, verifies Groth16 BN254 proofs via Protocol 25 host functions, records `nullifierHash` anti-replay state, and triggers escrow release | Never stores recipient identities, salaries, Merkle leaves, or claim secrets |
| **Passkey Smart Wallet** (`passkey-kit`) | Seedless contractor smart account provisioned with WebAuthn biometrics for private claims | Never requires seed phrases or links the contractor wallet to the employer |
| **OpenZeppelin Relayer** (Channels Testnet) | Gasless fee-sponsored transaction submission for Passkey Smart Wallet onboarding and claims | Never custodies employer payroll funds, Fystack keys, or withdrawal permissions |
| **Read-only AI Auditor** | Structured extraction (`generateObject` + Zod) and deterministic validation for payroll CSVs and vendor invoices | Never holds keys, Fystack credentials, adapter instances, or withdrawal endpoints; cannot sign transactions |

## Tech stack

| Tool | Integration |
| --- | --- |
| **Fystack MPC Treasury** | Swappable `FystackTreasuryAdapter` — deterministic PostgreSQL-backed `stub` mode for offline E2E + `live` mode using official `@fystack/sdk` with `Environment.Sandbox` for Stellar Testnet XLM/USDC wallet provisioning, trustline/balance inspection, idempotent aggregate batch funding, and withdrawal lifecycle polling |
| **ZK on Soroban** | Circom BN254 Groth16 payroll compliance circuit + Soroban verifier contract using Protocol 25 native BN254 host functions (`env.crypto().bn254()`) |
| **Trustless Work** | Swappable escrow adapter (`@trustless-work/escrow` REST live mode + deterministic stub) for deploy/fund/release lifecycle |
| **Passkey Smart Wallets** | Swappable `passkey-kit` WebAuthn adapter (stub mode for headless E2E + live browser wallet provisioning via relayer proxy route) |
| **OpenZeppelin Relayer** | Channels Testnet relayer proxy route (`/api/passkey/relay`) sponsors gasless Passkey Smart Wallet submissions through `passkey-kit/server` |
| **Reflector Oracle** | Swappable Reflector Pulse price-feed adapter with Soroban RPC `lastprice` simulation + deterministic stub quotes (CLP, TRY, IDR, USD) |

## Repository Structure

```text
.
├── apps/web/                         # Next.js App Router employer dashboard, claim portal & API routes
│   ├── app/employer/                 # AI upload/audit, Fystack treasury panel, FX pricing, escrow lock, claim links
│   ├── app/claim/[token]/            # Passkey onboarding + client-side snarkjs ZK claim portal
│   ├── app/api/                      # /audit, /fx/*, /treasury/*, /batches/*, /claims/*, /invoices/*, /emails/*, /dashboard/*, /health/db
│   ├── lib/db/                       # Drizzle schema, pg/PGlite client bootstrap, repositories, seeds, legacy import
│   ├── drizzle/                      # Generated versioned PostgreSQL SQL migrations
│   └── lib/                          # .env / Zod config loader, async domain services and adapters
├── packages/zk-compliance/           # Reusable ZK Compliance SDK (Merkle, claim credential, prover, Soroban bindings)
├── circuits/payroll_compliance.circom# Circom circuit (Merkle inclusion + KYC flag + nullifier)
├── contracts/
│   ├── zk-payroll-verifier/          # Soroban Rust verifier contract (BN254 pairing + nullifier registry)
│   └── escrow-release-hook/          # Minimal Testnet release receiver used behind verifier escrow hook
├── e2e/                              # Playwright API + browser E2E suite (real Groth16 proofs)
├── docs/                             # Glossary, ADRs, agent configuration
├── scripts/                          # ZK build/vk export helpers + optional fystack-sandbox-smoke.mjs
├── .env.example                   # Committed configuration template (copy to gitignored .env)
└── package.json
```

## Architecture Diagram

```text
Employer Dashboard (Next.js)
  │
  ├─ Upload CSV / PDF / image ──► /api/audit
  │                                  └─ Read-only AI adapter (stub / OpenAI-compatible generateObject+Zod)
  │                                     + Deterministic Validator (duplicates, math, KYC, caps)
  │                                     (zero access to Fystack credentials or withdrawal endpoints)
  │
  ├─ Approve clean batch ──► /api/fx/quote & /api/fx/solvency & /api/treasury*
  │                                  ├─ Reflector Oracle adapter (stub / Testnet Pulse RPC)
  │                                  │    + exact bigint stroops
  │                                  └─ Fystack MPC Treasury adapter (stub / @fystack/sdk Sandbox)
  │                                       + /api/treasury (read), /provision, /refresh
  │                                       + exact USDC balance + active trustline coverage gate
  │                                       + hard 100% leaf-sum invariant AND mpcUsdc >= batchTotal
  │
  └─ Lock Batch Escrow ──► /api/batches/lock
                             ├─ ZK Compliance SDK: secrets + Poseidon Merkle root (depth 20)
                             ├─ Trustless Work escrow adapter: deploy per-batch escrow destination
                             ├─ Fystack MPC Treasury adapter: single idempotent aggregate USDC withdrawal
                             │    (X-Idempotency-Key derived from batch ID; payload = total + destination + asset + opaque batch ref only)
                             │    ├─ PENDING_APPROVAL / QUEUED / FUNDING_GAS / PROCESSING -> HTTP 202 pending
                             │    │    └─ /api/batches/[batchId]/funding/refresh polls until terminal state
                             │    ├─ FAILED / CANCELLED -> abort cleanly (no root, no claims, no debit)
                             │    └─ EXECUTED -> continue
                             ├─ Soroban verifier adapter: commit_batch(root, escrow, total) only after EXECUTED
                             └─ Off-chain Private Claim Links (secret + Merkle path in URL fragment token)

Contractor Claim Portal (/claim/[token])
  │
  ├─ Parse claim credential client-side + verify committed batch root
  ├─ Passkey Smart Wallet adapter (stub / passkey-kit) ──► fresh C... smart account
  │     └─ OpenZeppelin Relayer Channels gasless relay (/api/passkey/relay)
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

### Local PostgreSQL (Docker) or Embedded PGlite

The default database settings in `.env.example` target a local PostgreSQL 16 container on port `5439`:

```bash
docker compose up -d postgres
# apply Drizzle SQL migrations (idempotent)
pnpm db:migrate
# optional: import an existing legacy .data/store.json snapshot (idempotent)
pnpm db:import-json -- --file=apps/web/.data/store.json
```

The dev database is `postgresql://confide:confide_local_dev@localhost:5439/confide_payroll` and the isolated E2E database is `confide_payroll_test`. For zero-Docker local runs or CI, set `DATABASE_DRIVER=pglite` with `DATABASE_PGLITE_DATA_DIR` (e.g. `memory://` or a local directory); PGlite executes the exact same Drizzle schema, SQL migrations, constraints, and transactions in-process. Database readiness is verifiable at `GET /api/health/db` (`{ status, driver, migrationsApplied }` without exposing connection credentials).

### Configure `.env`

```bash
cp .env.example .env
```

For Vercel deployment (project root `apps/web`, environment variable checklist, Cron and ZK artifact setup), see [`docs/vercel-deployment.md`](docs/vercel-deployment.md).

Generate local secrets into the gitignored `.env`:

```bash
# Example: generate local setup entropy + claim signing secret
node -e "const c=require('crypto'); console.log(c.randomBytes(32).toString('hex'))"
# Put values in ZK_SETUP_ENTROPY / ZK_CLAIM_SIGNING_SECRET
```

For Testnet live signing, generate a deployer keypair (never commit it) and fund it via Friendbot:

```bash
node - <<'JS'
const { Keypair } = require('./apps/web/node_modules/@stellar/stellar-sdk');
const kp = Keypair.random();
console.log('STELLAR_DEPLOYER_PUBLIC_KEY=' + kp.publicKey());
console.log('STELLAR_DEPLOYER_SECRET_KEY=' + kp.secret());
JS
curl "https://friendbot.stellar.org?addr=<STELLAR_DEPLOYER_PUBLIC_KEY>"
```

Add `STELLAR_DEPLOYER_PUBLIC_KEY` and `STELLAR_DEPLOYER_SECRET_KEY` to `.env`. Environment variables override `.env` for CI/hosting (e.g. `AI_PROVIDER`, `STELLAR_VERIFIER_CONTRACT_ID`, `FYSTACK_ADAPTER_MODE`, `FYSTACK_ENVIRONMENT`, `*_ADAPTER_MODE`, `DATA_DIR`, `ENV_FILE_PATH`, `DATABASE_DRIVER`, `DATABASE_URL`, `DATABASE_PGLITE_DATA_DIR`, `DATABASE_SSL`, `DATABASE_MAX_CONNECTIONS`, `ZK_ARTIFACTS_BASE_URL`, `SCHEDULER_SECRET`, `REMINDER_DELAY_DAYS`, `REMINDER_MAX_REMINDERS`, `TAX_ESTIMATOR_ENABLED_DEFAULT`).

### Payroll Operations Configuration Keys

All new keys are present in `.env.example` and parsed through the single Zod-validated loader:

| Variable | Purpose | Default |
| --- | --- | --- |
| `SCHEDULER_SECRET` | Shared secret required in `X-Scheduler-Secret` (or Bearer) for `POST /api/schedules/trigger` and `POST /api/reminders/trigger`. Generate locally into gitignored `.env`; never exposed to the browser. | blank (trigger rejects with 503 until configured) |
| `REMINDER_DELAY_DAYS` | Default days before a claim reminder is due (per-organization setting in `/dashboard/settings` overrides). | `7` |
| `REMINDER_MAX_REMINDERS` | Default maximum reminders per claim (per-organization setting overrides). | `3` |
| `TAX_ESTIMATOR_ENABLED_DEFAULT` | Default Indonesian PPh 21 estimator toggle for newly created organizations; existing organizations toggle it in settings and it is off by default. | `false` |
| `DATABASE_MAX_CONNECTIONS` | PostgreSQL pool cap (use `3` for serverless + Supabase session pooler). | `10` |
| `ZK_ARTIFACTS_BASE_URL` | Optional public Storage/CDN base URL fallback when local `circom/build` artifacts are absent. | blank |

### Scheduler Wiring Options

The secured trigger endpoints are platform-agnostic; correctness never depends on a particular scheduler because **Run now** and **Simulate next period** use the same logic. Deployment-friendly options include **Vercel Cron**, a **Supabase Scheduled Edge Function / pg_cron + pg_net**, or a generic cron/systemd timer calling `POST /api/schedules/trigger` (and `POST /api/reminders/trigger`) with the scheduler secret. Full examples and operational notes are in [`docs/scheduler-wiring.md`](docs/scheduler-wiring.md).

> **Testnet / Sandbox-only guard:** The Zod config loader rejects `mainnet`/`pubnet`, requires the Testnet passphrase `Test SDF Network ; September 2015`, requires Testnet RPC/Horizon URLs, restricts `FYSTACK_ENVIRONMENT` to `sandbox`, and rejects production Fystack hosts such as `api.fystack.io` at runtime. The Fystack variables are documented in `.env.example`; the default `FYSTACK_ADAPTER_MODE=stub` works offline with zero third-party credentials.

### Build Circuit & Trusted Setup Artifacts

```bash
pnpm zk:build
```

This compiles `circuits/payroll_compliance.circom` with `circom2`, generates a local Powers of Tau + Groth16 zkey using `ZK_SETUP_ENTROPY`, exports `verification_key.json`, serializes `verification_key.bin`, and regenerates `contracts/zk-payroll-verifier/src/vk_generated.rs`.

If you change circuit/zkey artifacts, regenerate the contract cross-runtime fixture:

```bash
pnpm --filter @payroll/zk-compliance fixtures
```

### Run the App

```bash
pnpm dev
# Employer Dashboard: http://localhost:3100/employer
# Design System Storybook: http://localhost:3100/design-system
# Claim Portal opens from generated Private Claim Links
```

The living design system (tokens, components, charts, motion and dashboard patterns) is documented in [`docs/design-system.md`](docs/design-system.md).

### Run Tests

```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/web build
pnpm --filter @payroll/zk-compliance test
pnpm --filter @payroll/e2e exec playwright test
cd contracts/zk-payroll-verifier && cargo test
```

The Playwright suite starts its own Next.js dev server on port 3100 with stub adapters (`FYSTACK_ADAPTER_MODE=stub`, etc.) and runs real Groth16 proof generation in both Node and browser. By default it runs against an isolated file-backed embedded `pglite` database per test run (migrations auto-applied); export `DATABASE_URL=postgresql://confide:confide_local_dev@localhost:5439/confide_payroll_test` to target PostgreSQL via `pg` instead. The optional live Fystack smoke check never runs in CI.

## Free Stellar Testnet Activation Guide

All services below offer free Stellar Testnet / Sandbox access. Keep every key inside gitignored `.env` or local environment variables — never commit `.env`, secrets, or claim credentials.

### 1. Fystack Sandbox (Corporate MPC Treasury)

1. Sign up for the Fystack **Sandbox** account at <https://enterprise-sandbox.fystack.io/> (never use Production).
2. Open the dashboard to copy your **Workspace ID**, then create an API key and copy both the **API Key** and **API Secret** (HMAC credentials).
3. Enable **Stellar Testnet** in the Sandbox assets/networks view and copy the Stellar Testnet **XLM** and **USDC** asset UUIDs (or query `GET /assets` / `GET /networks` with the SDK). For Stellar Testnet USDC, use the Circle Testnet USDC issuer enabled in your Sandbox workspace.
4. Fill the Fystack variables in `.env` (copy keys from `.env.example`):

```dotenv
FYSTACK_ADAPTER_MODE=live
FYSTACK_ENVIRONMENT=sandbox
FYSTACK_API_URL=https://api.enterprise-sandbox.fystack.io/api/v1
FYSTACK_API_KEY=<your-sandbox-api-key>
FYSTACK_API_SECRET=<your-sandbox-api-secret>
FYSTACK_WORKSPACE_ID=<your-sandbox-workspace-uuid>
FYSTACK_WALLET_ID=
FYSTACK_USDC_ASSET_ID=<stellar-testnet-usdc-asset-uuid>
FYSTACK_XLM_ASSET_ID=<stellar-testnet-xlm-asset-uuid>
```

5. Provision or inspect the MPC treasury wallet:
   - Employer Dashboard → **Provision MPC Treasury Wallet** (or `POST /api/treasury/provision`), or
   - `pnpm fystack:smoke --create` to create/lookup the Sandbox MPC wallet and record Testnet evidence.
6. Fund the Stellar Testnet `G...` treasury address:
   - **XLM gas via Friendbot:** `curl "https://friendbot.stellar.org?addr=<treasury_G_address>"`
   - **USDC trustline:** enable the Stellar Testnet USDC trustline for the Fystack Sandbox MPC wallet (Fystack Sandbox supports Stellar trustline opt-in). The dashboard shows **USDC trustline active** only when ready.
   - **Testnet USDC via Circle faucet:** open <https://faucet.circle.com/>, select **Stellar Testnet**, and send Testnet USDC to `<treasury_G_address>`.
7. Refresh balances in the Employer Dashboard or call `POST /api/treasury/refresh`; the Solvency / Reserve Check will show exact USDC/Stroops coverage and block locking with the exact shortfall if underfunded.

Optional live Sandbox smoke check (offline CI is unaffected; fails clearly without Sandbox credentials or if a production environment/host is supplied):

```bash
pnpm fystack:smoke            # lookup existing MPC wallet + inspect balances
pnpm fystack:smoke --create   # create an MPC wallet in Sandbox if none exists
pnpm fystack:smoke --json     # machine-readable Testnet evidence output
```

### 2. Trustless Work Devnet (Per-Batch Escrow)

1. Open the Trustless Work Backoffice at <https://backoffice.trustlesswork.com/>, connect a Stellar wallet, complete your profile/use case, then go to **API Keys** and generate a key. Backoffice keys currently authenticate against the V2 Core API on Stellar Testnet (`https://beta.api.trustlesswork.com`). Save the key immediately; it is shown only once.
2. Set the Trustless Work variables in `.env`:

```dotenv
TRUSTLESS_WORK_ADAPTER_MODE=live
TRUSTLESS_WORK_API_URL=https://beta.api.trustlesswork.com
TRUSTLESS_WORK_API_KEY=<your-testnet-api-key>
TRUSTLESS_WORK_ESCROW_FACTORY=
```

3. Fund the Stellar Testnet deployer account (`STELLAR_DEPLOYER_PUBLIC_KEY`) via Friendbot and add a Stellar Testnet USDC trustline to it. The live V2 adapter deploys a single-release escrow, Fystack sends the single aggregate batch total to the employer address, and once that transfer reaches `EXECUTED` the V2 fund transaction deposits the aggregate total into the escrow. Pending Fystack approvals can be approved in the Sandbox dashboard and finalized with the Funding Refresh action.

### 3. OpenZeppelin Relayer Channels Testnet (Passkey Smart Wallets)

1. Open <https://channels.openzeppelin.com/testnet/gen> to generate a free Stellar Testnet Channels API key (no login required). The Testnet service base URL is `https://channels.openzeppelin.com/testnet`.
2. Upload the Passkey Kit smart-wallet WASM to Stellar Testnet and copy the returned hex WASM hash (or use the Testnet hash published for your Passkey Kit deployment):

```bash
stellar contract upload --network testnet --source <your-testnet-identity> --wasm <passkey-kit-wallet.wasm>
```

3. Set the Passkey variables in `.env`:

```dotenv
PASSKEY_ADAPTER_MODE=live
PASSKEY_WALLET_WASM_HASH=<64-hex-passkey-kit-wallet-wasm-hash>
PASSKEY_RELAYER_BASE_URL=<your-channels-testnet-base-url>
PASSKEY_RELAYER_API_KEY=<your-channels-testnet-api-key>
```

4. `passkey-kit` creates a fresh `C...` smart wallet per contractor claim, and `/api/passkey/relay` forwards the signed transaction through the Channels relayer so contractors need no XLM for gas.

### 4. Reflector Pulse Testnet (FX Oracle)

1. No account is required for the public Testnet Pulse contracts. Keep `STELLAR_RPC_URL=https://soroban-testnet.stellar.org`.
2. Set the Reflector variables in `.env` to the **Testnet Fiat FX oracle** (`Other` symbol feeds):

```dotenv
REFLECTOR_ADAPTER_MODE=live
REFLECTOR_CONTRACT_ID=CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W
REFLECTOR_MAX_AGE_SECONDS=300
```

The Testnet Fiat FX contract quotes USD base with supported fiat symbols `EUR`, `GBP`, `CHF`, `CAD`, `MXN`, `ARS`, `BRL`, `THB`, `XAU` (plus `USD` base). The public Testnet DEX feed `CAVLP5DH2GJPZMVO7IJY4CVOD5MWEFTJFVPD2YY2FQXOQHRGHK4D6HLP` only serves Stellar asset contract addresses. CLP/TRY/IDR are not published by the public Testnet fiat feed, so use supported 3-letter currencies in live CSV demos or configure a fiat feed contract that serves them; the deterministic stub adapter supports CLP/TRY/IDR for the sample Q4 demo.

### 5. Stellar Testnet Faucets & Guardrails

- **XLM (Friendbot):** `curl "https://friendbot.stellar.org?addr=<G_address>"`
- **Testnet USDC (Circle):** <https://faucet.circle.com/> → select **Stellar Testnet** → send to the Fystack MPC treasury `G...` address.
- **Testnet-only:** `STELLAR_NETWORK` is locked to `testnet`, passphrase `Test SDF Network ; September 2015`, Testnet RPC/Horizon URLs, and `FYSTACK_ENVIRONMENT` is locked to `sandbox`; production Fystack hosts/environments are rejected by the Zod loader.
- **Offline deterministic mode:** leave every `*_ADAPTER_MODE=stub` for zero-credential local demos and the Playwright suite.

## 2-Minute Judges Demo Walkthrough

1. Start `pnpm dev` and open `http://localhost:3100/employer`.
2. Click **Load sample Q4 payroll** (`3` contractors in CLP, TRY, IDR with intentional missing-KYC anomaly) and inspect severity-tagged deterministic anomalies. Note the AI Auditor is strictly read-only and has no Fystack access.
3. Click **Resolve missing KYC for INV-IDR-003** in one click; click **Approve batch**.
4. Click **Fetch Reflector FX quotes** to view live/stub oracle rates, exact per-recipient USDC/stroops, total batch USDC (`3643.5000000 USDC`), oracle timestamp, and **100% Solvent / Reserve Check passed**. Inspect the **Fystack MPC Treasury** panel: Stellar Testnet `G...` address, XLM gas balance, USDC balance in USDC + exact Stroops, **USDC trustline active** badge, and the refresh action.
5. Click **Lock Batch Escrow**:
   - In live mode the backend initiates one idempotent aggregate Fystack MPC USDC withdrawal (`X-Idempotency-Key` tied to the batch ID) from the corporate MPC treasury into the Trustless Work escrow; Fystack sees only the aggregate total, destination, asset ID, and opaque batch reference.
   - If Fystack returns `PENDING_APPROVAL`, the **Fystack MPC Funding Pending Approval** panel shows the transfer ID, idempotency key, lifecycle badge, and **Refresh Fystack Transfer Status** button; the Merkle root is committed on Soroban and claim links are issued only once the transfer reaches `EXECUTED`. A `FAILED`/`CANCELLED` transfer aborts cleanly with no root or claim links.
   - On `EXECUTED`, the batch view shows the **Fystack MPC Funding** card (transfer ID, idempotency key, lifecycle status badge, aggregate USDC/Stroops, Stellar Testnet Explorer link) alongside Trustless Work Escrow, Soroban Merkle root commitment details, and copyable **Private Claim Links**.
6. Copy the INV-CLP-001 claim link, open it in a fresh incognito window, verify the claim summary (`1260.0000000 USDC`, batch reference), click **Sign in with Passkey** (Passkey Smart Wallet; gasless via OpenZeppelin Relayer in live mode), then **Generate ZK Proof & Claim**.
7. Inspect the **ZK Proof Inspector** (Groth16 proof JSON, 256-byte Soroban proof hex, public inputs, `nullifierHash`, amount stroops), payout confirmation explorer link, and replay protection (**Already claimed** when reopening/replaying).

## Payroll Operations Demo Script (Judges)

1. On `/login` use **Demo Maker** (`demo.maker@confide.test`), **Demo Checker** (`demo.checker@confide.test`), **Demo Auditor** (`demo.auditor@confide.test`) or the legacy **Enter Demo Workspace** dual-role sign-in.
2. **Settings → Org & Compliance**: inspect member role assignment / invite, reminder delay & max count, and optionally enable the Indonesian PPh 21 estimator (off by default).
3. **Payee Directory** (`/dashboard/payees`): add employees/vendors or import a CSV roster (row-level errors reject the whole import); select active payees and click **Start payroll run** to load audited rows into `/employer`.
4. **Recurring Payroll** (`/dashboard/schedules`): create a weekly/biweekly/monthly schedule over selected payees, then click **Simulate next period** (or **Run now**). A `submitted` Payroll Draft is generated through the same audit/KYC/FX/treasury checks; approvers receive Sandbox email + dashboard notification, and nothing is approved or locked automatically.
5. **Approval Queue** (`/dashboard/approvals`): as **Demo Checker**, review totals, currencies, FX quote age, solvency and anomaly counts, then **Approve draft** and **Lock Batch Escrow**. Approving your own draft is blocked; editing an approved draft invalidates the approval hash; auditors see read-only views.
6. **Batch Detail**: dispatch Confidential Payout Claim Emails, use **Send Reminder** / **Remind All Unclaimed** (reminders stop after claim or at the cap), set an expiry, and for an expired batch with unclaimed leaves click **Cancel Expired Batch & Refund Unclaimed Escrow** (checker only; cancellation tx + refund tx links appear in the audit log and Privacy Explorer).
7. Open a **Private Claim Link** in an incognito window, sign in with a Passkey, generate the Groth16 proof and claim; the success panel links to **My Payouts** (`/my-payouts`) where the device-local history can be exported or cleared.
8. **Payroll Analytics** (`/dashboard/analytics`): view spend by currency, month-over-month totals, claim rate, average time to claim, unclaimed balance and anomaly counts; export batch or date-range CSV and open the print-ready `/dashboard/analytics/report` view (Save as PDF). Every export is recorded in the Compliance Audit Log.

## Fystack MPC Treasury APIs & Safety Invariants

- `GET /api/treasury` — read validated wallet summary (`adapter`, `walletId`, `stellarAddress`, `xlmBalanceStroops`, `usdcBalanceStroops`, `usdcBalance`, `usdcTrustlineActive`, `network: "testnet"`).
- `POST /api/treasury/provision` — provision a Stellar Testnet MPC wallet when none is configured.
- `POST /api/treasury/refresh` — refresh exact integer Stroops balances/trustline status.
- `POST /api/fx/solvency` — verifies `sum(leaf) === fundingTotal` AND `usdcBalanceStroops >= fundingTotal` with an active USDC trustline; rejects with `TREASURY_INSUFFICIENT_BALANCE` (exact `shortfallStroops`) or `TREASURY_TRUSTLINE_INACTIVE`.
- `POST /api/batches/lock` — returns `201` completed or `202` pending approval; `POST /api/batches/[batchId]/funding/refresh` polls the Fystack transfer lifecycle (`PENDING_APPROVAL`, `QUEUED`, `FUNDING_GAS`, `PROCESSING`, `EXECUTED`, `FAILED`, `CANCELLED`) and finalizes the Merkle commit only on `EXECUTED`.
- `/api/config` exposes only non-sensitive Fystack metadata (`adapterMode`, `environment`, configured booleans) — never `apiKey`, `apiSecret`, or workspace secrets.
- Stub-only test controls at `/api/treasury/stub-state` are disabled in live mode and let Playwright deterministically set balances, trustline status, and pending/failed/cancelled transfer behavior.

## Deployed Stellar Testnet Contracts

| Contract | Testnet Contract ID | Deployment / Verification Evidence |
| --- | --- | --- |
| **ZK Payroll Verifier** | `CCG747GSJA627BWSLEVGZB4AR52HWHRC2FMNQOULAFRY46SNHS67GWDX` | Testnet redeploy (cancellation-enabled WASM): WASM upload tx [`08ed4ef1…90c6`](https://stellar.expert/explorer/testnet/tx/08ed4ef14e940f16b81ae29fc8458c8a3c1972c2f79084066ad57f793f9d90c6), deploy tx [`0858a492…b1ff`](https://stellar.expert/explorer/testnet/tx/0858a492b51cc53b66d5c4d1d9444bba310f91fed2014f400d0ad91055b4b1ff). Previous contract ID: `CATQYMVPTDVYT6YRPTB543O52KQYWM2AV2DVO5ZTEMMHDL2HITE5VUG6`. |
| **USDC Payout Escrow** (holds Testnet USDC, receives aggregate batch funding, verifier-only `release_funds` transfers each claim directly to the proof-bound recipient smart wallet) | `CBHRR3PRJMO3WH3DEQQXS6SW7GWJWFU7HKN72TVDMRO2W3NDESOA7V4W` | deploy tx [`a4e6126c…86b7`](https://stellar.expert/explorer/testnet/tx/a4e6126c967cd61af8d4be56ff71a7e6c00afecf51c1a8421404d791838186b7). Previous record-only hook: `CBLSUXIJHAKXNOPI6ZS6O7A6UG6PTHBZMZZSB7FEX43Z56NZDB4B5WUK`. |

Live end-to-end verifier transactions (real Groth16 proof verified on-chain, nullifier recorded, escrow release hook invoked):

- Batch `batch-live-1797347626247` Merkle root `1ab67f1142f045ac9f6e6b1027a97b1c9ff08e595fbc01a28465d474cba6a719`
- `commit_batch` tx: https://stellar.expert/explorer/testnet/tx/deb0d107bf1039570e48481f8a201b45a8042d25f736d2596d75a032b040fd42
- `verify_claim` tx: https://stellar.expert/explorer/testnet/tx/3d7d6b290658b45780e3fe645106f09b743ea1fca145ca0719b08a170d9ee65d
- On-chain readbacks: `is_nullifier_used = true`, escrow hook `release_count = 2` (after two live demo runs)
- Full evidence JSON: `.scratch/compliant-confidential-payroll/fixes/08-live-testnet-evidence.json`

Live Reflector Oracle Testnet read-only queries (Soroban RPC simulation, `decimals = 14`) succeeded: the Stellar DEX feed `CAVLP5DH2GJPZMVO7IJY4CVOD5MWEFTJFVPD2YY2FQXOQHRGHK4D6HLP` returned prices for Stellar asset contract addresses (e.g. `CAWH4XMRQL7AJZCXEJVRHHMT6Y7ZPFCQCSKLIFJL3AVIQNC5TSVWKQOR`), and the Fiat FX feed `CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W` returned `USD` base rates for `EUR`, `GBP`, `CHF`, `CAD`, `MXN`, `ARS`, `BRL`, `THB`, and `XAU` (`Other` symbols are encoded as Soroban Symbols per SEP-40). The CLP/TRY/IDR fiat symbols used in the sample Q4 demo are not published by the public Testnet fiat feed and use the deterministic stub adapter unless a compatible fiat feed contract is configured in `REFLECTOR_CONTRACT_ID`.

The AI extraction adapter is provider-agnostic: set `AI_PROVIDER=openai-compatible` with any OpenAI-format endpoint (`AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, and `AI_API_STYLE=chat` for `/chat/completions` or `responses` for `/responses`). OpenAI, OpenRouter, Groq, Together, Ollama, LM Studio, and vLLM all work through the same adapter; legacy `provider=openai` / `OPENAI_API_KEY` / `AI_OPENAI_MODEL` keys remain accepted.

Live `Fystack`, `Reflector`, `Trustless Work` REST, and `passkey-kit` adapters are selected with `FYSTACK_ADAPTER_MODE=live`, `REFLECTOR_ADAPTER_MODE=live`, `TRUSTLESS_WORK_ADAPTER_MODE=live`, and `PASSKEY_ADAPTER_MODE=live`. When `STELLAR_ADAPTER_MODE=live` and `STELLAR_ESCROW_CONTRACT_ID` points at the USDC Payout Escrow contract, live batch locking funds that contract from the employer wallet after Fystack settles the aggregate transfer, and each verified claim releases USDC directly to the proof-bound passkey smart wallet. The Trustless Work V2 adapter remains available when no payout escrow contract is configured. Third-party credentials required for live Fystack Sandbox / Trustless Work / relayer submissions (`FYSTACK_API_KEY`, `FYSTACK_API_SECRET`, `FYSTACK_WORKSPACE_ID`, `TRUSTLESS_WORK_API_KEY`, `PASSKEY_RELAYER_BASE_URL` + `PASSKEY_RELAYER_API_KEY`) are intentionally left blank in `.env.example`; the deterministic E2E suite exercises all application boundaries in stub mode while still generating real Groth16 proofs.

## Sample Data

- `apps/web/public/sample_payroll_q4.csv` and `e2e/fixtures/sample_payroll_q4.csv`
- PDF/image fixture builders in `e2e/fixtures/files.ts`
- Contract cross-runtime proof fixture in `contracts/zk-payroll-verifier/test-fixtures/claim_fixtures.json`

## Builder SDK & Documentation

See [`packages/zk-compliance/README.md`](packages/zk-compliance/README.md) for the reusable ZK Compliance SDK API reference and copy-pasteable examples.

Additional docs:

- LLM-readable project summary: [`apps/web/public/llms.txt`](apps/web/public/llms.txt) (served at `/llms.txt`)
- Domain glossary: `docs/GLOSSARY.md`
- ADR 0001 (Poseidon nullifier + public-input address binding): `docs/adr/0001-poseidon-nullifier-and-address-binding.md`
- ADR 0002 (PostgreSQL + Drizzle ORM persistence with pg / PGlite): `docs/adr/0002-postgresql-drizzle-persistence.md`
- ADR 0003 (Employer-authorized batch cancellation + escrow refund, verifier contract redeploy): `docs/adr/0003-batch-cancellation-and-escrow-refund.md`
- Scheduler wiring (Vercel Cron / Supabase / generic cron): `docs/scheduler-wiring.md`
- Payroll operations demo script: `docs/demo-script.md`
- E2E suite: `e2e/README.md`
- Ticket fix records: `.scratch/fystack-mpc-treasury/fixes/`

## Security & Non-Custodial Boundaries

- **Fystack privacy boundary:** Fystack MPC Treasury API calls and persisted transfer records receive only the single aggregate batch USDC total, destination address, asset identifier, and opaque batch reference — never individual salaries, contractor identities, Merkle leaves, or Claim Credentials.
- **AI Auditor isolation:** The AI Auditor is strictly read/analyze-only behind an adapter interface; it never holds keys, builds signed XDR, or accesses Fystack credentials, adapter instances, or withdrawal endpoints.
- **Custody separation:** Fystack is the upstream corporate MPC treasury; Trustless Work is the per-batch non-custodial escrow; OpenZeppelin Relayer only sponsors contractor gas fees and never controls treasury funds.
- **On-chain confidentiality:** Individual salaries, recipient labels, and claim secrets never enter Soroban contract storage or `commit_batch` payloads; only batch ID, Merkle root, escrow linkage, and total amount are committed after Fystack funding reaches `EXECUTED`.
- **Claim secrets stay client-side:** Claim secrets remain in the private claim link and browser prover; `/api/claims/submit` uses a strict Zod schema that rejects extra fields such as `secret`.
- **Anti-replay:** Nullifiers are recorded persistently on-chain and in the PostgreSQL `nullifiers` primary-key table inside a claim transaction to prevent double-claiming.
- **Public input binding:** Public inputs bind recipient address field and exact stroops amount, preventing relayer front-running/tampering.
- **Strict Testnet/Sandbox guard:** The Zod config loader and optional Fystack smoke script reject Mainnet/Pubnet and Fystack Production environments/hosts at runtime.
