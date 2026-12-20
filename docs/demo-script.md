# Confide Payroll Operations — Demo Script

A two-to-five minute narrative covering the full payroll operations loop on **Stellar Testnet** and **Fystack Sandbox** (all adapters can run offline in deterministic `stub` mode).

## 0. Sign in with a role

1. Open `/login`.
2. Use **Demo Maker** (`demo.maker@confide.test`, Finance Admin), **Demo Checker** (`demo.checker@confide.test`, MPC Approver) or **Demo Auditor** (`demo.auditor@confide.test`, read-only).
3. The original **Enter Demo Workspace** button (`demo@confide.test`) remains as a dual-role single-user demo and still keeps existing `/employer` flows working; even that user cannot approve a draft they drafted themselves.

## 1. Configure payroll operations (optional)

- Open **Org & Compliance** (`/dashboard/settings`):
  - Review the three separation-of-duties roles, change a member role or invite a member by email.
  - Adjust **claim reminder delay** and **maximum reminders per claim**.
  - Optionally enable the **Indonesian PPh 21 withholding estimator** (off by default and invisible until enabled).
- All policy changes are written to the Compliance Audit Log.

## 2. Payee Directory

1. Open **Payee Directory** (`/dashboard/payees`).
2. Add an employee/contractor/vendor with name, unique email, tax ID, KYC status, payout currency, default gross amount and (when enabled) a PPh 21 tax profile.
3. Optionally paste/upload a roster CSV; a single invalid row rejects the whole import with row-level errors.
4. Select active payees and click **Start payroll run** — the existing `/employer` intake opens with audited rows, preserving the deterministic validator, policy cap and `MISSING_KYC` gate.

## 3. Recurring payroll schedule

1. Open **Recurring Payroll** (`/dashboard/schedules`).
2. Create a weekly, biweekly or monthly schedule over selected payees with per-run amounts, anchor day and IANA time zone.
3. Click **Simulate next period** (or **Run now**) to create a draft immediately without waiting for a calendar date.
4. Observe: a `submitted` Payroll Draft is generated through the same AI audit rules, policy cap, KYC gate, Reflector FX pricing and Fystack treasury coverage check. No schedule path approves, locks or calls a Fystack transfer.
5. Show a failure reason (inactive payee, missing KYC, insufficient treasury) via the schedule's last-run result if desired.
6. Show notifications: approver Sandbox/Resend email in **Email Inbox Preview** and a dashboard notice.

## 4. Maker/Checker approval & lock

1. Sign in as **Demo Checker** and open **Approval Queue** (`/dashboard/approvals`).
2. Review the submitted draft card: total USDC/stroops, currencies, FX quote age, solvency result (`100% balanced`) and audit anomaly counts.
3. Click **Approve draft**; then click **Lock Batch Escrow** on the approved draft. The lock re-prices through Reflector and verifies the approved content hash still matches.
4. Sign in as **Demo Auditor** to show read-only queue access: no approve/reject/lock buttons and server-side `403 ROLE_FORBIDDEN` on mutating routes.
5. Optional: edit an approved draft as maker to show approval invalidation; re-submit and re-approve to lock.

## 5. Batch detail, reminders & expiry/refund

1. Open the locked batch from **Batches & Escrows** (`/dashboard/batches`).
2. Enter recipient emails if needed and click **Dispatch Claim Emails** (records in Sandbox Inbox / Email Inbox Preview).
3. Click **Send Reminder** or **Remind All Unclaimed**; reminder count and last-reminded time update and are audit-logged. Automatic reminders via the secured trigger stop after a claim or at the cap.
4. Optional: set a batch **expiry** in the past to show `expired` status; as a checker click **Cancel Expired Batch & Refund Unclaimed Escrow** to call the cancellation-enabled ZK Payroll Verifier Contract (`CATQYMVPTDVYT6YRPTB543O52KQYWM2AV2DVO5ZTEMMHDL2HITE5VUG6`), then request the Trustless Work escrow refund for unclaimed leaves only.

## 6. Private contractor claim & My Payouts

1. Copy a **Private Claim Link** from Batch Detail and open it in an incognito window.
2. Click **Sign in with Passkey**, then **Generate ZK Proof & Claim**.
3. Observe the payout confirmation and explorer link. Claims on a cancelled batch show a clear cancelled message; replay protection still returns **Already claimed**.
4. Open **My Payouts** (`/my-payouts`): the payout is stored only on this device in browser `localStorage`, with **Export local history** (CSV) and **Clear local history**.

## 7. Analytics, exports & tax estimate

1. Open **Payroll Analytics** (`/dashboard/analytics`): spend by currency, month-over-month totals, batches/payees paid, claim rate, average time to claim, unclaimed amount and anomaly counts over time.
2. Download a **Batch CSV** or date-range CSV — exports are authenticated, organization-scoped and recorded as `REPORT_EXPORTED`, never written on-chain or sent to Fystack.
3. Open **Print-ready report** (`/dashboard/analytics/report`) and use **Print / Save as PDF**.
4. When the PPh 21 estimator is enabled, the Approval Queue shows gross / estimated PPh 21 / net per payee and total withheld as an off-chain tax liability only; net becomes the Payout Leaf and CSV exports include `tax_withheld_total`.

## 8. Programmatic triggers (optional)

```bash
curl -fsS -X POST http://localhost:3100/api/schedules/trigger \
  -H "X-Scheduler-Secret: $SCHEDULER_SECRET"
curl -fsS -X POST http://localhost:3100/api/reminders/trigger \
  -H "X-Scheduler-Secret: $SCHEDULER_SECRET"
```

See [`docs/scheduler-wiring.md`](scheduler-wiring.md) for Vercel Cron, Supabase Scheduled Functions / `pg_cron`, and generic cron examples.
