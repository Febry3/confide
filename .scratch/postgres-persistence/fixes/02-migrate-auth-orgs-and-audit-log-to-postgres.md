# Fix Record 02: Migrate Auth, Organizations, Audit Log & Multi-Org Seeding to PostgreSQL

- **Ticket:** `.scratch/postgres-persistence/issues/02-migrate-auth-orgs-and-audit-log-to-postgres.md`
- **Completed:** 2026-12-20

## Problem
Authentication, multi-organization workspaces, memberships, demo organization seeding, and compliance audit events were still stored in the single JSON file, risking lost updates and providing no database-level email uniqueness or transactional organization creation.

## Fix
- Added Drizzle auth repositories over `users`, `organizations`, `organization_members`, and `audit_events` with normalized lowercase emails, indexed chronological audit queries, and organization/membership joins.
- Added idempotent database seeding of *Acme Global Ltd.*, *Andes Remote Labs S.A.*, the demo Finance Manager account, memberships, and default org invoice templates during database bootstrap.
- Converted auth services and server session helpers to async PostgreSQL reads/writes. Registration and organization creation run in single PostgreSQL transactions (organization + user + membership + default templates + audit event); unique email violations map to structured `409 EMAIL_EXISTS`.
- Converted the auth and organization API routes plus server-side session resolution, org settings updates, and audit event logging to PostgreSQL. Updated dependent services/routes to await async organization lookup and audit recording.

## Evidence
- PostgreSQL (`confide_payroll_test`): auth API spec 4/4 passed — demo seeding, demo cookie login with both organizations, org switching, registration, duplicate email `409 EMAIL_EXISTS`, credential login, org creation, logout, validation/401 checks.
- PostgreSQL: organization settings policy-cap update test passed and recorded `ORG_POLICY_UPDATED` in `audit_events` with persisted legal metadata.
- PGlite in-memory: auth API spec 4/4 passed with the same behavior.
- PostgreSQL: browser auth spec 3/3 passed (login redirect, demo login shell, org switcher/modal creation, register/logout/login).
- `pnpm --filter @payroll/web typecheck` passed with zero errors.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
DATABASE_URL=postgresql://confide:confide_local_dev@localhost:5439/confide_payroll_test pnpm --filter @payroll/e2e exec playwright test api/auth.spec.ts --project=api
DATABASE_URL=postgresql://confide:confide_local_dev@localhost:5439/confide_payroll_test pnpm --filter @payroll/e2e exec playwright test api/privacy-treasury-settings.spec.ts --project=api --grep "Organization settings update"
DATABASE_URL=postgresql://confide:confide_local_dev@localhost:5439/confide_payroll_test pnpm --filter @payroll/e2e exec playwright test browser/auth.spec.ts --project=browser
DATABASE_DRIVER=pglite DATABASE_PGLITE_DATA_DIR=memory:// pnpm --filter @payroll/e2e exec playwright test api/auth.spec.ts --project=api
```

## Residual Risks
- Batch, treasury, invoice, and email data still live in the legacy JSON store until tickets 03 and 04 land.
- Seeding runs idempotently on database bootstrap rather than only on a literally empty database, ensuring missing demo records are restored across fresh environments.
