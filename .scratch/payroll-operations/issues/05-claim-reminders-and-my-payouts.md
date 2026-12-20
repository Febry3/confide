# 05: Claim Reminders & Private "My Payouts" History

**What to build:** Automatic and manual reminder emails for unclaimed Private Claim Links with a configurable delay and cap, and a contractor-side "My payouts" page whose history lives only in the contractor's own browser so it is never linked to the employer or wallet by the server. Also introduce the shared secured-trigger helper used by scheduled jobs if it does not already exist.

**Blocked by:** `03: Recurring Payroll Schedules`

**Status:** done

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/payroll-operations/fixes/05-claim-reminders-and-my-payouts.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [x] Reminder policy (delay in days, maximum reminders) is configurable per organization; reminder count and last-reminded time are stored per claim.
- [x] A secured trigger sends reminders for claims that are unclaimed past the delay, using the existing email adapter and Contractor Inbox Preview; reminders stop after a claim is made or the cap is reached.
- [x] Batch Detail shows each claim's status and lets a Finance Manager send a reminder to one or all unclaimed contractors; reminders are audit-logged.
- [x] A public "My payouts" page lists payouts claimed on this device (amount, date, batch reference, explorer link), populated by the claim portal on success, with local export and clear options.
- [x] No server endpoint stores or returns per-contractor history; the history contains no employer roster data beyond what the contractor's own claim already showed them.
- [x] Existing claim portal selectors and the replay protection behavior are unchanged.
- [x] Playwright API and browser tests cover reminder timing, caps, stopping after claim, the manual reminder action, local history population after a real claim and the absence of any server-side history; typecheck and the existing suite stay green.
