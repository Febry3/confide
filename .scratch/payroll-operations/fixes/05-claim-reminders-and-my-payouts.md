# Fix Record 05: Claim Reminders & Private "My Payouts" History

- **Ticket:** `.scratch/payroll-operations/issues/05-claim-reminders-and-my-payouts.md`
- **Completed:** 2026-12-20

## Problem
Contractors who forgot to claim their Private Claim Links were never reminded, Finance Managers had no manual reminder controls, and contractors had no local record of payouts they had claimed. Any server-side payout history would have weakened the privacy model.

## Fix
- Added per-organization reminder policy (`reminderDelayDays`, `reminderMaxCount`) in the typed config (`[reminders]` defaults + env overrides), organization schema/API/UI, and per-claim `reminderCount` / `lastRemindedAt` columns (`0007_stormy_maginty.sql`) surfaced in Batch Detail.
- Added a shared secured-trigger endpoint `/api/reminders/trigger` using the same timing-safe scheduler secret helper. It sends reminders only for unclaimed claims past the delay (or since the previous reminder), stops after a claim is made or the cap is reached, uses the existing Sandbox/Resend email adapter and writes `reminder` emails to the Contractor Inbox Preview.
- Added manual reminder send (`POST /api/batches/[batchId]/reminders`) for one or all unclaimed contractors with maker-only server-side role enforcement, recipient email validation/update, cap/claimed checks and Compliance Audit Log events.
- Added the public `/my-payouts` page backed only by `localStorage` (`confide:my-payouts:v1`), populated from the claim portal on successful claims, with local CSV export, persistent reload and clear controls. No server endpoint stores or returns contractor payout history.
- Preserved existing claim portal selectors, proof/claim flow and replay protection.

## Evidence
- `e2e/api/reminders.spec.ts`: 1 test passes covering secured trigger rejection, timing delay, auto reminders + Sandbox inbox records, caps, stopping after claim, manual single/all reminders, manager role enforcement (auditor/checker forbidden, cross-org 404), audit events and absence of any server-side history endpoint.
- `e2e/browser/reminders-my-payouts.spec.ts`: 1 test passes covering manual reminder from Batch Detail, real Passkey + Groth16 claim, local My Payouts population, CSV export download, reload persistence and clear.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/e2e exec playwright test api/reminders.spec.ts browser/reminders-my-payouts.spec.ts --trace=off
```

## Residual Risks
- Automatic reminder scheduling depends on an external cron calling the secured trigger endpoint (documented in `docs/scheduler-wiring.md`).
- Claims without a recipient email are skipped automatically; manual reminders require an email to be entered/saved first.
- `localStorage` history is per-browser/device and is intentionally lost when the contractor clears it or changes devices unless exported.
