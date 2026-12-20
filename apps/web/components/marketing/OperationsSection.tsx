import { Bell, CalendarDays, Check, LineChart, Receipt, ShieldCheck, Users } from "lucide-react";
import { DoodleDottedArc, DoodleSparkle, DoodleSquiggle } from "./Doodles";

const approvalSteps = [
  { label: "Draft", detail: "Upload a roster or schedule a run" },
  { label: "Submitted", detail: "Maker sends the batch for review" },
  { label: "Approved", detail: "Checker signs off on the totals" },
  { label: "Locked", detail: "Escrow funded and root committed" },
] as const;

const capabilities = [
  {
    title: "Payee Directory",
    line: "Reusable org roster with KYC flags, currencies and CSV import.",
    Icon: Users,
    tone: "bg-ds-blue-soft text-ds-blue",
  },
  {
    title: "Maker/Checker Approvals",
    line: "Self-approval blocked. Edits reset approval. Checker locks escrow.",
    Icon: ShieldCheck,
    tone: "bg-ds-teal-soft text-ds-teal-ink",
  },
  {
    title: "Recurring Drafts",
    line: "Weekly, biweekly or monthly runs reuse the same audit checks.",
    Icon: CalendarDays,
    tone: "bg-ds-violet-soft text-ds-violet",
  },
  {
    title: "Reminders & My Payouts",
    line: "Claim reminders with caps, plus local-only payout history.",
    Icon: Bell,
    tone: "bg-ds-blue-soft text-ds-blue",
  },
  {
    title: "Analytics & Exports",
    line: "Exact stroops spend, claim rates and print-ready reports.",
    Icon: LineChart,
    tone: "bg-ds-teal-soft text-ds-teal-ink",
  },
  {
    title: "PPh 21 & Refunds",
    line: "Optional off-chain tax estimates and escrow refunds for expired batches.",
    Icon: Receipt,
    tone: "bg-ds-violet-soft text-ds-violet",
  },
] as const;

export default function OperationsSection() {
  return (
    <section
      aria-labelledby="payroll-ops-heading"
      className="relative overflow-hidden border-t border-ds-line bg-white"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
        <DoodleSquiggle className="absolute left-[8%] top-[92px] hidden w-20 text-[#B9CDF3] lg:block" />
        <DoodleSparkle className="absolute right-[9%] top-[108px] hidden w-6 text-[#92D2E0] lg:block" />
        <DoodleDottedArc className="absolute bottom-[12%] right-[4%] hidden w-24 text-[#C9BFF0] xl:block" />
        <DoodleSparkle className="absolute left-[5%] bottom-[18%] hidden w-5 text-[#EFCF9A] xl:block" />
      </div>

      <div className="relative mx-auto max-w-[1320px] px-6 py-20 sm:px-10 lg:py-28 xl:px-14">
        <div className="mx-auto max-w-[640px] text-center">
          <p className="m-0 text-[12px] font-semibold tracking-[0.01em] text-ds-blue">
            Payroll operations
          </p>
          <h2
            id="payroll-ops-heading"
            className="m-0 mt-3 text-balance text-[clamp(30px,3.8vw,48px)] font-[600] leading-[1.04] tracking-[-0.045em] text-ds-ink"
          >
            From one-off batch to a payroll system.
          </h2>
          <p className="m-0 mt-4 text-[15.5px] leading-[1.6] text-ds-muted">
            Payees, approvals, schedules, reminders and reports on top of the same private ZK pipeline.
          </p>
        </div>

        <div className="mx-auto mt-12 max-w-[1100px] overflow-hidden rounded-[24px] border border-ds-line bg-white shadow-ds-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ds-line bg-ds-surface-soft px-5 py-3.5">
            <span className="text-[12.5px] font-medium text-ds-ink">
              Approval flow · human checker required
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-ds-teal-soft px-2.5 py-1 text-[11px] font-medium text-ds-teal-ink">
              <CalendarDays size={12} aria-hidden="true" />
              Weekly schedule · Friday 09:00
            </span>
          </div>

          <div className="grid gap-px bg-ds-line sm:grid-cols-2 lg:grid-cols-4">
            {approvalSteps.map((step, index) => (
              <div key={step.label} className="bg-white p-4 sm:p-5">
                <div className="flex items-center gap-2 text-[11px] font-semibold tabular-nums text-ds-faint">
                  <span>0{index + 1}</span>
                  <span className="h-px flex-1 bg-ds-line" aria-hidden="true" />
                  {index === approvalSteps.length - 1 ? (
                    <Check size={13} className="text-ds-green" aria-hidden="true" />
                  ) : null}
                </div>
                <p className="m-0 mt-3 text-[14px] font-[600] tracking-[-0.02em] text-ds-ink">
                  {step.label}
                </p>
                <p className="m-0 mt-1 text-[12px] leading-[1.5] text-ds-muted">{step.detail}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ds-line px-5 py-3 text-[11.5px] text-ds-muted">
            <span>Self-approval is blocked and edits invalidate the approval hash.</span>
            <span className="font-medium text-ds-ink">Only an MPC Approver can lock escrow</span>
          </div>
        </div>

        <div className="mx-auto mt-12 grid max-w-[1100px] gap-x-10 gap-y-8 border-t border-ds-line pt-10 sm:grid-cols-2 lg:grid-cols-3">
          {capabilities.map((item) => (
            <div key={item.title} className="flex items-start gap-3.5">
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${item.tone}`}
                aria-hidden="true"
              >
                <item.Icon size={16} />
              </span>
              <div>
                <h3 className="m-0 text-[15px] font-[600] tracking-[-0.02em] text-ds-ink">
                  {item.title}
                </h3>
                <p className="m-0 mt-1 text-[13px] leading-[1.55] text-ds-muted">{item.line}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
