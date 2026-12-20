# 06: Indonesian PPh 21 Withholding Estimator

**What to build:** An optional per-organization estimator that converts gross to net per payee using each payee's tax profile, shows the estimated PPh 21 and the net amount that becomes the Payout Leaf, and tracks the withheld total as an off-chain liability for the run. The feature is off by default, clearly labelled as an estimate, and does not file or remit anything.

**Blocked by:** `01: Payee Directory`

**Status:** done

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/payroll-operations/fixes/06-pph21-withholding-estimator.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [x] A pure, unit-tested calculation module (behind a narrow interface) implements the Indonesian monthly effective-rate (TER) method for employees and the relevant freelancer rules; the implementing agent verifies the current rates and rules against official Indonesian tax authority sources and cites them in the module documentation.
- [x] Organization setting enables the estimator; payee tax profile (resident status, marital/dependents status, NPWP present, employee or freelancer) drives the category.
- [x] Draft review shows gross, estimated PPh 21 and net per payee; the net amount (exact integer arithmetic after FX) becomes the Payout Leaf, and totals still satisfy the 100% solvency invariant.
- [x] The run shows total withheld as an off-chain liability and includes it in exports; no tax amount is sent on-chain or to Fystack.
- [x] Every surface labels the figures as an estimate with the calculation basis; the feature is invisible when disabled.
- [x] Playwright API tests assert known gross→net examples for each category and the disabled-by-default behavior; a browser test covers enabling, reviewing and locking a run; typecheck and the existing suite stay green.
