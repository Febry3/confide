# Spec: Confide SaaS Workspace, Custom Invoice Studio, Private Email Dispatch & Institutional Trust Upgrade

**Status:** ready-for-agent
**Labels:** enhancement, ready-for-agent
**Tracker Path:** `.scratch/saas-workspace-invoicing/spec.md`

## Problem Statement

Confide already implements a real, end-to-end Stellar Testnet cryptographic and custody stack (AI Auditor, Reflector Oracle FX pricing, Fystack MPC Treasury, Trustless Work Escrow, ZK Payroll Verifier Contract on Soroban, Passkey Smart Wallets, and OpenZeppelin Relayer), yet the user-facing product still feels like a bare prototype rather than a trustworthy B2B financial SaaS:

1. **No Organization Workspace, Auth, or Persistent Finance History:** Finance Managers land on a single mega-scroll workflow page with no sign-in, sign-out, organization switching, executive overview, or persistent batch ledger. Refreshing the browser discards visible locked batches, Private Claim Links, and Fystack Transfer Lifecycle state even though the backend persisted them.
2. **Manual Off-Platform Invoice Creation & Claim Link Distribution:** Companies still have to craft vendor invoices or contractor payslips outside the platform and manually copy-paste raw claim URLs to each recipient, leaving a broken gap between invoicing, payroll auditing, and contractor claim delivery.
3. **Invisible Privacy & Prototype-Level Trust Signals:** On-chain confidentiality is hard for judges and CFOs to verify visually at a glance. Meanwhile, hacker-terminal styling, raw unformatted Stroops as primary headline text, missing live contract verification links, lack of a persistent Compliance Audit Log, and an unbranded technical contractor claim header reduce user trust compared to institutional B2B fintech platforms.

## Solution

Upgrade Confide into a cohesive, high-trust **B2B Confidential Payroll, Invoicing & Escrow SaaS** on Stellar Testnet while preserving 100% of the existing cryptographic invariants, adapter modes, and Playwright E2E compatibility:

1. **Signed-Cookie Authentication, Multi-Organization Workspace & Institutional App Shell:** Introduce real HMAC-SHA256 signed HTTP-only cookie authentication with password hashing, pre-seeded demo organizations (*Acme Global Ltd.* and *Andes Remote Labs S.A.*), a split-screen login portal featuring a 1-click Demo Workspace entry for hackathon judges alongside standard email/password sign-in and new organization registration, and a calm dark-slate fintech workspace shell with sidebar navigation, an Organization Switcher (plus Create Organization modal), live Stellar Testnet / Fystack status badges, and Sign Out.
2. **Executive Dashboard, Persistent Batch Ledger & Compliance Audit Log:** Deliver a live finance overview computed strictly from persisted data—KPI cards, an auto-updating Guided Demo Readiness Checklist, a live Reflector Oracle FX strip, disbursement visuals, a persistent Compliance Audit Log, and dedicated Batch Ledger and Batch Detail views that preserve every locked or pending-approval batch across reloads, show live contractor claim completion progress (`claimed / total`), and export a downloadable Zero-PII Compliance Attestation JSON per batch.
3. **AI & Manual Custom Invoice / Payslip Template Studio:** Give Finance Managers an integrated invoicing workspace to generate branded contractor payslips and vendor invoices either via natural-language **AI Draft Generation** (reusing the existing OpenAI-compatible AI configuration with a deterministic NLP fallback in stub mode) or a **Manual Line-Item Builder**, customize reusable organization templates, inspect a live WYSIWYG preview, print/export clean PDFs, and queue saved invoices straight into the payroll intake workflow.
4. **Private Email Dispatch & Built-In Contractor Inbox Preview:** Introduce a port-based Email Delivery Adapter supporting optional live email delivery via Resend alongside a default full-fidelity Sandbox Inbox. Finance Managers can email branded invoices directly from the Invoice Studio and dispatch individual or bulk Confidential Payout Claim Emails from Batch Detail—while judges and users can inspect every rendered HTML email in a built-in Contractor Inbox Preview and click straight through the branded Passkey claim button into the Contractor Claim Portal.
5. **Public-vs-Private ZK Privacy Explorer, MPC Treasury Console & Org Policy Controls:** Make zero-knowledge confidentiality undeniable through a side-by-side **Public Stellar Blockchain vs. Private Organization Vault** visualizer (with a live Redact/Reveal toggle and a `0 bytes of salary/PII leaked` verification badge), a dedicated Fystack MPC Treasury console with an Aggregate Lump-Sum Funding Transfer Ledger, and an Organization Policy & Governance settings page syncing the default AI policy cap USD directly into payroll audits.
6. **High-Trust Landing Page & Human-First Contractor Claim Portal:** Upgrade the landing page with institutional fintech polish, live clickable Stellar Testnet Verifier and Escrow contract verification links, and a plain-English Custody & Zero-Leak Guarantee card, and add an "Escrow Verified · Funds Locked on Stellar" trust banner and plain-English zero-crypto reassurance to the Contractor Claim Portal without breaking any existing automated test selectors.

## User Stories

### Authentication, Sessions & Multi-Organization Workspace

1. As a Finance Manager visiting the dashboard without an active session, I want to be redirected to a clean login page that remembers my intended destination, so that organization payroll data is protected behind authenticated workspace access.
2. As a hackathon judge evaluating Confide in a 2-minute demo, I want a 1-click "Enter Demo Workspace" button on the login screen that signs me into a pre-seeded organization (*Acme Global Ltd.*) immediately, so that I can explore the full SaaS workflow with zero signup friction.
3. As a Finance Manager, I want to sign in with an email address and password backed by a signed HTTP-only session cookie, so that authentication behaves like a real B2B SaaS application rather than client-side mock state.
4. As a new company operator, I want to register an account and create my initial organization workspace from the login screen, so that I can onboard my own company cleanly.
5. As a Finance Manager managing multiple legal entities, I want an Organization Switcher in the sidebar to switch between organizations (such as *Acme Global Ltd.* and *Andes Remote Labs S.A.*) or create a new organization via a modal, so that batches, invoices, policies, and audit logs stay scoped per entity.
6. As a Finance Manager, I want a clearly accessible Sign Out action in the workspace sidebar and settings page that clears my session cookie and returns me to the login screen, so that I can securely end my session on shared devices.
7. As an automated verification runner or direct operator navigating to the payroll run route, I want the payroll workflow to render immediately inside the workspace shell (using my authenticated organization when signed in, or seamlessly defaulting to the demo organization preview when unauthenticated), so that existing payroll E2E journeys remain 100% green without regressions.
8. As a Contractor / Vendor opening a Private Claim Link, I want the Claim Portal to remain completely public and login-free, so that I never need an employer SaaS account to claim my payout.

### Executive Dashboard, Guided Checklist & Persistent Batch Ledger

9. As a Finance Manager, I want an Executive Dashboard showing real persisted KPIs (Confidential USDC Committed, Claim Completion Rate with visual progress, Fystack MPC Treasury Balance, and Batches / Verified Claims), formatted in bank-grade currency notation with exact Stroops precision available underneath, so that I can assess payroll health at a glance.
10. As a hackathon judge or first-time evaluator, I want a live Guided Demo Checklist on the dashboard that tracks completion across invoicing, escrow lock, email dispatch, private claim, and privacy inspection automatically from real store state, so that I can experience the entire value proposition in under two minutes.
11. As a Finance Manager, I want to see a live Reflector Oracle FX strip for supported payroll currencies (`CLP`, `TRY`, `IDR`, `USD`) and a visual disbursement breakdown across recent batches on the dashboard, so that I have immediate FX and treasury context.
12. As a Finance Manager, I want every locked and pending-approval payroll batch persisted per organization in a dedicated Batches & Escrows ledger, so that refreshing the page never loses my batch state, Merkle Root, or Private Claim Links.
13. As a Finance Manager, I want a dedicated Batch Detail page showing live contractor claim completion progress (`claimed / total`), Fystack Transfer Lifecycle status (including transfer ID, `X-Idempotency-Key`, and a refresh control when `PENDING_APPROVAL`), Trustless Work Escrow and Soroban Merkle Root Stellar Explorer links, and copyable Private Claim Links with one-click Contractor Portal launch, so that I can manage disbursement end to end.
14. As a compliance auditor or Finance Manager, I want to download a Zero-PII Compliance Attestation JSON receipt for any committed batch containing the organization name, batch ID, `merkleRoot`, escrow and verifier contract IDs, Fystack transfer reference, `kycEnforced: true`, `leakedSalaryBytes: 0`, and spent nullifier count, so that I can archive verifiable proof of compliant payout without exposing employee salaries.
15. As a Finance Manager, I want a persistent timestamped Security & Compliance Audit Log recording sign-ins, organization policy updates, invoice creations, email dispatches, batch locks, MPC funding, and compliance exports, so that my organization maintains a real accountability trail.

### AI & Manual Custom Invoice / Payslip Template Studio

16. As a Finance Manager, I want a dedicated Invoice & Payslip Studio where I can draft contractor payslips or vendor invoices using either a natural-language AI prompt or a structured manual editor, so that I can create clean billing documents without leaving Confide.
17. As a Finance Manager using the AI Draft Generator, I want to describe an obligation in plain English (including quick one-click presets for CLP, TRY, and IDR contractors) and receive a Zod-validated structured invoice draft with recipient details, email, currency, milestone, due date, and itemized line items, so that invoice creation takes seconds.
18. As a Finance Manager working in offline or stub AI mode, I want the AI Draft Generator to fall back cleanly to a deterministic natural-language parser, so that invoice drafting works reliably in demos and automated tests without external LLM dependencies.
19. As a Finance Manager using the Manual Builder, I want to edit recipient name, email, tax ID, KYC verification flag, currency (`CLP`, `TRY`, `IDR`, `USD`), milestone, due date, notes, and multiple dynamic line items with automatic subtotal and total math calculation, so that every invoice is accurate.
20. As a Finance Manager, I want to switch between reusable organization invoice templates (such as *Executive Minimal*, *Corporate Ledger*, and *Confidential Dark*) and create custom branded templates with my organization's accent color, legal entity header, and payment footer, so that every contractor receives consistent, trustworthy documentation.
21. As a Finance Manager, I want a live WYSIWYG preview of the formatted invoice or payslip alongside a Print / Export PDF action, so that I can inspect and save tangible financial documents.
22. As a Finance Manager, I want to queue saved invoices from the Invoice Studio directly into the Payroll Run workflow ("Import Invoices from Studio"), so that drafted invoices flow seamlessly through the AI Auditor, Reflector Oracle FX pricing, Fystack MPC Solvency Check, and Trustless Work Escrow lock.

### Private Email Dispatch & Contractor Inbox Preview

23. As a Finance Manager, I want to send a branded invoice or payslip directly to an employee or vendor's email address from the Invoice Studio, so that recipients receive official billing confirmation immediately.
24. As a Finance Manager reviewing a locked batch in Batch Detail, I want to enter or edit each contractor's email address and dispatch either an individual Private Claim Email or bulk-dispatch Confidential Payout Claim Emails to every contractor in the batch, so that Private Claim Links are delivered cleanly instead of manually pasted.
25. As a platform operator, I want email delivery hidden behind a clean port-based Email Delivery Adapter configured via an optional `[email]` configuration section supporting both a default Sandbox Inbox adapter (zero external credentials required) and a live Resend REST API adapter, so that real emails work when configured while demos and E2E tests stay deterministic.
26. As a hackathon judge or Finance Manager, I want an Email Dispatch Log & Contractor Inbox Preview page listing every dispatched invoice and claim email with recipient, subject, delivery mode, and timestamp, plus an interactive rendered HTML email viewer where I can read the exact email and click the branded "Claim USDC Privately with Passkey" button straight into the Contractor Claim Portal, so that the full employer-to-contractor delivery loop can be demonstrated live.

### Public-vs-Private ZK Privacy Explorer, MPC Treasury Console & Org Settings

27. As a hackathon judge or Finance Manager, I want an interactive Privacy & ZK Explorer showing a side-by-side comparison for any locked batch between the **Public Stellar Blockchain** pane (only aggregate USDC lump sum, 32-byte `merkleRoot`, `escrowContractId`, spent `nullifierHash`es, and 256-byte Groth16 Proof size with a `0 bytes of salary/PII leaked` badge) and the **Private Organization Vault** pane (off-chain recipients, individual USDC payouts, KYC flag = 1, and invoice IDs), so that zero-knowledge confidentiality is visually undeniable.
28. As a presenter running a live demo, I want a Redact / Reveal toggle on the Private Organization Vault pane so that I can dramatically demonstrate what remains confidential off-chain versus what is visible on the public ledger.
29. As a Finance Manager, I want a dedicated MPC Treasury console showing the organization's Fystack MPC Treasury Stellar address, XLM and USDC balances, USDC trustline readiness, Provision / Refresh controls, and an Aggregate Lump-Sum Funding Transfer Ledger with every transfer ID, `X-Idempotency-Key`, status, and Stellar Explorer link, so that corporate custody is transparent and auditable.
30. As a Finance Manager, I want an Organization & Compliance settings page to update my organization's name, legal entity details, and default AI policy cap USD (which automatically syncs into new payroll audits), inspect separation-of-duties team governance roles (*Finance Admin*, *MPC Approver*, *Compliance Auditor*), and browse the full Compliance Audit Log.

### Upgraded Payroll Wizard, Landing Page & Contractor Claim Trust

31. As a Finance Manager running a new payroll batch, I want the payroll workflow hosted inside the SaaS workspace shell with a clear 4-step progress stepper (*Intake & AI Audit* → *Review & Resolve* → *Reflector FX & Solvency* → *MPC Funding & Lock*), an option to import saved Studio invoices, and a post-lock button jumping straight to Batch Detail and the Privacy Explorer, while preserving all deterministic audit, FX, MPC solvency, and escrow locking guarantees.
32. As a prospective CFO or hackathon judge visiting the landing page, I want an institutional fintech aesthetic with crisp iconography, a live verifiable On-Chain Contract Trust Strip populated from runtime configuration linking directly to the deployed Stellar Testnet Soroban Verifier and Escrow contracts on Stellar Expert, a plain-English Custody & Zero-Leak Guarantee summary, and direct Sign In / Open Workspace actions, so that the platform immediately earns credibility.
33. As a Contractor / Vendor opening a Private Claim Link, I want a clear "Escrow Verified · Funds Locked on Stellar" trust banner with clickable Stellar Explorer escrow proof and plain-English zero-crypto reassurance (*no browser extension, no seed phrase, $0 gas fees, unlinkable fresh Passkey Smart Wallet*), alongside the verifiable ZK Proof Inspector, so that claiming my payout feels safe and legitimate.

## Implementation Decisions

### Authentication, Session Security & Multi-Tenancy
- **Signed HTTP-Only Cookie Sessions:** Implement server-side session cookies (`confide_session`) signed with HMAC-SHA256 using `app.session_secret` from the typed Zod configuration loader (auto-generated into gitignored local `.ini` config and documented in the example `.ini` template, with a safe derived fallback if omitted in ephemeral test runs). Verify signatures in constant time and set `HttpOnly`, `SameSite=Lax`, and `Path=/`.
- **Password Storage:** Hash passwords with Node's native `crypto.scryptSync` and per-user random salts (zero additional native dependencies).
- **Backward-Compatible Multi-Org Persistence:** Extend the validated JSON store schema with default-initialized collections for `auth` (`users`, `organizations`, `auditEvents`), `invoiceTemplates`, `invoices`, and `emails`, and add optional `orgId` (defaulting to the primary demo organization) to stored and pending batch records so existing snapshots and API callers continue parsing with zero migration breakage.
- **Zero-Regression Access Policy:** Gate the SaaS dashboard routes (`/dashboard` and nested routes) behind the signed session cookie, redirecting unauthenticated browsers to `/login` with a safe relative `next` query parameter. Keep `/employer` immediately usable inside the SaaS workspace shell (hydrating the authenticated org when signed in, or a demo organization preview context when unauthenticated) and keep `/claim/[token]` completely public so every existing Playwright browser E2E journey stays green.

### Custom Invoice & Payslip Template Studio
- **Dual Creation Modes (AI + Manual):** Provide a unified invoice domain schema (invoice ID, recipient name, recipient email, tax ID, `kycVerified`, currency, dynamic line items with exact computed total, milestone, due date, template reference, notes, and lifecycle status). Expose a generation endpoint that uses the configured OpenAI-compatible AI provider with strict Zod validation when enabled, and falls back to a deterministic natural-language parser when running in `stub` mode.
- **Reusable Branded Templates & Printable Output:** Ship pre-seeded organization templates (*Executive Minimal*, *Corporate Ledger*, *Confidential Dark*) and allow creating custom organization templates. Render clean, self-contained HTML for live preview and browser Print-to-PDF export.
- **Payroll Intake Bridge:** Allow queuing one or more saved Studio invoices directly into the payroll intake workflow so they pass through the exact same `Deterministic Post-Processing Validator`, Reflector Oracle FX quoting, Fystack MPC Solvency Check, and Trustless Work Escrow locking pipeline.

### Port-Based Email Delivery & Built-In Contractor Inbox Preview
- **Email Configuration & Swappable Adapter Port:** Add an optional `[email]` section to the typed Zod configuration (`adapter_mode`: `stub` | `live`, `resend_api_key`, `from_email`, `from_name`). Keep all email dispatch behind a narrow `EmailDeliveryAdapter` interface:
  - `SandboxEmailAdapter` (default): renders the full branded HTML email and records it in the persisted email store with status `delivered_sandbox`, powering the built-in Contractor Inbox Preview.
  - `ResendEmailAdapter` (`live` mode with API key): dispatches the rendered HTML email via Resend's HTTP API and logs the delivery ID and receipt in the persisted email store.
- **Email Templates:** Support two branded HTML templates: (1) **Invoice / Payslip Notification** sent from the Invoice Studio and (2) **Confidential Payout Claim Email** sent per contractor or in bulk from Batch Detail containing the contractor's Private Claim Link behind a prominent Passkey Claim CTA.
- **Security Boundary:** Never expose email provider secrets to client bundles, and ensure Private Claim Links remain off-chain (never logged to Soroban or Fystack).

### Institutional Fintech Design System & Trust Surfaces
- **Design Language:** Adopt a calm dark-slate fintech visual hierarchy with `lucide-react` icons, crisp borders, restrained semantic colors, and bank-grade primary currency formatting (`$3,643.50 USDC`) paired with exact 7-decimal / integer Stroops settlement metadata underneath so financial precision and existing automated assertions are both preserved.
- **App Chrome Separation:** Conditionally render marketing header/footer chrome only on public marketing and standalone contractor claim routes while rendering full-height sidebar workspace chrome on SaaS application routes and clean split-screen chrome on `/login`.
- **Live On-Chain Verifiability:** Surface the actual deployed Stellar Testnet `verifierContractId` and `escrowContractId` from the runtime config endpoint on both the landing page and the Privacy Explorer as clickable Stellar Expert links.
- **Live Claim Progress & Compliance Attestation:** Compute each batch's `claimedCount / totalClaims` dynamically from persisted nullifier spend state and expose a downloadable Zero-PII Compliance Attestation JSON endpoint that proves KYC enforcement and zero on-chain salary exposure without outputting individual payout amounts or recipient names.

## Testing Decisions

### What Makes a Good Test
- Verify external observable behavior and security/product invariants across HTTP API responses and real browser user journeys—auth redirects, cookie issuance/clearing, organization scoping, deterministic math and schema validation, batch persistence across reloads, rendered email preview links into the Claim Portal, and zero-regression execution of all existing payroll, FX, Fystack MPC, and ZK claim workflows. Never test private React state or internal helper functions.

### Testing Seams
- **Reuse Existing Seam 1 (Application Workflow Seam — Web App & API Boundary):** Drive all new authentication, multi-org, dashboard, invoice studio, email dispatch, privacy explorer, and settings journeys through Playwright (`APIRequestContext` for HTTP endpoints + Playwright browser automation for UI journeys), swapping only thin external boundary ports (`AI Auditor`, `Reflector Oracle`, `Fystack MPC Treasury`, `Trustless Work Escrow`, `Passkey Smart Wallet`, `Soroban Verifier`, and the new `EmailDeliveryAdapter` defaulting to `SandboxEmailAdapter`).
- **Zero New Testing Seams:** Keep total repository testing seams at two (Seam 1 for Web App & API, Seam 2 for ZK Circuit → Soroban Verifier Contract, which remains untouched).

### Prior Art
- Follow the established Playwright patterns in the repository's existing API and browser test suites (`e2e/api/*.spec.ts` and `e2e/browser/*.spec.ts`), keeping all 7 existing browser specs and all existing API specs passing alongside new SaaS workspace, invoice studio, email dispatch, and privacy explorer tests.

## Out of Scope

- **External OAuth / Enterprise SSO (SAML / OIDC) & Password Reset Emails:** Cookie-based email/password auth, new organization registration, and 1-click Demo Workspace sign-in cover the hackathon B2B SaaS scope; third-party SSO and forgot-password recovery flows are out of scope.
- **Production Relational Database Migration:** All workspace, organization, invoice, email, and audit records persist through the repository's existing atomic Zod-validated JSON store so local and Testnet runs remain zero-infrastructure.
- **Server-Side Headless Browser PDF Rendering:** Invoice PDFs are generated via clean print-styled HTML (`window.print()` / Save as PDF) and downloadable HTML documents rather than bundling a heavy headless PDF engine.
- **Mainnet Transactions or Production Custody:** The repository's strict Stellar Testnet-only and Fystack Sandbox-only guards remain unconditionally enforced.
- **Changes to Circom Circuits or Soroban Rust Contracts:** Existing BN254 Groth16 circuits, ZK Compliance SDK math, and deployed Soroban Testnet contracts remain unchanged.

## Further Notes

- **Hackathon Narrative Impact:** Upgrading Confide into an institutional B2B SaaS with AI/Manual Invoice Studio, branded Contractor Claim Email Dispatch (with live Inbox Preview), and a side-by-side **Public Stellar Ledger vs. Private Org Vault** ZK visualizer turns invisible cryptography into an immediate, unmistakable 2-minute judge story across both *Build Your Bridge* and *Stellar Payments with Fystack*.
- **Zero-Regression Discipline:** Every existing E2E selector, `data-testid`, button label, `main[data-ready="true"]` readiness marker, and API contract on `/employer` and `/claim/[token]` must be preserved throughout the upgrade.
