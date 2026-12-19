# Fix Record 04: Private Email Dispatch & Contractor Inbox Preview (Resend + Sandbox)

- **Ticket:** `.scratch/saas-workspace-invoicing/issues/04-private-email-dispatch-and-contractor-inbox-preview.md`
- **Completed:** 2026-12-20

## Problem
Finance Managers had no way to deliver branded invoices or Confidential Payout Claim Emails from inside Confide, and judges could not inspect the rendered HTML email or follow the Passkey claim CTA into the Contractor Claim Portal without an external mail client.

## Fix
- Added optional `[email]` configuration (`adapter_mode`, `resend_api_key`, `from_email`, `from_name`) to the Zod config loader and `env.example.ini`; stub mode works with zero credentials, live mode rejects missing Resend credentials, and `/api/config` exposes only non-secret adapter metadata.
- Implemented a narrow `EmailDeliveryAdapter` port with `SandboxEmailAdapter` (persists full rendered HTML emails as `delivered_sandbox`) and `ResendEmailAdapter` (sends real HTML through Resend REST API and stores delivery IDs/receipts).
- Added persisted organization-scoped `emails` collection, branded inline-styled HTML templates for Invoice / Payslip Notifications and Confidential Payout Claim Emails (with a prominent "Claim USDC Privately with Passkey →" CTA), and claim-email contact attachment persistence without writing Private Claim Links on-chain.
- Added email dispatch APIs for invoice emails, single/bulk claim emails, email list, and batch contractor email updates, recording Compliance Audit Log `EMAIL_DISPATCHED` events.
- Wired "Send to Employee Email" into the Invoice Studio, per-contractor email inputs + "Send Claim Email" + "Dispatch Claim Emails" + "Save Contractor Emails" into Batch Detail, and built `/dashboard/emails` with the Email Dispatch Log and interactive rendered HTML Contractor Inbox Preview that opens `/claim/[token]` directly.

## Evidence
- `pnpm --filter @payroll/web typecheck` and `pnpm --filter @payroll/e2e typecheck` pass with zero errors.
- `e2e/api/email.spec.ts` (5 tests): config stub/live validation, non-secret public config, invoice email dispatch + Sandbox receipt + audit event, contact attachment, single/bulk claim email dispatch with claim links, cross-org isolation, and missing-email blocking pass.
- `e2e/browser/email.spec.ts` (2 tests): Studio invoice email -> Inbox preview; batch contractor emails -> single + bulk claim email dispatch -> Inbox preview -> clicking rendered claim CTA lands in `/claim/[token]` with verified committed batch summary pass.
- Regression specs `api/fystack-config.spec.ts`, `api/fystack-treasury.spec.ts`, `browser/dashboard.spec.ts`, and `browser/invoice-studio.spec.ts` pass.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/e2e typecheck
pnpm --filter @payroll/e2e exec playwright test api/email.spec.ts browser/email.spec.ts api/fystack-config.spec.ts api/fystack-treasury.spec.ts browser/dashboard.spec.ts browser/invoice-studio.spec.ts
```

## Residual Risks
- Live Resend delivery requires an external Resend API key and verified sender domain; only stub/Sandbox delivery is exercised by automated tests.
- Emails are stored in the local JSON store including rendered HTML and off-chain claim links; operators should protect the data directory in shared deployments.
