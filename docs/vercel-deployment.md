# Deploying to Vercel

Confide is a Next.js App Router monorepo package (`apps/web`) with Node.js API routes. It can be deployed to Vercel with a hosted PostgreSQL database (for example Supabase) and environment variables configured in the Vercel project.

## 1. Project settings

| Setting | Value |
| --- | --- |
| Root Directory | `apps/web` |
| Framework Preset | Next.js |
| Install Command | default (`pnpm install` from the workspace root) |
| Build Command | default (`pnpm --filter @payroll/web build` / `next build --webpack`) |
| Output Directory | default (`.next`) |
| Node.js Version | 20.9 or newer (Next.js 16 requirement) |

`apps/web/vercel.json` defines the Cron jobs used by the scheduler endpoints.

## 2. Environment variables

Local configuration lives in gitignored `.env` and is **not uploaded to Vercel**. Add the variables below in **Vercel Project → Settings → Environment Variables** (Production, and Preview if needed). Values from a local `.env` can be reused for secrets; every variable in `.env.example` maps to the same uppercase name in Vercel.

### Required core

| Variable | Notes |
| --- | --- |
| `APP_BASE_URL` | Public production URL, e.g. `https://<project>.vercel.app` (HTTPS enables secure session cookies and correct claim links). |
| `APP_SESSION_SECRET` | Long random HMAC secret for session cookies. |
| `DATABASE_DRIVER` | `postgres` |
| `DATABASE_URL` | Hosted PostgreSQL connection string (e.g. Supabase pooler URL). |
| `DATABASE_SSL` | `require` for a publicly trusted CA, or `no-verify` with the Supabase session pooler. |
| `DATABASE_MAX_CONNECTIONS` | `3` (keep low for serverless; consider the Supabase transaction pooler on port `6543` if you have concurrent function instances). |
| `SCHEDULER_SECRET` | Shared secret for `POST/GET /api/schedules/trigger` and `/api/reminders/trigger`. |
| `CRON_SECRET` | Set to the **same value** as `SCHEDULER_SECRET`; Vercel Cron sends it as `Authorization: Bearer <CRON_SECRET>`. |

### Adapters and integrations

Set these to match the local `.env` (all adapter modes accept `stub` or `live`):

- **AI:** `AI_PROVIDER`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, `AI_API_STYLE`, `AI_POLICY_CAP_USD`.
  - `AI_BASE_URL` must be a public HTTPS endpoint. A local endpoint such as `http://127.0.0.1:<port>/v1` is unreachable from Vercel — set `AI_PROVIDER=stub` or use a public provider.
- **Stellar Testnet:** `STELLAR_NETWORK=testnet`, `STELLAR_RPC_URL`, `STELLAR_NETWORK_PASSPHRASE`, `STELLAR_HORIZON_URL`, `STELLAR_VERIFIER_CONTRACT_ID`, `STELLAR_ESCROW_CONTRACT_ID`, `STELLAR_ESCROW_DEPLOY_TX_HASH`, `STELLAR_USDC_ASSET_ISSUER`, `STELLAR_DEPLOYER_IDENTITY`, `STELLAR_DEPLOYER_PUBLIC_KEY`, `STELLAR_DEPLOYER_SECRET_KEY`, `STELLAR_ADAPTER_MODE`.
- **Reflector FX:** `REFLECTOR_ADAPTER_MODE`, `REFLECTOR_CONTRACT_ID`, `REFLECTOR_MAX_AGE_SECONDS`.
- **Trustless Work:** `TRUSTLESS_WORK_ADAPTER_MODE`, `TRUSTLESS_WORK_API_URL`, `TRUSTLESS_WORK_API_KEY`, `TRUSTLESS_WORK_ESCROW_FACTORY`.
- **Passkey:** `PASSKEY_ADAPTER_MODE`, `PASSKEY_WALLET_WASM_HASH`, `PASSKEY_RELAYER_BASE_URL`, `PASSKEY_RELAYER_API_KEY`.
- **Email (Resend or Gmail SMTP):** `EMAIL_ADAPTER_MODE`, `EMAIL_PROVIDER` (`resend` or `gmail`).
  - Resend (`EMAIL_PROVIDER=resend`): `EMAIL_RESEND_API_KEY`, `EMAIL_FROM_EMAIL`, `EMAIL_FROM_NAME`. Live Resend mode requires a sender on a domain verified in Resend; `payroll@confide.test` will not pass verification.
  - Gmail SMTP (`EMAIL_PROVIDER=gmail`): `GMAIL_USERNAME`, `GMAIL_APP_PASSWORD` (a Google App Password, not the account password), `GMAIL_FROM_NAME` (sender display name), `GMAIL_SMTP_TIMEOUT` (default `30s`). The envelope sender is `GMAIL_USERNAME <GMAIL_FROM_NAME>` via `smtp.gmail.com:465` (TLS).
- **Fystack Sandbox:** `FYSTACK_ADAPTER_MODE`, `FYSTACK_ENVIRONMENT=sandbox`, `FYSTACK_API_URL`, `FYSTACK_API_KEY`, `FYSTACK_API_SECRET`, `FYSTACK_WORKSPACE_ID`, `FYSTACK_WALLET_ID`, `FYSTACK_USDC_ASSET_ID`, `FYSTACK_XLM_ASSET_ID`.
- **ZK:** `ZK_ADAPTER_MODE`, `ZK_ARTIFACTS_BASE_URL`, `ZK_CIRCUIT_ARTIFACTS_DIR`, `ZK_CIRCUIT_DEPTH`, `ZK_CLAIM_SIGNING_SECRET`, `ZK_SETUP_ENTROPY`.
  - `ZK_SETUP_ENTROPY` and `ZK_CIRCUIT_ARTIFACTS_DIR` are used by the circuit build tooling; runtime proof generation needs the public artifact URLs below.
- **Scheduler/reminders/tax:** `SCHEDULER_SECRET`, `REMINDER_DELAY_DAYS`, `REMINDER_MAX_REMINDERS`, `TAX_ESTIMATOR_ENABLED_DEFAULT`.
- **Other:** `DATA_DIR` is only used for local file fallbacks and is unnecessary when `DATABASE_DRIVER=postgres`.

## 3. ZK proving artifacts

`circom/build` is gitignored (`*.wasm`, `*.zkey`), so the artifacts are not present in the deployment. Upload them to public storage and point `ZK_ARTIFACTS_BASE_URL` at that public base URL:

```bash
SUPABASE_URL=https://<project-ref>.supabase.co \
SUPABASE_SECRET_KEY=<service-role-or-secret-key> \
pnpm zk:upload-supabase
```

```env
ZK_ARTIFACTS_BASE_URL=https://<project-ref>.supabase.co/storage/v1/object/public/zk-artifacts
```

The route `/api/zk/artifacts/[wasm|zkey|vk]` redirects to `${ZK_ARTIFACTS_BASE_URL}/<file>` when local artifacts are absent.

## 4. Crons and function duration

- `apps/web/vercel.json` defines one daily Cron for `/api/schedules/trigger` (`0 12 * * *`) and one daily Cron for `/api/reminders/trigger` (`0 13 * * *`), authenticated with `Authorization: Bearer $CRON_SECRET`. This fits the Vercel Hobby plan limit of daily Cron jobs; triggers are idempotent and process any schedules/reminders already due.
- For finer-grained scheduling (for example hourly), use an external scheduler such as Supabase `pg_cron` + `pg_net` to call the same endpoints with `X-Scheduler-Secret` or `Authorization: Bearer`. Vercel Pro also allows more frequent Cron expressions.
- Network-heavy routes (Soroban transactions, Fystack/Reflector calls, AI calls, scheduler/reminder triggers, bulk emails) declare `export const maxDuration = 60;`. Confirm your Vercel plan allows the 60-second duration; lower it or keep live Soroban flows on a plan with sufficient limits.

## 5. Post-deploy checks

1. `GET /api/health/db` returns `{ "status": "ok", "driver": "postgres", "migrationsApplied": true }`. Drizzle migrations run automatically on the first database access.
2. `GET /api/config` shows the expected adapter modes and no secrets.
3. Open the Claim Portal and confirm the browser can fetch `/api/zk/artifacts/wasm` and `/api/zk/artifacts/zkey`.
4. Trigger `/api/schedules/trigger` and `/api/reminders/trigger` with the scheduler secret (or wait for Cron) and confirm `200` rather than `401`/`503`.
5. Check Vercel Function logs for timeouts or database connection pool errors.
