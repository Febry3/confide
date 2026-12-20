# 04: Payroll Analytics & Report Export

**What to build:** A payroll analytics view and exportable reports: spend by currency, month-over-month totals, batches and payees paid, claim rate, average time to claim, unclaimed amount and anomalies caught over time, plus CSV and print-to-PDF exports per batch and per date range.

**Blocked by:** None (can start immediately)

**Status:** done

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/payroll-operations/fixes/04-payroll-analytics-and-report-export.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [x] An analytics API aggregates persisted batches, claims and audit data per organization using exact integer Stroops arithmetic, formatted only at the display edge.
- [x] `/dashboard/analytics` shows spend by currency, month-over-month change, batch and payee counts, claim rate, average time to claim, unclaimed amount and anomaly counts, with a guided empty state for new organizations.
- [x] CSV export for a batch and for a date range, and a print-ready report view that saves as PDF; exports require an authenticated session scoped to the organization and are never written on-chain or sent to Fystack.
- [x] Auditor role can view and export; unauthenticated or cross-organization access is rejected.
- [x] Exporting a report is recorded in the Compliance Audit Log.
- [x] Playwright API and browser tests verify aggregate correctness against known batches, CSV contents, organization isolation and the empty state; typecheck and the existing suite stay green.
