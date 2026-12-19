# 04: Private Email Dispatch & Contractor Inbox Preview (Resend + Sandbox)

**What to build:** Close the employer-to-contractor delivery loop with a port-based Email Delivery Adapter (`SandboxEmailAdapter` by default + optional live `ResendEmailAdapter` configured under `[email]`), branded HTML email templates for both **Invoice / Payslip Notifications** and **Confidential Payout Claim Emails**, one-click **"Send to Employee Email"** inside the Invoice Studio, per-contractor and bulk **"Dispatch Claim Emails"** inside `/dashboard/batches/[batchId]`, and `/dashboard/emails`—a Sent Log and interactive **Rendered Contractor Inbox Preview** where judges and users can open any dispatched email, read the branded payslip/instructions, and click **"Claim USDC Privately with Passkey →"** directly into `/claim/[token]`.

**Blocked by:** `02: Executive Dashboard, Persistent Batch Ledger & Compliance Audit Log`, `03: AI & Manual Custom Invoice / Payslip Template Studio`

**Status:** ready-for-agent

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/saas-workspace-invoicing/fixes/04-private-email-dispatch-and-contractor-inbox-preview.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [ ] Typed Zod configuration supports an optional `[email]` section (`adapter_mode`: `stub` | `live`, `resend_api_key`, `from_email`, `from_name`) documented in the example `.ini` template; live mode validates required Resend credentials cleanly while `stub` mode works out of the box with zero external accounts, and secrets are never exposed to browser responses.
- [ ] Email dispatch runs behind a narrow `EmailDeliveryAdapter` interface with a default `SandboxEmailAdapter` (persisting full rendered HTML emails to the organization store with status `delivered_sandbox`) and a `ResendEmailAdapter` (sending real HTML emails via Resend's REST API and logging delivery receipts).
- [ ] Finance Managers can send a branded Invoice / Payslip email to a recipient email directly from `/dashboard/invoices` and see immediate delivery status.
- [ ] Finance Managers can attach or edit contractor emails on `/dashboard/batches/[batchId]` and dispatch either a single Confidential Payout Claim Email or bulk-dispatch claim emails to all contractors in the batch, recording an Audit Log event without ever writing Private Claim Links on-chain.
- [ ] `/dashboard/emails` displays the organization's dispatched email log (recipient, type, subject, delivery mode, timestamp) and an interactive rendered HTML Contractor Inbox Preview where clicking the branded "Claim USDC Privately with Passkey" link opens the contractor's `/claim/[token]` portal directly.
- [ ] Playwright API and browser tests verify dispatching an invoice email, dispatching batch claim email(s), inspecting the rendered email in `/dashboard/emails`, and following the claim CTA straight into `/claim/[token]`, while `tsc --noEmit` and existing E2E tests pass with zero regressions.
