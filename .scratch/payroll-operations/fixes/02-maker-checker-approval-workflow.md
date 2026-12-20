# Fix Record 02: Maker/Checker Approval Workflow & Role Enforcement

- **Ticket:** `.scratch/payroll-operations/issues/02-maker-checker-approval-workflow.md`
- **Completed:** 2026-12-20

## Problem
Roles were only labels. One user could draft, approve and lock a batch with no separation of duties, there was no persisted Payroll Draft lifecycle, no approval queue and no way to assign enforced member roles or demo each role.

## Fix
- Added `payroll_drafts` and `organization_invites` Drizzle tables (`0003_open_tarantula.sql`) storing validated items, source, lifecycle status, drafter, approver, rejection reason, quote snapshot, audit summary, funding total, content hash and approved content hash, scoped by organization.
- Added server-side session role resolution (`finance_admin`, `mpc_approver`, `compliance_auditor`, plus the legacy dual-role demo user) and role guards on payee mutations, draft create/edit/submit/approve/reject/lock and legacy lock paths. Auditors are read-only. The demo user still holds both roles for existing flows but can never approve its own draft.
- Enforced self-approval rejection, required rejection reasons, post-approval edit invalidation, and lock-time re-verification of the approved content hash before delegating to the existing escrow/Fystack lock service.
- Added the `/dashboard/approvals` queue showing totals, currencies, FX quote age, solvency result and anomaly counts; maker draft save/submit controls on `/employer` and Invoice Studio draft creation; settings member role assignment and email invites; one-click maker/checker/auditor demo sign-ins on `/login`.
- Recorded every draft state transition, role change and invitation in the Compliance Audit Log.

## Evidence
- `e2e/api/drafts.spec.ts`: 3 tests pass covering member invites/role changes/demo sign-ins; full maker→checker→reject→resubmit→approve→edit-invalidation→lock lifecycle, self-approval block, auditor read-only, cross-org isolation and audit events; dual-role demo self-approval rejection.
- `e2e/browser/approvals.spec.ts`: 1 test passes covering maker draft/submit from payees, auditor read-only queue, checker approval and escrow lock.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/e2e exec playwright test api/drafts.spec.ts browser/approvals.spec.ts --trace=off
```

## Residual Risks
- Invitations for emails without an existing account are stored as pending invites; automatic acceptance on future registration is deferred.
- Legacy unauthenticated `/api/batches/lock` remains available for the existing single-user demo and tests; signed sessions always enforce the approver role.
