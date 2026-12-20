"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import {
  CalendarClock,
  Clock,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Users,
} from "@/components/design-system/icon-compat";
import { Modal } from "@/components/design-system/modal";
import {
  PayrollScheduleSchema,
  ScheduleRunResultResponseSchema,
} from "@/lib/schedules/schema";
import type { PayrollSchedule } from "@/lib/schedules/schema";
import { PayeeSchema } from "@/lib/payees/schema";
import type { Payee } from "@/lib/payees/schema";
import { formatTimestamp, formatUsdcHeadline } from "@/lib/design-system/format";
import { toast } from "@/components/design-system/sonner";
import { ui } from "@/lib/ds-ui";
import {
  PageSkeleton,
  PanelRowsSkeleton,
  StatsCardsSkeleton,
} from "@/components/design-system/page-skeletons";

function extractError(payload: unknown, fallback: string): string {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof payload.error === "object" &&
    payload.error !== null &&
    "message" in payload.error &&
    typeof payload.error.message === "string"
  ) {
    return payload.error.message;
  }
  return fallback;
}

const CADENCE_LABELS: Record<PayrollSchedule["cadence"], string> = {
  weekly: "Weekly",
  biweekly: "Biweekly",
  monthly: "Monthly",
};

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function SchedulesManager() {
  const [schedules, setSchedules] = useState<PayrollSchedule[]>([]);
  const [payees, setPayees] = useState<Payee[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [cadence, setCadence] = useState<PayrollSchedule["cadence"]>("monthly");
  const [anchorDay, setAnchorDay] = useState("25");
  const [timeZone, setTimeZone] = useState("Asia/Jakarta");
  const [selectedAmounts, setSelectedAmounts] = useState<Record<string, string>>({});
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const [scheduleResponse, payeeResponse] = await Promise.all([
        fetch("/api/schedules"),
        fetch("/api/payees?active=true"),
      ]);
      const payload: unknown = await scheduleResponse.json();
      if (!scheduleResponse.ok) {
        toast.error(extractError(payload, `Schedule list failed with HTTP ${scheduleResponse.status}`));
        return;
      }
      const parsedSchedules = PayrollScheduleSchema.array().safeParse(
        (payload as { schedules?: unknown }).schedules,
      );
      if (!parsedSchedules.success) {
        toast.error("Schedule list failed schema validation");
        return;
      }
      setSchedules(parsedSchedules.data);
      if (payeeResponse.ok) {
        const payeePayload: unknown = await payeeResponse.json();
        const parsedPayees = PayeeSchema.array().safeParse(
          (payeePayload as { payees?: unknown }).payees,
        );
        if (parsedPayees.success) setPayees(parsedPayees.data);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error loading schedules");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const handler = () => {
      setLoading(true);
      void load();
    };
    window.addEventListener("confide:org-switch", handler);
    return () => window.removeEventListener("confide:org-switch", handler);
  }, [load]);

  function togglePayee(payee: Payee, checked: boolean) {
    setSelectedAmounts((current) => {
      const next = { ...current };
      if (checked) next[payee.id] = payee.defaultGrossAmount;
      else delete next[payee.id];
      return next;
    });
  }

  const isWeekly = cadence !== "monthly";

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("create");
    try {
      const payeesPayload = Object.entries(selectedAmounts).map(([payeeId, amount]) => ({
        payeeId,
        amount,
      }));
      if (payeesPayload.length === 0) {
        toast.error("Select at least one payee for this schedule");
        return;
      }
      const response = await fetch("/api/schedules", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          cadence,
          anchorDay: Number(anchorDay),
          timeZone: timeZone.trim() || "UTC",
          payees: payeesPayload,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        toast.error(extractError(payload, `Schedule creation failed with HTTP ${response.status}`));
        return;
      }
      const parsed = PayrollScheduleSchema.safeParse(payload);
      if (!parsed.success) {
        toast.error("Schedule response failed schema validation");
        return;
      }
      toast.success(`Created schedule "${parsed.data.name}" · next run ${formatTimestamp(parsed.data.nextRunAt)}`);
      setName("");
      setSelectedAmounts({});
      setCreateModalOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error creating schedule");
    } finally {
      setBusy(null);
    }
  }

  async function handleStatus(schedule: PayrollSchedule, status: "active" | "paused") {
    setBusy(`${schedule.id}:status`);
    try {
      const response = await fetch(`/api/schedules/${encodeURIComponent(schedule.id)}/status`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        toast.error(extractError(payload, `Status update failed with HTTP ${response.status}`));
        return;
      }
      toast.success(`${status === "paused" ? "Paused" : "Resumed"} schedule "${schedule.name}"`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error updating schedule status");
    } finally {
      setBusy(null);
    }
  }

  async function handleDelete(schedule: PayrollSchedule) {
    setBusy(`${schedule.id}:delete`);
    try {
      const response = await fetch(`/api/schedules/${encodeURIComponent(schedule.id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const payload: unknown = await response.json();
        toast.error(extractError(payload, `Delete failed with HTTP ${response.status}`));
        return;
      }
      toast.success(`Deleted schedule "${schedule.name}"`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error deleting schedule");
    } finally {
      setBusy(null);
    }
  }

  async function handleRun(schedule: PayrollSchedule, action: "run-now" | "simulate") {
    setBusy(`${schedule.id}:${action}`);
    try {
      const response = await fetch(`/api/schedules/${encodeURIComponent(schedule.id)}/run`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        toast.error(extractError(payload, `Schedule run failed with HTTP ${response.status}`));
        return;
      }
      const parsed = ScheduleRunResultResponseSchema.safeParse(payload);
      if (!parsed.success) {
        toast.error("Schedule run response failed schema validation");
        return;
      }
      if (parsed.data.run.status === "succeeded") {
        toast.success(
          `${action === "simulate" ? "Simulated next period" : "Ran schedule"} "${schedule.name}" → draft ${parsed.data.run.draftId} submitted for approval`,
        );
      } else {
        toast.error(
          `Schedule "${schedule.name}" failed: ${parsed.data.run.failureReason ?? "unknown reason"}`,
        );
      }
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error running schedule");
    } finally {
      setBusy(null);
    }
  }

  const activeSchedules = schedules.filter((schedule) => schedule.status === "active");
  const pausedSchedules = schedules.length - activeSchedules.length;
  const payeesEnrolled = schedules.reduce((total, schedule) => total + schedule.payees.length, 0);
  const nextRunAt = activeSchedules
    .map((schedule) => schedule.nextRunAt)
    .filter((value): value is string => Boolean(value))
    .sort()[0];
  const recordedRuns = schedules.filter((schedule) => schedule.lastRun).length;
  const successfulRuns = schedules.filter((schedule) => schedule.lastRun?.status === "succeeded").length;
  const activeRatio = schedules.length > 0 ? Math.round((activeSchedules.length / schedules.length) * 100) : 0;

  if (loading) {
    return (
      <PageSkeleton label="Loading recurring payroll schedules">
        <StatsCardsSkeleton />
        <PanelRowsSkeleton rows={3} className="mt-4" />
      </PageSkeleton>
    );
  }

  return (
    <main
      data-ready="true"
      className="mx-auto max-w-[1320px] px-4 pb-16 pt-7 sm:px-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 text-[10.5px] text-ds-blue">
            Recurring Payroll Schedules · Weekly / Biweekly / Monthly
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[560] leading-[1.02] tracking-[-0.05em]">
            Recurring Payroll
          </h1>
          <p className="m-0 max-w-[720px] text-[13.5px] text-ds-muted">
            A due schedule generates a Payroll Draft through the same audit, policy cap, KYC gate and
            Reflector FX pricing, submits it for approval and notifies approvers. Schedules never
            approve, lock or call Fystack transfer paths.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={ui.chipAccent}>Human approval required</span>
          <button
            type="button"
            className={ui.btnAccent}
            onClick={() => {
              setCreateModalOpen(true);
            }}
          >
            <Plus size={14} /> New schedule
          </button>
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Recurring payroll statistics">
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ds-muted">Active schedules</span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-green-soft text-ds-green">
              <CalendarClock size={16} />
            </span>
          </div>
          <div className="mt-3 text-[28px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">{activeSchedules.length}</div>
          <div className="mt-1.5 text-[11.5px] text-ds-faint">
            {schedules.length} total · {pausedSchedules} paused
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ds-surface-muted">
            <div className="h-full rounded-full bg-ds-green" style={{ width: `${activeRatio}%` }} />
          </div>
        </div>
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ds-muted">Payees enrolled</span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-blue-soft text-ds-blue">
              <Users size={16} />
            </span>
          </div>
          <div className="mt-3 text-[28px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">{payeesEnrolled}</div>
          <div className="mt-1.5 text-[11.5px] text-ds-faint">Across all recurring schedules</div>
          <div className="mt-3 text-[11.5px] text-ds-muted">
            {payees.length} active payees available
          </div>
        </div>
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ds-muted">Next scheduled run</span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-violet-soft text-ds-violet">
              <Clock size={16} />
            </span>
          </div>
          <div className="mt-3 text-[18px] font-[560] leading-tight tracking-[-0.03em] tabular-nums text-ds-ink">
            {nextRunAt ? formatTimestamp(nextRunAt) : "Not scheduled"}
          </div>
          <div className="mt-1.5 text-[11.5px] text-ds-faint">Drafts wait for checker approval</div>
        </div>
        <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ds-muted">Successful runs</span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-ds-teal-soft text-ds-teal-ink">
              <RefreshCw size={16} />
            </span>
          </div>
          <div className="mt-3 text-[28px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">{successfulRuns}</div>
          <div className="mt-1.5 text-[11.5px] text-ds-faint">
            of {recordedRuns} recorded run{recordedRuns === 1 ? "" : "s"}
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ds-surface-muted">
            <div
              className="h-full rounded-full bg-ds-teal"
              style={{ width: `${recordedRuns > 0 ? Math.round((successfulRuns / recordedRuns) * 100) : 0}%` }}
            />
          </div>
        </div>
      </section>

      <section className={`${ui.card} mt-4`} aria-labelledby="schedules-list-heading">
        <div className={ui.sectionHead}>
          <div className={ui.sectionHeadLeft}>
            <span className={ui.stepIndex}>≡</span>
            <div>
              <h2 id="schedules-list-heading" className={ui.stepTitle}>
                Schedules, Next Run &amp; Last Result
              </h2>
              <p className={ui.stepDesc}>
                Trigger endpoint is protected by the configured scheduler secret; Run now and Simulate
                next period create a draft immediately for demos.
              </p>
            </div>
          </div>
          <button type="button" className={ui.btnSecondary} onClick={() => void load()}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
        {!loading && schedules.length === 0 ? (
          <p className="m-0 rounded-[12px] border border-dashed border-ds-line-strong/80 p-5 text-center text-[12.5px] text-ds-muted">
            No recurring payroll schedules yet. Create one above.
          </p>
        ) : null}
        <div className="grid gap-3">
          {schedules.map((schedule) => (
            <article
              key={schedule.id}
              data-testid={`schedule-card-${schedule.name}`}
              className="rounded-[12px] border border-ds-line bg-ds-surface-soft p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="m-0 text-[15px] font-semibold tracking-[-0.02em]">{schedule.name}</h3>
                    <span className={schedule.status === "active" ? ui.badgeOk : ui.badgeWarn}>
                      {schedule.status}
                    </span>
                    <span className={ui.chip}>{CADENCE_LABELS[schedule.cadence]}</span>
                    <span className={ui.chip}>{schedule.timeZone}</span>
                  </div>
                  <div className="mt-1 text-[10.5px] text-ds-faint">
                    anchor {schedule.anchorDay} · {schedule.payees.length} payee(s) · next run{" "}
                    {formatTimestamp(schedule.nextRunAt)}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    className={ui.btnSmallSecondary}
                    disabled={busy !== null}
                    onClick={() => void handleRun(schedule, "run-now")}
                    data-testid={`run-now-${schedule.id}`}
                  >
                    <Play size={12} /> Run now
                  </button>
                  <button
                    type="button"
                    className={ui.btnSmallSecondary}
                    disabled={busy !== null}
                    onClick={() => void handleRun(schedule, "simulate")}
                    data-testid={`simulate-${schedule.id}`}
                  >
                    <CalendarClock size={12} /> Simulate next period
                  </button>
                  <button
                    type="button"
                    className={ui.btnSmallSecondary}
                    disabled={busy !== null}
                    onClick={() =>
                      void handleStatus(schedule, schedule.status === "active" ? "paused" : "active")
                    }
                  >
                    {schedule.status === "active" ? (
                      <>
                        <Pause size={12} /> Pause
                      </>
                    ) : (
                      <>
                        <Play size={12} /> Resume
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    className={ui.btnDanger}
                    disabled={busy !== null}
                    onClick={() => void handleDelete(schedule)}
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </div>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {schedule.payees.map((entry) => (
                  <div
                    key={`${schedule.id}-${entry.payeeId}`}
                    className="rounded-[8px] border border-ds-line bg-ds-surface-soft px-2.5 py-2 text-[10.5px] text-ds-muted"
                  >
                    {entry.payeeId} · {entry.amount}
                  </div>
                ))}
              </div>
              <div className="mt-3 rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2 text-[11.5px]">
                {schedule.lastRun ? (
                  <>
                    <span
                      className={
                        schedule.lastRun.status === "succeeded" ? "text-ds-green" : "text-ds-red"
                      }
                    >
                      Last run {schedule.lastRun.status}
                    </span>{" "}
                    · {formatTimestamp(schedule.lastRun.createdAt)} · trigger{" "}
                    <span className="">{schedule.lastRun.trigger}</span>
                    {schedule.lastRun.draftId ? (
                      <>
                        {" "}
                        · draft{" "}
                        <Link
                          href="/dashboard/approvals"
                          className={ui.explorerLink}
                        >
                          <span className="">{schedule.lastRun.draftId}</span>
                        </Link>
                      </>
                    ) : null}
                    {schedule.lastRun.totalUsdcStroops ? (
                      <> · {formatUsdcHeadline(schedule.lastRun.totalUsdcStroops)}</>
                    ) : null}
                    {schedule.lastRun.failureReason ? (
                      <div className="mt-1 text-ds-red">Reason: {schedule.lastRun.failureReason}</div>
                    ) : null}
                  </>
                ) : (
                  <span className="text-ds-faint">No runs recorded yet.</span>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <Modal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Create Payroll Schedule"
        description="Pick active payees and amounts. Anchor day is weekday 0 to 6 (Sunday to Saturday) for weekly or biweekly, and day-of-month 1 to 31 for monthly."
        size="lg"
        footer={
          <>
            <button type="button" className={ui.btnSecondary} onClick={() => setCreateModalOpen(false)} disabled={busy === "create"}>
              Cancel
            </button>
            <button
              type="submit"
              form="schedule-form"
              disabled={busy === "create"}
              className={ui.btnAccent}
              data-testid="create-schedule"
            >
              <Plus size={14} /> {busy === "create" ? "Creating schedule…" : "Create schedule"}
            </button>
          </>
        }
      >
        <form id="schedule-form" className="grid gap-4" onSubmit={(event) => void handleCreate(event)}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="grid gap-1 text-[11.5px] text-ds-muted">
              Schedule name
              <input
                required
                className={ui.input}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Monthly IDR payroll"
              />
            </label>
            <label className="grid gap-1 text-[11.5px] text-ds-muted">
              Cadence
              <select
                aria-label="Schedule cadence"
                className={ui.input}
                value={cadence}
                onChange={(event) => {
                  const next = event.target.value as PayrollSchedule["cadence"];
                  setCadence(next);
                  setAnchorDay(next === "monthly" ? "25" : "1");
                }}
              >
                <option value="weekly">Weekly</option>
                <option value="biweekly">Biweekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </label>
            <label className="grid gap-1 text-[11.5px] text-ds-muted">
              {isWeekly ? "Anchor weekday (0 Sun to 6 Sat)" : "Anchor day of month (1 to 31)"}
              <input
                aria-label="Schedule anchor day"
                type="number"
                required
                min={isWeekly ? 0 : 1}
                max={isWeekly ? 6 : 31}
                className={ui.inputMono}
                value={anchorDay}
                onChange={(event) => setAnchorDay(event.target.value)}
              />
              {isWeekly ? (
                <span className="text-[10px] text-ds-faint">
                  {WEEKDAYS[Number(anchorDay)] ?? "Invalid weekday"}
                </span>
              ) : null}
            </label>
            <label className="grid gap-1 text-[11.5px] text-ds-muted">
              Time zone (IANA)
              <input
                required
                className={ui.inputMono}
                value={timeZone}
                onChange={(event) => setTimeZone(event.target.value)}
                placeholder="Asia/Jakarta"
              />
            </label>
          </div>
          <div>
            <div className="text-[9.5px] text-ds-faint">
              Payees &amp; per-run amounts
            </div>
            {payees.length === 0 ? (
              <p className="m-0 mt-2 text-[12px] text-ds-muted">
                No active payees yet.{" "}
                <Link href="/dashboard/payees" className="text-ds-blue hover:underline">
                  Add payees in the Payee Directory
                </Link>
                .
              </p>
            ) : (
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {payees.map((payee) => {
                  const selected = selectedAmounts[payee.id] !== undefined;
                  return (
                    <div
                      key={payee.id}
                      className="rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2"
                    >
                      <label className="flex items-center gap-2 text-[12px] text-ds-ink">
                        <input
                          type="checkbox"
                          aria-label={`Schedule payee ${payee.name}`}
                          checked={selected}
                          onChange={(event) => togglePayee(payee, event.target.checked)}
                        />
                        <span className="truncate">{payee.name}</span>
                        <span className="ml-auto text-[10px] text-ds-faint">
                          {payee.payoutCurrency}
                        </span>
                      </label>
                      {selected ? (
                        <label className="mt-2 grid gap-1 text-[10.5px] text-ds-muted">
                          Amount per run
                          <input
                            aria-label={`Schedule amount for ${payee.name}`}
                            className={ui.inputMono}
                            value={selectedAmounts[payee.id] ?? ""}
                            onChange={(event) =>
                              setSelectedAmounts((current) => ({
                                ...current,
                                [payee.id]: event.target.value,
                              }))
                            }
                          />
                        </label>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </form>
      </Modal>
    </main>
  );
}
