# 01: Payee Directory

**What to build:** An organization-scoped payee directory where Finance Managers add, edit, deactivate and CSV-import payees (name, email, type, tax ID, KYC status, payout currency, default gross amount, optional tax profile) and start a new payroll run from selected payees without uploading a file. Add the new domain terms (Payee, Payroll Draft, Maker/Checker, Payroll Schedule, Claim Reminder, Batch Cancellation) to the domain glossary.

**Blocked by:** None (can start immediately)

**Status:** done

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/payroll-operations/fixes/01-payee-directory.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [x] A relational Payee table (Drizzle migration) scoped by organization, with email unique per organization, a validated payee type, KYC flag, currency, decimal default amount, optional tax profile fields, active flag and timestamps.
- [x] API and UI to list, search, create, edit, deactivate and reactivate payees; one organization can never read or modify another organization's payees.
- [x] CSV import with row-level validation errors and no partial import when any row is invalid.
- [x] Selecting active payees and choosing "Start payroll run" loads them into the existing payroll intake as audited rows, passing through the same deterministic validator, policy cap and `MISSING_KYC` blocking as uploaded rows.
- [x] Payee create, update, deactivate and import actions are recorded in the Compliance Audit Log.
- [x] The workspace sidebar links to the directory; existing `/employer` selectors and tests are unchanged.
- [x] `docs/GLOSSARY.md` includes the new terms listed above.
- [x] Playwright API and browser tests cover CRUD, uniqueness, organization isolation, CSV import errors and starting a run from payees; typecheck and the existing suite stay green.
