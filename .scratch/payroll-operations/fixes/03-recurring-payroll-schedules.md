# Fix Record 03: Recurring Payroll Schedules

- **Ticket:** `.scratch/payroll-operations/issues/03-recurring-payroll-schedules.md`
- **Completed:** 2026-12-20

## Problem
Payroll could only be built one-off from uploads or invoices. There was no way to define weekly, biweekly or monthly recurring runs over saved payees, no secured due-schedule trigger, no idempotency per period, and no recorded failure reasons or approver notifications.

## Fix
- Added `payroll_schedules`, `schedule_runs` and `notifications` Drizzle tables (`0005_far_the_initiative.sql`) with cadence, anchor day, IANA time zone, payee amounts, status, `nextRunAt`, unique per-schedule/period idempotency key and failure reasons.
- Added pure next-run computation (`lib/schedules/time.ts`), CRUD/pause/resume/delete APIs and UI at `/dashboard/schedules` with Run now, Simulate next period, next run and last result/failure reason.
- Added the shared secured-trigger helper (`lib/security/trigger.ts`) using a timing-safe `X-Scheduler-Secret` comparison and `POST/GET /api/schedules/trigger`. Scheduler secret config added to the typed Zod loader, `env.example.ini`, and generated into gitignored `env.ini`; deployment wiring for Vercel Cron / Supabase / generic cron documented in `docs/scheduler-wiring.md`.
- Due runs reuse deterministic audit validation, policy cap, KYC gate, Reflector FX pricing and Fystack treasury coverage checks, then create a Payroll Draft in `submitted` status only. Inactive payees, missing KYC, FX failures and insufficient treasury are recorded as failed runs with explicit reasons. A unique schedule/period idempotency key prevents duplicate drafts.
- Approvers are notified via the existing Sandbox/Resend email adapter plus persisted dashboard notifications; schedule actions and runs are written to the Compliance Audit Log.

## Evidence
- `e2e/api/schedules.spec.ts`: 4 tests pass covering cadence computation, CRUD, role enforcement, org isolation, secured trigger secret rejection, idempotent repeat period, approval notifications/email, maker→checker approval/locking, failure reasons (inactive payee, `MISSING_KYC`, insufficient treasury), pause/resume/delete, and Run now / Simulate next period advancing `nextRunAt`.
- `e2e/browser/schedules.spec.ts`: 1 test passes covering schedule creation, Simulate next period, dashboard notification, and checker approval/lock.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/e2e exec playwright test api/schedules.spec.ts browser/schedules.spec.ts --trace=off
```

## Residual Risks
- External scheduler wiring is deployment-specific and not exercised in offline tests; correctness is verified through the direct trigger endpoint and Run now/Simulate controls.
- Schedule execution uses each payee's payout currency and the selected per-run amount; payee tax estimation is applied separately in Ticket 06.
