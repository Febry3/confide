# Fix Record 03: AI & Manual Custom Invoice / Payslip Template Studio

- **Ticket:** `.scratch/saas-workspace-invoicing/issues/03-ai-and-manual-invoice-template-studio.md`
- **Completed:** 2026-12-20

## Problem
Finance Managers had no integrated way to draft, brand, preview, print, or queue contractor payslips and vendor invoices before payroll auditing. Invoicing lived outside Confide, leaving a gap between invoice creation and AI-audited, FX-priced, MPC-funded escrow batches.

## Fix
- Added strict Zod invoice domain schemas and persisted store collections for organization-scoped `invoiceTemplates` (three auto-seeded themes: *Executive Minimal*, *Corporate Ledger*, *Confidential Dark*) and `invoices` with recipient email, tax ID, KYC flag, currency, line items, exact computed total, milestone, due date, notes, template, and lifecycle status.
- Built the AI draft generation endpoint using the configured OpenAI-compatible provider with strict `generateObject` Zod validation and a deterministic NLP parser fallback in `stub` mode; supports CLP/TRY/IDR/USD prompts and one-click presets.
- Added invoice CRUD/list/template APIs with organization scoping, exact line-item total validation in cents, custom template creation, and Compliance Audit Log records for invoice and template creation.
- Built `/dashboard/invoices` with AI Draft Generator vs. Manual Builder, dynamic line-item editing with automatic total math, organization template switcher + custom template creator, live WYSIWYG branded preview, Print / Export PDF (print CSS), and saved invoice table.
- Added the "Import Invoices from Studio" bridge on `/employer` so selected Studio invoices load into the deterministic audit table (preserving recipient email) and flow through Reflector FX pricing, Fystack MPC solvency checks, and Trustless Work Escrow lock.

## Evidence
- `pnpm --filter @payroll/web typecheck` and `pnpm --filter @payroll/e2e typecheck` pass with zero errors.
- `e2e/api/invoice-studio.spec.ts` (3 tests): seeded templates, deterministic AI drafts for CLP/TRY/IDR, manual line-item creation with computed total, duplicate rejection, custom template creation, audit events, cross-organization isolation, and validation failures pass.
- `e2e/browser/invoice-studio.spec.ts`: AI draft -> manual builder with dynamic line items and total -> custom template -> live preview -> print action -> save -> import into `/employer` -> approve -> Reflector FX -> 100% solvency -> escrow lock passes.
- Regression specs `api/audit.spec.ts`, `api/invoices.spec.ts`, and `browser/employer.spec.ts` pass.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/e2e typecheck
pnpm --filter @payroll/e2e exec playwright test api/invoice-studio.spec.ts browser/invoice-studio.spec.ts api/audit.spec.ts api/invoices.spec.ts browser/employer.spec.ts
```

## Residual Risks
- Live OpenAI-compatible draft generation depends on the external provider's schema adherence; failures return an actionable `AI_DRAFT_FAILED` error while stub mode remains deterministic.
- Invoice PDF export uses browser print-to-PDF per spec rather than server-side headless rendering.
