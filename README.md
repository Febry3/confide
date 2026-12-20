# Compliant Confidential B2B Payroll & Vendor Escrow

Stellar Testnet hackathon project built for both:
- **Build Your Bridge: Hackathon** — 4/4 bonus tools: **ZK on Soroban**, **Reflector Oracle**, **Trustless Work Escrow**, and **Passkey Smart Wallets + OpenZeppelin Relayer Channels**.
- **Stellar Payments with Fystack & Gaian** — corporate payroll funding through a **Fystack Sandbox MPC Treasury** on Stellar Testnet.

Companies pay global contractors and vendors in USDC confidentially while mathematically enforcing KYC compliance on-chain using Groth16 zero-knowledge proofs on Soroban. Salaries, recipient identities, Merkle leaves, and claim secrets never reach Fystack, Soroban, or the public ledger.

## Non-Overlapping Architecture

| Layer | Responsibility | Never does |
| --- | --- | --- |
| **Fystack MPC Treasury** (Fystack Sandbox) | Upstream corporate XLM/USDC custody, policy approvals, address screening, USDC trustline readiness, and one idempotent aggregate lump-sum batch funding transfer | Never receives individual salaries, recipient labels, Merkle leaves, or Claim Credentials; never acts as per-batch escrow |
| **Reflector Oracle** (Pulse Testnet) | Converts CLP/TRY/IDR/USD obligations into USDC quotes with on-chain oracle timestamp verification | Never custodies funds or signs payroll transactions |
| **Trustless Work Escrow** (Devnet) | Non-custodial per-batch USDC escrow deployed/funded for each approved batch and released on verified claims | Never holds the company's operating treasury or sees individual salaries |
| **ZK Payroll Verifier on Soroban** | Stores batch Merkle roots, verifies Groth16 BN254 proofs via Protocol 25 host functions, records `nullifierHash` anti-replay state, and triggers escrow release | Never stores recipient identities, salaries, Merkle leaves, or claim secrets |
| **Passkey Smart Wallet** (`passkey-kit`) | Seedless contractor smart account provisioned with WebAuthn biometrics for private claims | Never requires seed phrases or links the contractor wallet to the employer |
| **OpenZeppelin Relayer** (Channels Testnet) | Gasless fee-sponsored transaction submission for Passkey Smart Wallet onboarding and claims | Never custodies employer payroll funds, Fystack keys, or withdrawal permissions |
| **Read-only AI Auditor** | Structured extraction (`generateObject` + Zod) and deterministic validation for payroll CSVs and vendor invoices | Never holds keys, Fystack credentials, adapter instances, or withdrawal endpoints; cannot sign transactions |

## Payroll Operations Layer

On top of the confidential batch pipeline, Confide includes an organization-scoped payroll operations workspace:

- **Payee Directory** (`/dashboard/payees`) — saved employees, contractors and vendors with unique-per-organization email, KYC flag, payout currency, default gross amount, optional PPh 21 tax profile, CSV import with row-level errors, and one-click **Start payroll run** into `/employer`.
- **Maker/Checker Approvals** (`/dashboard/approvals`) — Payroll Draft lifecycle (`draft` → `submitted` → `approved` / `rejected` → `locked`), enforced server-side roles (Finance Admin maker, MPC Approver checker, Compliance Auditor read-only), self-approval block, required rejection reasons, approval content hash checked at lock, approval queue with totals/currencies/FX quote age/solvency/anomaly counts, member role management and one-click maker/checker/auditor demo sign-ins on `/login`.
- **Recurring Payroll Schedules** (`/dashboard/schedules`) — weekly, biweekly and monthly schedules over selected payees, pause/resume/edit/delete, Run now and Simulate next period, secured idempotent trigger endpoint, failure reasons, approver email/dashboard notifications. Schedules only ever create `submitted` drafts and never approve, lock or call Fystack transfer paths.
- **Payroll Analytics & Report Export** (`/dashboard/analytics`, `/dashboard/analytics/report`) — exact integer Stroops spend by currency, month-over-month totals, batches/payees paid, claim rate, average time to claim, unclaimed amount, anomaly counts over time, authenticated organization-scoped CSV exports (batch and date range) and print-ready PDF report view.
- **Claim Reminders & Private My Payouts** (`/my-payouts`) — configurable per-organization delay/max reminders, automatic secured trigger, manual reminders from Batch Detail, Contractor Inbox Preview records; contractor payout history lives only in browser `localStorage` with local export/clear (no server-side history endpoint).
- **Indonesian PPh 21 Estimator** — off-by-default per-organization gross-to-net estimate (monthly TER categories A/B/C, non-resident 20%, freelancer 50% DPP, no-NPWP surcharge), labelled as an estimate with regulatory basis; net becomes the Payout Leaf and withheld total stays an off-chain liability exported in CSV reports.
- **Batch Expiry, Cancellation & Escrow Refund** — optional batch expiry, `expired` status, checker-only cancellation enforced by the cancellation-enabled ZK Payroll Verifier Contract, claim rejection with `BATCH_CANCELLED`, unclaimed Trustless Work escrow refund only after on-chain cancellation, retryable refund failure state, audit links and Privacy Explorer visibility.

## Integrated Stack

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
│   └── lib/                          # env.ini Zod config loader, async domain services and adapters
├── packages/zk-compliance/           # Reusable ZK Compliance SDK (Merkle, claim credential, prover, Soroban bindings)
├── circuits/payroll_compliance.circom# Circom circuit (Merkle inclusion + KYC flag + nullifier)
├── contracts/
│   ├── zk-payroll-verifier/          # Soroban Rust verifier contract (BN254 pairing + nullifier registry)
│   └── escrow-release-hook/          # Minimal Testnet release receiver used behind verifier escrow hook
├── e2e/                              # Playwright API + browser E2E suite (real Groth16 proofs)
├── docs/                             # Glossary, ADRs, agent configuration
├── scripts/                          # ZK build/vk export helpers + optional fystack-sandbox-smoke.mjs
├── env.example.ini                   # Committed configuration template (copy to gitignored env.ini)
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

The default `[database]` section in `env.example.ini` targets a local PostgreSQL 16 container on port `5439`:

```bash
docker compose up -d postgres
# apply Drizzle SQL migrations (idempotent)
pnpm db:migrate
# optional: import an existing legacy .data/store.json snapshot (idempotent)
pnpm db:import-json -- --file=apps/web/.data/store.json
```

The dev database is `postgresql://confide:confide_local_dev@localhost:5439/confide_payroll` and the isolated E2E database is `confide_payroll_test`. For zero-Docker local runs or CI, set `database.driver=pglite` (or `DATABASE_DRIVER=pglite`) with `pglite_data_dir` / `DATABASE_PGLITE_DATA_DIR` (e.g. `memory://` or a local directory); PGlite executes the exact same Drizzle schema, SQL migrations, constraints, and transactions in-process. Database readiness is verifiable at `GET /api/health/db` (`{ status, driver, migrationsApplied }` without exposing connection credentials).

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

Add `deployer_public_key` and `deployer_secret_key` to `[stellar]` in `env.ini`. `process.env` overrides exist for CI/hosting (e.g. `AI_PROVIDER`, `STELLAR_VERIFIER_CONTRACT_ID`, `FYSTACK_ADAPTER_MODE`, `FYSTACK_ENVIRONMENT`, `*_ADAPTER_MODE`, `DATA_DIR`, `ENV_INI_PATH`, `DATABASE_DRIVER`, `DATABASE_URL`, `DATABASE_PGLITE_DATA_DIR`, `DATABASE_SSL`, `DATABASE_MAX_CONNECTIONS`, `ZK_ARTIFACTS_BASE_URL`, `SCHEDULER_SECRET`, `REMINDER_DELAY_DAYS`, `REMINDER_MAX_REMINDERS`, `TAX_ESTIMATOR_ENABLED_DEFAULT`).

### Payroll Operations Configuration Keys

All new keys are present in `env.example.ini` and parsed through the single Zod-validated loader:

| Section / Key | Env override | Purpose | Default |
| --- | --- | --- | --- |
| `[scheduler] secret` | `SCHEDULER_SECRET` | Shared secret required in `X-Scheduler-Secret` (or Bearer) for `POST /api/schedules/trigger` and `POST /api/reminders/trigger`. Generate locally into gitignored `env.ini`; never exposed to the browser. | blank (trigger rejects with 503 until configured) |
| `[reminders] default_delay_days` | `REMINDER_DELAY_DAYS` | Default days before a claim reminder is due (per-organization setting in `/dashboard/settings` overrides). | `7` |
| `[reminders] default_max_reminders` | `REMINDER_MAX_REMINDERS` | Default maximum reminders per claim (per-organization setting overrides). | `3` |
| `[tax] estimator_enabled_default` | `TAX_ESTIMATOR_ENABLED_DEFAULT` | Default Indonesian PPh 21 estimator toggle for newly created organizations; existing organizations toggle it in settings and it is off by default. | `false` |
| `[database] max_connections` | `DATABASE_MAX_CONNECTIONS` | PostgreSQL pool cap (use `3` for serverless + Supabase session pooler). | `10` |
| `[zk] artifacts_base_url` | `ZK_ARTIFACTS_BASE_URL` | Optional public Storage/CDN base URL fallback when local `circom/build` artifacts are absent. | blank |

### Scheduler Wiring Options

The secured trigger endpoints are platform-agnostic; correctness never depends on a particular scheduler because **Run now** and **Simulate next period** use the same logic. Deployment-friendly options include **Vercel Cron**, a **Supabase Scheduled Edge Function / pg_cron + pg_net**, or a generic cron/systemd timer calling `POST /api/schedules/trigger` (and `POST /api/reminders/trigger`) with the scheduler secret. Full examples and operational notes are in [`docs/scheduler-wiring.md`](docs/scheduler-wiring.md).

> **Testnet / Sandbox-only guard:** The Zod config loader rejects `mainnet`/`pubnet`, requires the Testnet passphrase `Test SDF Network ; September 2015`, requires Testnet RPC/Horizon URLs, restricts `fystack.environment` to `sandbox`, and rejects production Fystack hosts such as `api.fystack.io` at runtime. The `[fystack]` section is documented in `env.example.ini`; the default `adapter_mode=stub` works offline with zero third-party credentials.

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

All services below offer free Stellar Testnet / Sandbox access. Keep every key inside gitignored `env.ini` or local environment variables — never commit `env.ini`, secrets, or claim credentials.

### 1. Fystack Sandbox (Corporate MPC Treasury)

1. Sign up for the Fystack **Sandbox** account at <https://enterprise-sandbox.fystack.io/> (never use Production).
2. Open the dashboard to copy your **Workspace ID**, then create an API key and copy both the **API Key** and **API Secret** (HMAC credentials).
3. Enable **Stellar Testnet** in the Sandbox assets/networks view and copy the Stellar Testnet **XLM** and **USDC** asset UUIDs (or query `GET /assets` / `GET /networks` with the SDK). For Stellar Testnet USDC, use the Circle Testnet USDC issuer enabled in your Sandbox workspace.
4. Fill `[fystack]` in `env.ini` (copy keys from `env.example.ini`):

```ini
[fystack]
adapter_mode=live
environment=sandbox
api_url=https://api.enterprise-sandbox.fystack.io/api/v1
api_key=<your-sandbox-api-key>
api_secret=<your-sandbox-api-secret>
workspace_id=<your-sandbox-workspace-uuid>
wallet_id=
usdc_asset_id=<stellar-testnet-usdc-asset-uuid>
xlm_asset_id=<stellar-testnet-xlm-asset-uuid>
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
2. Set `[trustless_work]` in `env.ini`:

```ini
[trustless_work]
adapter_mode=live
api_url=https://beta.api.trustlesswork.com
api_key=<your-testnet-api-key>
escrow_factory=
```

3. Fund the `[stellar]` deployer account on Testnet via Friendbot and add a Stellar Testnet USDC trustline to it. The live V2 adapter deploys a single-release escrow, Fystack sends the single aggregate batch total to the employer address, and once that transfer reaches `EXECUTED` the V2 fund transaction deposits the aggregate total into the escrow. Pending Fystack approvals can be approved in the Sandbox dashboard and finalized with the Funding Refresh action.

### 3. OpenZeppelin Relayer Channels Testnet (Passkey Smart Wallets)

1. Open <https://channels.openzeppelin.com/testnet/gen> to generate a free Stellar Testnet Channels API key (no login required). The Testnet service base URL is `https://channels.openzeppelin.com/testnet`.
2. Upload the Passkey Kit smart-wallet WASM to Stellar Testnet and copy the returned hex WASM hash (or use the Testnet hash published for your Passkey Kit deployment):

```bash
stellar contract upload --network testnet --source <your-testnet-identity> --wasm <passkey-kit-wallet.wasm>
```

3. Set `[passkey]` in `env.ini`:

```ini
[passkey]
adapter_mode=live
wallet_wasm_hash=<64-hex-passkey-kit-wallet-wasm-hash>
relayer_base_url=<your-channels-testnet-base-url>
relayer_api_key=<your-channels-testnet-api-key>
```

4. `passkey-kit` creates a fresh `C...` smart wallet per contractor claim, and `/api/passkey/relay` forwards the signed transaction through the Channels relayer so contractors need no XLM for gas.

### 4. Reflector Pulse Testnet (FX Oracle)

1. No account is required for the public Testnet Pulse contracts. Keep `[stellar] rpc_url=https://soroban-testnet.stellar.org`.
2. Set `[reflector]` in `env.ini` to the **Testnet Fiat FX oracle** (`Other` symbol feeds):

```ini
[reflector]
adapter_mode=live
contract_id=CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W
max_age_seconds=300
```

The Testnet Fiat FX contract quotes USD base with supported fiat symbols `EUR`, `GBP`, `CHF`, `CAD`, `MXN`, `ARS`, `BRL`, `THB`, `XAU` (plus `USD` base). The public Testnet DEX feed `CAVLP5DH2GJPZMVO7IJY4CVOD5MWEFTJFVPD2YY2FQXOQHRGHK4D6HLP` only serves Stellar asset contract addresses. CLP/TRY/IDR are not published by the public Testnet fiat feed, so use supported 3-letter currencies in live CSV demos or configure a fiat feed contract that serves them; the deterministic stub adapter supports CLP/TRY/IDR for the sample Q4 demo.

### 5. Stellar Testnet Faucets & Guardrails

- **XLM (Friendbot):** `curl "https://friendbot.stellar.org?addr=<G_address>"`
- **Testnet USDC (Circle):** <https://faucet.circle.com/> → select **Stellar Testnet** → send to the Fystack MPC treasury `G...` address.
- **Testnet-only:** `[stellar] network` is locked to `testnet`, passphrase `Test SDF Network ; September 2015`, Testnet RPC/Horizon URLs, and `[fystack] environment` is locked to `sandbox`; production Fystack hosts/environments are rejected by the Zod loader.
- **Offline deterministic mode:** leave every `adapter_mode=stub` for zero-credential local demos and the Playwright suite.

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

Live Reflector Oracle Testnet read-only queries (Soroban RPC simulation, `decimals = 14`) succeeded: the Stellar DEX feed `CAVLP5DH2GJPZMVO7IJY4CVOD5MWEFTJFVPD2YY2FQXOQHRGHK4D6HLP` returned prices for Stellar asset contract addresses (e.g. `CAWH4XMRQL7AJZCXEJVRHHMT6Y7ZPFCQCSKLIFJL3AVIQNC5TSVWKQOR`), and the Fiat FX feed `CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W` returned `USD` base rates for `EUR`, `GBP`, `CHF`, `CAD`, `MXN`, `ARS`, `BRL`, `THB`, and `XAU` (`Other` symbols are encoded as Soroban Symbols per SEP-40). The CLP/TRY/IDR fiat symbols used in the sample Q4 demo are not published by the public Testnet fiat feed and use the deterministic stub adapter unless a compatible fiat feed contract is configured in `[reflector] contract_id`.

The AI extraction adapter is provider-agnostic: set `[ai] provider=openai-compatible` with any OpenAI-format endpoint (`base_url`, `api_key`, `model`, and `api_style=chat` for `/chat/completions` or `responses` for `/responses`). OpenAI, OpenRouter, Groq, Together, Ollama, LM Studio, and vLLM all work through the same adapter; legacy `provider=openai` / `openai_api_key` / `openai_model` keys remain accepted.

Live `Fystack`, `Reflector`, `Trustless Work` REST, and `passkey-kit` adapters are selected with `adapter_mode=live` in `[fystack]`, `[reflector]`, `[trustless_work]`, and `[passkey]`. When `[stellar] adapter_mode=live` and `escrow_contract_id` points at the USDC Payout Escrow contract, live batch locking funds that contract from the employer wallet after Fystack settles the aggregate transfer, and each verified claim releases USDC directly to the proof-bound passkey smart wallet. The Trustless Work V2 adapter remains available when no payout escrow contract is configured. Third-party credentials required for live Fystack Sandbox / Trustless Work / relayer submissions (`fystack.api_key`, `fystack.api_secret`, `fystack.workspace_id`, `trustless_work.api_key`, `passkey.relayer_base_url` + `passkey.relayer_api_key`) are intentionally left blank in `env.example.ini`; the deterministic E2E suite exercises all application boundaries in stub mode while still generating real Groth16 proofs.

## Sample Data

- `apps/web/public/sample_payroll_q4.csv` and `e2e/fixtures/sample_payroll_q4.csv`
- PDF/image fixture builders in `e2e/fixtures/files.ts`
- Contract cross-runtime proof fixture in `contracts/zk-payroll-verifier/test-fixtures/claim_fixtures.json`

## Builder SDK & Documentation

See [`packages/zk-compliance/README.md`](packages/zk-compliance/README.md) for the reusable ZK Compliance SDK API reference and copy-pasteable examples.

Additional docs:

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
