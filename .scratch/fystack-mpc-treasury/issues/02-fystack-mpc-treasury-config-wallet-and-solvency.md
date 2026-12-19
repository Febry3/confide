# 02: Fystack MPC Treasury Config, Wallet Status & Live Solvency Reserve Check

**What to build:** Deliver the complete vertical slice for employer MPC treasury custody visibility and reserve gating. Add a Zod-validated `[fystack]` configuration section strictly enforcing Sandbox / Stellar Testnet mode, implement a swappable `FystackTreasuryAdapter` (`stub` for deterministic E2E testing and `live` via `@fystack/sdk` in `Environment.Sandbox` for Stellar Testnet XLM and USDC), expose backend API endpoints to inspect or provision the company's Stellar MPC treasury wallet, and upgrade the Employer Dashboard's Solvency / Reserve Check step to display the MPC wallet's Stellar address, XLM balance, USDC balance, and USDC trustline readiness while blocking escrow lock whenever treasury USDC balance is insufficient or the trustline is inactive.

**Blocked by:** `01: Clean Up Unused Gaian Dependency & Fix Live Soroban Claim Signing`

**Status:** ready-for-agent

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/fystack-mpc-treasury/fixes/02-fystack-mpc-treasury-config-wallet-and-solvency.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [ ] Configuration supports a `[fystack]` section (with `process.env` overrides and placeholders in the committed example `.ini` template) validated by Zod, strictly enforcing `environment = "sandbox"` and rejecting any production environment or production host at runtime.
- [ ] Public configuration API surfaces only non-sensitive Fystack status fields (such as adapter mode and configured status) and never leaks `apiKey` or `apiSecret` to the browser.
- [ ] A port-based `FystackTreasuryAdapter` supports both deterministic `stub` mode (persisted in local store with exact integer Stroops balances) and `live` Sandbox mode using `@fystack/sdk` (`Environment.Sandbox`) for Stellar Testnet XLM/USDC wallet creation, address lookup, trustline status, and balance retrieval.
- [ ] Backend API endpoints allow reading the employer's Fystack MPC Treasury status, provisioning an MPC wallet when none exists, and refreshing balances, with all inputs and outputs validated via Zod and exact integer Stroops accounting.
- [ ] The Solvency / Reserve Check verifies both `sum(Payout Leaves) === fundingTotal` and `mpcUsdcBalance >= fundingTotal` (plus active USDC trustline), returning structured error details with exact shortfall Stroops when treasury reserves are insufficient.
- [ ] The Employer Dashboard displays a Fystack MPC Treasury panel showing Stellar Testnet `G...` address, XLM gas balance, USDC balance, USDC trustline badge, a balance refresh action, and clear blocking feedback if reserves are insufficient.
- [ ] Verified through Playwright API and browser E2E tests (covering treasury status/provisioning, healthy solvency pass, insufficient-balance and inactive-trustline blocking, and strict Sandbox-only config guard) with clean typechecking and build.
