# Spec: Payroll Operations — Payee Directory, Maker/Checker Approvals, Recurring Runs, Analytics, Reminders, Tax Estimation & Escrow Refund

**Status:** ready-for-agent
**Labels:** enhancement, ready-for-agent
**Tracker Path:** `.scratch/payroll-operations/spec.md`

## Problem Statement

Confide can lock one confidential payroll batch end to end (AI Auditor → Reflector FX → Fystack MPC Treasury → Trustless Work Escrow → ZK Payroll Verifier Contract → Passkey claim), but it behaves like a one-shot tool rather than payroll software a finance team would run every month:

1. **No recurring payroll.** Every batch is built from a fresh CSV or invoice upload. There is no saved roster of recipients and no schedule, so a monthly run means re-uploading and re-auditing the same data each time.
2. **No separation of duties.** The same Finance Manager can draft, approve and lock a batch. Roles such as *Finance Admin*, *MPC Approver* and *Compliance Auditor* are displayed but not enforced, which weakens the trust story for a product that moves money.
3. **No operational visibility or reporting.** There are no spend analytics, no exportable reports for accountants, and no way to see which contractors have not claimed.
4. **Dead-end for contractors and unclaimed funds.** Recipients have no record of past payouts, nobody nudges contractors who forget to claim, and escrow funds for a batch that is never claimed have no refund path.
5. **No tax awareness for Indonesian payroll.** Finance teams paying Indonesian staff or contractors must compute PPh 21 withholding by hand.

## Solution

Add a payroll-operations layer on top of the existing pipeline, without weakening any custody, privacy or AI-boundary invariant:

1. **Payee Directory** — an organization-scoped roster of employees, contractors and vendors (name, email, tax identifiers, KYC status, currency, default amount, tax profile) used to build batches in a few clicks.
2. **Maker/Checker Approval Workflow** — enforced roles and a Payroll Draft lifecycle (`draft` → `submitted` → `approved` / `rejected` → `locked`). The drafter can never approve their own draft, and only an approver can trigger the lock.
3. **Recurring Payroll Schedules** — weekly, biweekly or monthly schedules over selected payees that generate a **Payroll Draft** on the due date and notify the organization. A schedule never locks funds; a human approver always does.
4. **Payroll Analytics and Report Export** — spend by currency, month-over-month totals, claim rate and anomaly counts, plus CSV and print-to-PDF reports for accountants.
5. **Claim Reminders and a Private "My Payouts" History** — automatic reminder emails for unclaimed Private Claim Links, and a contractor-side payout history stored only on the contractor's own device so it never links back to the employer.
6. **Indonesian PPh 21 Withholding Estimator** — an optional, clearly-labelled estimate that converts gross to net per payee before the batch is priced.
7. **Unclaimed-Escrow Refund** — an employer-authorized batch cancellation enforced by the ZK Payroll Verifier Contract, so unclaimed escrow can be returned to the employer without leaving claims exploitable.

## User Stories

### Payee Directory
1. As a Finance Manager, I want a payee directory scoped to my organization, so that I stop retyping recipients every payroll run.
2. As a Finance Manager, I want to add a payee with name, email, payee type (employee, contractor, vendor), tax ID, KYC status, payout currency and default gross amount, so that batches can be built from saved data.
3. As a Finance Manager, I want to edit, deactivate and reactivate payees, so that people who leave stop appearing in new runs without losing history.
4. As a Finance Manager, I want to import payees from a CSV and see row-level validation errors, so that I can onboard a roster quickly.
5. As a Finance Manager, I want to select payees and add them to a new Payroll Draft with their default amounts, so that I can start a run without uploading a file.
6. As a Finance Manager, I want payee emails unique within my organization, so that duplicates cannot be created by accident.
7. As a compliance officer, I want payees without verified KYC flagged in the directory and blocked from inclusion in a draft the same way the AI Auditor blocks `MISSING_KYC`, so that compliance rules stay consistent.
8. As a Finance Manager, I want every payee change recorded in the Compliance Audit Log, so that edits are accountable.
9. As a Finance Manager in one organization, I want to never see another organization's payees.

### Maker/Checker Approval Workflow
10. As a Finance Admin (maker), I want to create a Payroll Draft from uploads, the Invoice Studio or the payee directory and submit it for approval, so that nothing is locked until a second person agrees.
11. As an MPC Approver (checker), I want an approval queue of submitted drafts showing totals, currencies, FX quote age, solvency result and anomaly counts, so that I can review before approving.
12. As an MPC Approver, I want to approve or reject a draft with a required reason on rejection, so that the drafter knows what to fix.
13. As an organization, I want the system to refuse approval when the approver is the same user who drafted it, so that separation of duties is real.
14. As an organization, I want the Lock Batch Escrow action to be available only for an approved draft and only to a user holding the approver role, so that a drafter cannot bypass review.
15. As a Compliance Auditor, I want read-only access to drafts, batches, the audit log and reports but no ability to draft, approve or lock, so that auditors cannot alter payroll.
16. As an organization admin, I want to assign and change member roles in settings and invite members by email, so that roles map to real people.
17. As a hackathon judge, I want one-click demo sign-ins for a maker, a checker and an auditor, so that the approval flow can be shown in two minutes without creating accounts.
18. As a Finance Manager, I want an approved draft to become invalid if its contents change after approval, so that approved numbers are exactly what gets locked.
19. As an organization, I want every draft state transition recorded in the audit log with actor and timestamp.
20. As an existing user of the employer payroll page, I want the current single-user flow to keep working in a demo organization configuration where one person holds both roles, so that existing tests and quick demos are unaffected.

### Recurring Payroll Schedules
21. As a Finance Manager, I want to create a schedule with a name, cadence (weekly, biweekly, monthly), day of period, time zone and a set of payees with amounts, so that recurring payroll is defined once.
22. As a Finance Manager, I want to pause, resume, edit and delete a schedule, so that changes to the team are reflected.
23. As a Finance Manager, I want to see each schedule's next run date and last run result.
24. As an organization, I want a due schedule to generate a Payroll Draft that goes through the same AI audit rules, policy cap, KYC gate and FX pricing as a manual draft, so that automation never skips controls.
25. As an organization, I want schedule-generated drafts to stop at `submitted` and notify approvers by email and on the dashboard, so that no funds move without a human approval.
26. As a Finance Manager, I want a "Run now" control and a "Simulate next period" control that create a draft immediately, so that recurring payroll can be demonstrated without waiting for a calendar date.
27. As an operator, I want the scheduled-run trigger protected by a secret so that only the scheduler can call it, and duplicate triggers for the same period to be ignored, so that a retry never creates two drafts.
28. As a Finance Manager, I want a missed or failed run recorded with a reason (for example an inactive payee or no treasury balance), so that problems are visible instead of silent.

### Payroll Analytics and Report Export
29. As a Finance Manager, I want a dashboard view of total spend by currency, month-over-month change, number of batches and payees paid, so that I understand payroll at a glance.
30. As a Finance Manager, I want claim rate, average time to claim and unclaimed amount per batch, so that I can follow up on late claims.
31. As a Finance Manager, I want anomalies caught by the AI Auditor summarized over time, so that I can see audit value.
32. As an accountant, I want to export a batch or date-range payroll report as CSV, so that I can reconcile in my own tools.
33. As an accountant, I want a print-ready report view that saves cleanly as PDF, so that I can archive it.
34. As a compliance officer, I want exports to remain inside the organization's authenticated workspace and never be written to chain or to Fystack, so that salary confidentiality holds.

### Claim Reminders and Private "My Payouts"
35. As a Finance Manager, I want to configure a reminder delay and have unclaimed contractors emailed again automatically, so that I do not chase them manually.
36. As a Finance Manager, I want to send a reminder manually to one or all unclaimed contractors from the batch page.
37. As a Finance Manager, I want reminders to stop once a claim is made, and to be capped at a maximum count, so that contractors are not spammed.
38. As a contractor, I want a "My payouts" page on my own device listing payouts I have claimed with amount, date and explorer link, so that I have a record.
39. As a contractor, I want this history stored only in my browser and never linked to my employer or wallet by the server, so that the privacy model is not weakened.
40. As a contractor, I want to export my local payout history, so that I can keep it when I change devices.

### PPh 21 Withholding Estimator
41. As an Indonesian Finance Manager, I want to enable the estimator per organization and set a tax profile per payee (resident status, marital/dependents status, NPWP present, employee or freelancer), so that estimates use the right category.
42. As a Finance Manager, I want a gross-to-net breakdown per payee showing the estimated PPh 21 and the net amount that becomes the Payout Leaf, so that I can see what the contractor receives.
43. As a Finance Manager, I want the withheld total shown as an off-chain tax liability for the run, so that I know what to remit.
44. As a compliance officer, I want the estimate clearly labelled as an estimate with its calculation basis, so that nobody mistakes it for a filed tax computation.
45. As an organization outside Indonesia, I want the feature off by default and invisible, so that it does not clutter the product.

### Unclaimed-Escrow Refund
46. As a Finance Manager, I want to set an expiry for a batch and see its status as `expired` when it passes with unclaimed leaves, so that stale batches are obvious.
47. As an employer, I want to cancel an expired batch and recover the unclaimed escrow balance, so that funds are not stranded.
48. As a contractor, I want claims against a cancelled batch to be rejected with a clear message, so that I am not misled by an old link.
49. As a compliance officer, I want cancellation to require employer authorization enforced by the ZK Payroll Verifier Contract, so that no third party can cancel a batch.
50. As a compliance officer, I want already-claimed leaves to remain paid and unaffected by cancellation, so that completed payouts are never reversed.
51. As an auditor, I want cancellation and refund recorded in the audit log with transaction links.

## Implementation Decisions

### Domain model
- **Payee:** organization-scoped record with unique-per-organization email, type, KYC flag, payout currency, default gross amount (decimal, validated), optional tax profile, `active` flag and timestamps. Payee data lives only in the organization's off-chain database.
- **Payroll Draft:** the missing entity between "uploaded rows" and "locked batch". It stores validated payout items, source (`manual`, `invoice-import`, `payee-directory`, `schedule`), status, drafter, approver, rejection reason and a content hash computed when approved. The existing lock path consumes an approved draft; its API contract for direct callers and the existing employer page must keep working.
- **Payroll Schedule:** cadence, anchor day, time zone, payee selection with amounts, status (`active` / `paused`), `nextRunAt`, and run history with an idempotency key per period.
- **Reminder state:** per claim, reminder count and last-reminded time, stored beside the claim; reminder policy lives on the organization.
- **Batch expiry and cancellation:** optional expiry on a batch plus a cancelled status recorded after the on-chain cancellation succeeds.
- **Roles:** map the displayed governance roles onto enforced member roles — *Finance Admin* (maker), *MPC Approver* (checker), *Compliance Auditor* (read-only). Enforcement is server-side on every mutating route, derived from the signed session, never from client input.

### Approval and lock invariants
- The approver must differ from the drafter. A draft's content hash is recomputed at lock time and must match the approved hash.
- Scheduled and AI-assisted paths can create and submit drafts but can never approve or lock; the AI Auditor stays read-only.
- Demo organizations ship with a maker, a checker and an auditor user plus judge-friendly demo sign-ins, and the original single-user demo flow remains available so legacy journeys are not broken.

### Scheduling
- A secured trigger endpoint, authenticated by a configured secret, processes all due schedules; processing is idempotent per schedule and period. Deployment wiring supports an external scheduler (for example Vercel Cron or a Supabase scheduled job), but correctness must not depend on a specific platform, and the same logic is reachable through the "Run now" and "Simulate next period" actions.
- A schedule run reuses the existing deterministic audit, policy cap, KYC gate and Reflector FX pricing; it never calls the lock or Fystack transfer paths.

### Analytics and exports
- Analytics are computed from persisted batches, claims and audit data with exact integer Stroops aggregation; display formatting happens at the edge. Exports are generated server-side per authenticated organization and are never published on-chain.

### Contractor history
- "My payouts" is client-only storage on the contractor's device, written when a claim succeeds. No server endpoint maps a wallet or claim to a person's history. Reminder emails go only to the email the employer already holds.

### Tax estimation
- A pure, unit-tested calculation module behind a narrow interface, using the Indonesian monthly effective-rate (TER) method for employees and the relevant freelancer rules, with rate tables cited to their regulatory source in the implementation notes and a clear "estimate" label in the UI. The net amount, not the gross, becomes the Payout Leaf. Withheld amounts are tracked as an off-chain liability only; no on-chain tax remittance is in scope.

### Contract change (refund path)
- Add an employer-authorized cancel operation to the ZK Payroll Verifier Contract that marks a batch cancelled; claim verification must then reject that batch with a distinct error. Because this changes a deployed Testnet contract, it requires a recorded ADR, updated contract tests, a Testnet redeploy with the new contract ID documented, and adapter changes so the escrow refund is requested only after cancellation succeeds. Circuits and the verifying key are unchanged.

## Testing Decisions

### What makes a good test
- Assert external behavior: HTTP responses, role-enforcement outcomes, state transitions, generated drafts, exported file contents, reminder emails in the Sandbox inbox, and claim rejection after cancellation. Do not assert internal helpers or component state.

### Seams
- **Seam 1 (Application Workflow Seam, Playwright API + browser)** is reused for every web feature, with the existing swappable adapters. Scheduling and reminders are driven through the secured trigger endpoint and the manual "Run now" and "Send reminder" actions rather than real clocks.
- **Seam 2 (Circuit → SDK → Verifier Contract harness)** is extended only for the cancellation behavior: cancel by the employer succeeds, cancel by anyone else is rejected, claims after cancellation are rejected, and claims made before cancellation remain valid.
- Pure calculation logic (PPh 21, schedule next-run computation, period idempotency) is covered through the highest available seam, preferring API-level tests that exercise it end to end.

### Prior art
- Follow the existing Playwright API and browser suites and the contract test harness already in the repository. All existing specs must keep passing.

## Out of Scope
- Attendance, leave, employee self-service HR records and benefits administration.
- Bank payouts, fiat on/off-ramps and BPJS contribution calculation.
- Automatic approval or automatic locking of any batch.
- Filing or remitting taxes; the estimator is advisory only.
- Mainnet deployment; Stellar Testnet and Fystack Sandbox guards remain enforced.
- Changes to Circom circuits or the verifying key.

## Further Notes
- Deadline context: the hackathon submission deadline is December 20, 2026. The ticket order front-loads the highest-value items (directory, approvals, recurring drafts, analytics); tax estimation and the contract refund path are last and safe to drop if time runs out.
- New ubiquitous-language terms to add to the glossary: Payee, Payroll Draft, Maker/Checker, Payroll Schedule, Claim Reminder, Batch Cancellation.
