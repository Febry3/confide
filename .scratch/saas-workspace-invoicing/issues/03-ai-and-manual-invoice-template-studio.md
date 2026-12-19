# 03: AI & Manual Custom Invoice / Payslip Template Studio

**What to build:** Build `/dashboard/invoices`, a custom Invoice & Payslip Template Studio where Finance Managers can draft branded contractor payslips and vendor invoices using either an **AI Draft Generator** (natural-language prompt with one-click CLP/TRY/IDR presets backed by the configured OpenAI-compatible AI provider plus a deterministic NLP fallback in stub mode) or a **Manual Line-Item Builder** (recipient name, email, tax ID, KYC verification flag, currency, milestone, due date, notes, and dynamic line items with exact computed totals), customize and save reusable organization templates (*Executive Minimal*, *Corporate Ledger*, *Confidential Dark*, custom accent color, legal header, and footer), preview the formatted document live, print/export a clean PDF payslip, and queue saved invoices directly into `/employer` (*Import Invoices from Studio*) so they run through the AI Auditor, Reflector FX pricing, Fystack MPC Solvency Check, and Trustless Work Escrow lock.

**Blocked by:** `01: Signed-Cookie Auth, Multi-Organization Workspace & App Shell`

**Status:** ready-for-agent

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/saas-workspace-invoicing/fixes/03-ai-and-manual-invoice-template-studio.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [ ] Persisted store schema and Zod domain schemas support organization-scoped `invoiceTemplates` (with 3 pre-seeded themes) and `invoices` (including recipient email, tax ID, `kycVerified`, local currency, dynamic line items, computed total, milestone, due date, template reference, and status).
- [ ] Invoice APIs support listing and creating invoices, listing and creating custom organization templates, and AI natural-language draft generation returning a strictly Zod-validated invoice draft (using the configured OpenAI-compatible endpoint when enabled and a deterministic NLP parser in `stub` mode).
- [ ] `/dashboard/invoices` provides a clean AI Draft vs. Manual Builder workflow, dynamic line-item editing with automatic subtotal/total recalculation, organization template switcher and custom template creator, a live WYSIWYG branded preview, a Print / Export PDF action, and a saved invoices table scoped to the active organization.
- [ ] Finance Managers can queue one or more saved Studio invoices directly into `/employer` via an "Import Invoices from Studio" control so they load cleanly into the existing deterministic audit table and can proceed all the way through Reflector FX, Fystack MPC solvency, and Trustless Work Escrow lock.
- [ ] Creating an invoice or template records an organization Compliance Audit Log entry.
- [ ] Playwright API and browser tests verify AI draft generation, manual line-item creation, custom template creation/switching, and importing a Studio invoice into `/employer`, while `tsc --noEmit` and existing E2E tests pass with zero regressions.
