# Fix Record 01: Payee Directory

- **Ticket:** `.scratch/payroll-operations/issues/01-payee-directory.md`
- **Completed:** 2026-12-20

## Problem
Organizations had no saved recipient roster. Every payroll run required re-uploading a CSV or selecting Studio invoices, recipient emails were not guaranteed unique per organization, and there was no organization-scoped way to track KYC and default payout metadata.

## Fix
- Added the relational `payees` table (Drizzle migration `0002_damp_clea.sql`) scoped by organization with a unique `(organization_id, email)` index, validated type/KYC/currency/default gross amount, optional tax profile and active timestamps.
- Added Zod-validated payee APIs for list/search/create/edit/deactivate/reactivate, plus transactional CSV import that returns row-level validation errors and imports nothing when any row is invalid.
- Added the `/dashboard/payees` Payees Directory UI and workspace sidebar link. Selecting active payees loads them into the existing `/employer` intake as audited rows via a local handoff, reusing the deterministic validator, policy cap and `MISSING_KYC` gate.
- Recorded create, update, deactivate, reactivate and import actions in the Compliance Audit Log, and documented the new domain terms in `docs/GLOSSARY.md`.

## Evidence
- `e2e/api/payees.spec.ts`: 3 tests pass (CRUD/uniqueness/search/organization isolation/audit log; CSV row-level errors with no partial import; payee-to-run validator mapping including `MISSING_KYC` and `CAP_EXCEEDED`).
- `e2e/browser/payees.spec.ts`: 1 test passes (demo login → add/search/deactivate/reactivate payee → failed CSV import feedback → Start payroll run → audited rows on `/employer`).

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/e2e exec playwright test api/payees.spec.ts browser/payees.spec.ts
```

## Residual Risks
- Payee tax profile fields are stored for Ticket 06 but the estimator UI and calculation are added separately.
- Cross-organization isolation relies on the signed session's active organization; direct database access is out of scope.
