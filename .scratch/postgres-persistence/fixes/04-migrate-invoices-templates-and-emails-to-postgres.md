# Fix Record 04: Migrate Invoice Studio Templates, Invoices & Email Dispatch to PostgreSQL

- **Ticket:** `.scratch/postgres-persistence/issues/04-migrate-invoices-templates-and-emails-to-postgres.md`
- **Completed:** 2026-12-20

## Problem
Invoice templates, generated invoices, claim-contact updates, and dispatched email records were still persisted in the legacy JSON store. Newly created organizations had no durable template/invoice relationships, and email logs were not transactionally tied to organization, batch, or invoice records.

## Fix
- Added Drizzle repositories for `invoice_templates`, `invoices`, and `emails`, including deterministic default template ordering, exact numeric local-amount storage, organization scoping, template/invoice/batch foreign keys, and email invoice-reference preservation for claim emails whose invoice ID is an off-chain payroll reference.
- Default *Executive Minimal*, *Corporate Ledger*, and *Confidential Dark* templates seed idempotently on organization creation (inside the org-creation transaction), demo database bootstrap, and lazy listing if an org has no templates.
- Invoice creation and custom template creation now run in PostgreSQL transactions that insert the record and its `INVOICE_CREATED` / `INVOICE_TEMPLATE_CREATED` audit event together; duplicate invoice IDs map to `409 INVOICE_EXISTS`.
- Invoice updates, mark-as-emailed, list/detail reads, template lookups, and organization scoping now use PostgreSQL.
- Both Sandbox and Resend email adapters persist dispatched email rows through the `emails` repository. Claim-contact updates, single/bulk claim email dispatch, invoice email dispatch, and Contractor Inbox Preview queries all read/write PostgreSQL and record `EMAIL_DISPATCHED` audit events.

## Evidence
- PostgreSQL (`confide_payroll_test`): email, invoice-studio, invoice-audit, dashboard, and privacy/settings API specs passed 19/19.
- PostgreSQL: browser email, invoice-studio (AI/manual/custom template/Studio-to-Payroll/escrow lock), and full SaaS journey specs passed.
- PGlite in-memory: email + invoice-studio API specs 8/8 passed and browser email spec 2/2 passed.
- `pnpm --filter @payroll/web typecheck` passed with zero errors.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
DATABASE_URL=postgresql://confide:confide_local_dev@localhost:5439/confide_payroll_test pnpm --filter @payroll/e2e exec playwright test api/email.spec.ts api/invoice-studio.spec.ts api/invoices.spec.ts api/dashboard.spec.ts api/privacy-treasury-settings.spec.ts --project=api
DATABASE_URL=postgresql://confide:confide_local_dev@localhost:5439/confide_payroll_test pnpm --filter @payroll/e2e exec playwright test browser/email.spec.ts browser/invoice-studio.spec.ts browser/saas-journey.spec.ts --project=browser
DATABASE_DRIVER=pglite DATABASE_PGLITE_DATA_DIR=memory:// pnpm --filter @payroll/e2e exec playwright test api/email.spec.ts api/invoice-studio.spec.ts --project=api
DATABASE_DRIVER=pglite DATABASE_PGLITE_DATA_DIR=memory:// pnpm --filter @payroll/e2e exec playwright test browser/email.spec.ts --project=browser
```

## Residual Risks
- The legacy `apps/web/lib/store.ts` module still exists but now has zero runtime callers; it will be removed in ticket 05 along with the JSON import tooling and E2E database wiring.
- Claim emails for invoice IDs that are not Studio invoice rows store the reference in `emails.invoice_ref` with `emails.invoice_id` null to preserve the foreign key while returning the original `invoiceId` in API responses.
