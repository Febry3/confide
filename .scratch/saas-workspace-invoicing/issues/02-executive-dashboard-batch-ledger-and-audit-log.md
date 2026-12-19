# 02: Executive Dashboard, Persistent Batch Ledger & Compliance Audit Log

**What to build:** Deliver the persistent executive finance workspace and batch lifecycle management backed strictly by real persisted store state: scope newly locked and pending batches by active `orgId`, record timestamped Security & Compliance Audit Log events on workspace mutations, build `/dashboard` (4 live KPI cards, auto-updating Guided Demo Readiness Checklist, live Reflector Oracle FX strip, visual disbursement breakdown, recent batches table, and live Compliance Audit Log), build `/dashboard/batches` and `/dashboard/batches/[batchId]` (persistent batch ledger surviving browser refresh, live contractor claim completion progress `claimed / total`, Fystack Transfer Lifecycle details with pending refresh, Stellar Explorer links, copyable Private Claim Links with 1-click Contractor Portal launch, and downloadable Zero-PII Compliance Attestation JSON), and upgrade `/employer` inside the SaaS workspace shell with a visual 4-step progress stepper and direct post-lock links into Batch Detail while preserving every existing E2E selector.

**Blocked by:** `01: Signed-Cookie Auth, Multi-Organization Workspace & App Shell`

**Status:** ready-for-agent

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/saas-workspace-invoicing/fixes/02-executive-dashboard-batch-ledger-and-audit-log.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [ ] Stored and pending batch schemas include backward-compatible optional `orgId` (defaulting cleanly for legacy records) and `POST /api/batches/lock` associates new batches with the caller's active organization and appends a Compliance Audit Log event.
- [ ] Batch listing and dashboard summary APIs return organization-scoped batches enriched with live claim completion counts (`claimedCount / totalClaims`) derived from spent `nullifierHash` state, live Reflector Oracle FX quotes, Fystack MPC Treasury summary, audit log entries, and Guided Demo Checklist progress.
- [ ] A Compliance Attestation download endpoint returns a validated Zero-PII JSON receipt per committed batch proving `kycEnforced: true`, `leakedSalaryBytes: 0`, `merkleRoot`, contract/transfer references, and spent nullifier count without exposing recipient names or individual salaries.
- [ ] `/dashboard` renders 4 live KPI cards (bank-grade USDC headline + Stroops metadata), the auto-updating Guided Demo Checklist, live Reflector FX strip, custom SVG disbursement breakdown, Recent Confidential Batches table, and live Compliance Audit Log (plus a guided empty state when an organization has no batches yet).
- [ ] `/dashboard/batches` and `/dashboard/batches/[batchId]` persist all locked and pending batches across page reloads, display live claim progress, Fystack transfer ID and `X-Idempotency-Key` (with status refresh for `PENDING_APPROVAL`), Stellar Explorer links, copyable Private Claim Links, and the Compliance Attestation JSON download button.
- [ ] `/employer` renders inside the SaaS workspace shell with a 4-step progress stepper and post-lock navigation to Batch Detail while remaining directly accessible for automated tests and keeping 100% of existing `e2e/browser/*.spec.ts` selectors and assertions green.
- [ ] Playwright API and browser tests cover batch persistence across reload, live claim count updates, compliance attestation download, audit log visibility, and `tsc --noEmit` + full existing E2E suite pass with zero regressions.
