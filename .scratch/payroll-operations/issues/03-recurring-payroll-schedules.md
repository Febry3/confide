# 03: Recurring Payroll Schedules

**What to build:** Weekly, biweekly and monthly payroll schedules over selected payees. A due schedule generates a Payroll Draft through the existing audit, policy cap, KYC and FX rules, submits it for approval and notifies approvers; it never approves or locks. Provide a secured, idempotent scheduler trigger plus "Run now" and "Simulate next period" controls so the feature can be demonstrated without waiting for a calendar date.

**Blocked by:** `01: Payee Directory`, `02: Maker/Checker Approval Workflow & Role Enforcement`

**Status:** done

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/payroll-operations/fixes/03-recurring-payroll-schedules.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [x] Schedule and schedule-run tables (Drizzle migration) store cadence, anchor day, time zone, payee amounts, status, `nextRunAt`, and a unique idempotency key per schedule and period.
- [x] UI and API to create, edit, pause, resume and delete schedules, showing next run and last run result.
- [x] A configured scheduler secret (documented in the example ini, never exposed to the browser) protects a trigger endpoint that processes all due schedules; invalid or missing secrets are rejected.
- [x] Processing the same period twice creates only one draft; inactive payees, missing KYC or insufficient treasury are recorded as a failed run with a reason instead of failing silently.
- [x] Generated drafts stop at `submitted`, appear in the approval queue, and notify approvers by Sandbox/Resend email and a dashboard notice. No code path from a schedule reaches approval, lock or Fystack transfer.
- [x] "Run now" and "Simulate next period" create a draft immediately for the demo.
- [x] Deployment notes document wiring an external scheduler (for example Vercel Cron or a Supabase scheduled job) without making correctness depend on one.
- [x] Schedule actions and runs are recorded in the Compliance Audit Log.
- [x] Playwright API and browser tests cover creation, secured trigger, idempotency, failure reasons, draft notification, and the maker→checker approval of a schedule-generated draft; typecheck and the existing suite stay green.
