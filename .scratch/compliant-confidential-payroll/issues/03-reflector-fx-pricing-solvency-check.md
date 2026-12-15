# 03: Live Reflector Oracle FX Pricing & 100% Solvency Verification

**What to build:** Enable a Finance Manager to price an approved multi-currency payroll or vendor batch into exact USDC amounts using live Reflector Oracle price feeds on Stellar Testnet. The Employer Dashboard displays per-recipient conversion rates, exact USDC payouts denominated in integer `Stroops` (7 decimal places), the total batch USDC requirement, and the oracle price timestamp—showing clear warnings if any quote is unavailable or stale—and enforces a deterministic 100% Solvency / Reserve Check confirming that total batch funding equals the exact sum of every approved payout leaf before escrow locking can proceed.

**Blocked by:** `01: CSV Payroll Intake, AI Auditor & Deterministic Anomaly Review`

**Status:** ready-for-agent

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/compliant-confidential-payroll/fixes/03-reflector-fx-pricing-solvency-check.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [ ] The FX Pricing API module queries Reflector Oracle's Soroban price feed contract on Stellar Testnet behind a swappable oracle adapter interface, supporting local currencies including CLP, TRY, IDR, and USD against USDC.
- [ ] Each quote response includes the conversion rate, exact calculated USDC payout in both human-readable USDC and integer `Stroops`, and the on-chain oracle timestamp for freshness verification.
- [ ] If an oracle quote is unavailable or exceeds the configured staleness window, the API and Employer Dashboard surface a clear error/warning state and prevent locking funds at an invalid rate.
- [ ] A deterministic Solvency / Reserve Check asserts `totalBatchUsdcStroops === sum(approvedItem.amountUsdcStroops)` (100% reserve match with zero rounding drift) and blocks transition to escrow locking if the invariant fails.
- [ ] Verified through the Application Workflow Seam (HTTP API + browser tests with a stubbed Reflector Oracle adapter covering healthy quotes, stroops math, stale/missing quote blocking, and 100% solvency enforcement).
