# Fix Record 04: Payroll Analytics & Report Export

- **Ticket:** `.scratch/payroll-operations/issues/04-payroll-analytics-and-report-export.md`
- **Completed:** 2026-12-20

## Problem
The workspace had no organization-scoped analytics or accountant reporting: no spend totals by currency, month-over-month trend, claim rate/average claim time/unclaimed balance, anomaly trend, or CSV/print reports.

## Fix
- Persisted per-batch currency breakdowns on both pending and committed batches (`0004_open_captain_stacy.sql`) using exact decimal strings and integer Stroops.
- Added `/api/analytics` aggregating persisted batches, claims/nullifier timestamps, currency breakdowns and draft audit summaries per organization with `bigint` Stroops arithmetic; formatting stays at the UI edge.
- Added `/dashboard/analytics` with guided empty state, KPIs (total spend, batches/payees paid, claim rate, average time to claim, unclaimed amount, anomalies by code/over time), spend by currency, monthly month-over-month totals and per-batch claim analytics. Added `/dashboard/analytics/report` print-ready report view.
- Added `/api/analytics/export` CSV export by `batchId` or date range, authenticated and organization-scoped, auditor-readable, with `REPORT_EXPORTED` audit records for CSV and print views. Reports never call chain or Fystack adapters.

## Evidence
- `e2e/api/analytics.spec.ts`: 1 test passes covering empty state, exact Stroops totals (`24780000000`), unclaimed balance, 50% claim rate, currency spend (`CLP:1200000;TRY:42000`), anomaly counts, org isolation, auditor access, CSV batch/date-range contents, validation/401/404 errors and `REPORT_EXPORTED` audit events.
- `e2e/browser/analytics.spec.ts`: 1 test passes covering guided empty state, print-ready report view, and populated analytics after a locked batch.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/e2e exec playwright test api/analytics.spec.ts browser/analytics.spec.ts --trace=off
```

## Residual Risks
- Legacy batches created before the currency breakdown migration fall back to a `USDC` spend bucket derived from the batch total.
- Average time to claim uses whole-second truncation from persisted nullifier `spentAt` timestamps.
