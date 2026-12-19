# 04: Migrate Invoice Studio Templates, Invoices & Email Dispatch to PostgreSQL

**What to build:** Migrate the Invoice & Payslip Template Studio and Private Email Dispatch subsystem (`invoice_templates`, `invoices`, and `emails` tables) onto async Drizzle PostgreSQL repositories with proper organization, template, invoice, and batch foreign keys. Ensure each organization's 3 default Invoice Templates (*Executive Minimal*, *Corporate Ledger*, *Confidential Dark*) seed idempotently in PostgreSQL, persist custom templates, AI/manual invoices with structured line items, and dispatched Sandbox/Resend emails in PostgreSQL, and update all invoice and email API routes, studio views, contractor claim email dispatch, and the Contractor Inbox Preview to read and write PostgreSQL.

**Blocked by:** `02: Migrate Auth, Organizations, Audit Log & Multi-Org Seeding to PostgreSQL`, `03: Migrate Payroll Batches, Fystack MPC Treasury, Claims & Nullifiers to PostgreSQL`

**Status:** done

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/postgres-persistence/fixes/04-migrate-invoices-templates-and-emails-to-postgres.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [x] Async PostgreSQL repositories manage `invoice_templates`, `invoices`, and `emails` scoped by `organization_id` with foreign keys linking invoices to templates and emails to optional batches or invoices.
- [x] Default 3-theme Invoice Templates are seeded idempotently in PostgreSQL per organization (including newly created organizations inside their creation transaction).
- [x] `/api/invoices`, `/api/invoices/templates`, `/api/invoices/generate`, `/api/emails`, and `/api/emails/send` (plus both `SandboxEmailAdapter` and `ResendEmailAdapter` logging) read and write PostgreSQL with zero reliance on the legacy JSON file store.
- [x] Creating an invoice, creating a custom template, or dispatching an invoice/claim email updates the PostgreSQL `audit_events` log and immediately reflects in `/dashboard`, `/dashboard/invoices`, `/dashboard/batches/[batchId]`, and `/dashboard/emails`.
- [x] Playwright API and browser tests verify AI + manual invoice persistence, custom template creation, Studio-to-Payroll import, invoice email dispatch, batch claim email dispatch, and rendered Contractor Inbox Preview links on PostgreSQL, while `tsc --noEmit` and all existing E2E specs remain green.
