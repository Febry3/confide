# 02: Maker/Checker Approval Workflow & Role Enforcement

**What to build:** Introduce the Payroll Draft lifecycle (`draft` → `submitted` → `approved` / `rejected` → `locked`) and enforce roles server-side: Finance Admin (maker) drafts and submits, MPC Approver (checker) approves or rejects, Compliance Auditor is read-only. The drafter cannot approve their own draft and only an approver can lock an approved draft. Add an approval queue, member role management and demo sign-ins for each role, while keeping the existing single-user demo flow working.

**Blocked by:** None (can start immediately)

**Status:** done

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/payroll-operations/fixes/02-maker-checker-approval-workflow.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [x] A Payroll Draft table (Drizzle migration) stores items, source, status, drafter, approver, rejection reason and an approval content hash, scoped by organization.
- [x] Every mutating draft, approval and lock route derives the actor and role from the signed session and rejects unauthorized roles with a structured 403; auditors can read but never mutate.
- [x] Approving a draft fails when the approver is the drafter; rejection requires a reason.
- [x] Locking requires an approved draft, an approver role, and a content hash identical to the approved hash; editing an approved draft invalidates the approval.
- [x] Approval queue page shows totals, currencies, FX quote age, solvency result and anomaly counts per submitted draft.
- [x] Settings allow admins to change member roles and invite a member by email; changes are audit-logged.
- [x] Demo organizations include maker, checker and auditor users with one-click demo sign-ins on the login page; the original single-user demo sign-in still holds both roles so existing flows and E2E specs pass unchanged.
- [x] Every state transition is recorded in the Compliance Audit Log with actor and timestamp.
- [x] Playwright API and browser tests cover each role's allowed and forbidden actions, the self-approval block, post-approval edit invalidation and the full maker→checker→lock journey; typecheck and the existing suite stay green.
