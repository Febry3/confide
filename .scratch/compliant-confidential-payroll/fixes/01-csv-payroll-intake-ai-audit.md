# Fix Record 01: CSV Payroll Intake, AI Auditor & Deterministic Anomaly Review

- **Ticket:** `.scratch/compliant-confidential-payroll/issues/01-csv-payroll-intake-ai-audit.md`
- **Completed:** 2026-12-15

## Problem
The greenfield repository had no runnable web application, employer intake workflow, or read-only AI audit boundary. Finance managers could not upload a multi-currency payroll CSV, inspect deterministic anomaly flags, resolve flagged rows, or have unresolved blocking errors gate batch approval.

## Fix
- Added a pnpm monorepo with a Next.js App Router web app (`apps/web`), reusable SDK package stub (`packages/zk-compliance`), Playwright E2E package (`e2e`), and sectioned `env.ini` configuration via one Zod-validated loader that enforces Testnet-only network settings.
- Added `/api/audit` multipart endpoint with a swappable `LlmAuditAdapter` (`generateObject` + Zod OpenAI adapter and deterministic stub adapter for local/tests), strict size/type validation, and structured `AuditedPayoutItem` responses.
- Added deterministic server-side post-processing for `DUPLICATE_INVOICE`, `MATH_MISMATCH`, `MISSING_KYC`, and `CAP_EXCEEDED`, plus the bundled `sample_payroll_q4.csv` (CLP/TRY/IDR with intentional missing-KYC error).
- Built the Employer Dashboard intake table with severity badges, inline amount/tax-ID/KYC edits, one-click duplicate removal and KYC resolution, shared pure validator recomputation, and disabled approval while error anomalies remain.

## Evidence
- Playwright API tests pass: sample CSV extraction, duplicate invoice flagging, math mismatch, cap warning, unsupported file rejection, malformed upload rejection.
- Playwright browser tests pass: sample Q4 upload shows 3 rows and blocks approval on `MISSING_KYC`, one-click resolution unblocks approval, and removing a duplicate row inline unblocks approval.
- Full suite: `15 passed` after Ticket 02 additions.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/e2e exec playwright test --project=api
pnpm --filter @payroll/e2e exec playwright test --project=browser
```

## Residual Risks
- Real OpenAI extraction requires an external `openai_api_key`; default local configuration uses the deterministic stub adapter.
- Batch approval state is currently client-side in the Employer Dashboard and is persisted into funded batch state in Ticket 06.
