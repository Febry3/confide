# 08: Payroll Operations Integration, Demo Script & Full Verification

**What to build:** Tie the new capabilities into the demo narrative and verify everything together: update the Guided Demo Checklist, landing page copy, README and demo script for the new flow (payees → recurring draft → maker/checker approval → lock → reminders → analytics), and run the complete verification sweep.

**Blocked by:** `01`, `02`, `03`, `04`, `05`, `06`, `07` (if `07` is blocked on a human Testnet redeploy, run this ticket against the stub behavior and record it)

**Status:** done

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/payroll-operations/fixes/08-integration-demo-script-and-verification.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [x] The dashboard's Guided Demo Checklist and the README demo script include the payee, recurring-draft, approval, reminder and analytics steps.
- [x] A single end-to-end Playwright journey covers: add payees → create a schedule → "Simulate next period" → checker approves → lock → dispatch claim emails → claim as a contractor → reminder and analytics reflect the result → report export.
- [x] Role boundaries are re-verified across every new route, including the auditor's read-only access and cross-organization isolation.
- [x] The README documents the new configuration keys (scheduler secret, reminder defaults, tax estimator flag) and the scheduler wiring options.
- [x] `pnpm --filter @payroll/web typecheck`, `pnpm --filter @payroll/web build`, the contract tests and the entire Playwright API and browser suites pass with zero regressions.
