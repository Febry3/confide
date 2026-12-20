"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import {
  CalendarClock,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import {
  PayrollScheduleSchema,
  ScheduleRunResultResponseSchema,
} from "@/lib/schedules/schema";
import type { PayrollSchedule } from "@/lib/schedules/schema";
import { PayeeSchema } from "@/lib/payees/schema";
import type { Payee } from "@/lib/payees/schema";
import { formatTimestamp, formatUsdcHeadline } from "@/lib/design-system/format";
import { ui } from "@/lib/ui";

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
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [cadence, setCadence] = useState<PayrollSchedule["cadence"]>("monthly");
  const [anchorDay, setAnchorDay] = useState("25");
  const [timeZone, setTimeZone] = useState("Asia/Jakarta");
  const [selectedAmounts, setSelectedAmounts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const [scheduleResponse, payeeResponse] = await Promise.all([
        fetch("/api/schedules"),
        fetch("/api/payees?active=true"),
      ]);
      const payload: unknown = await scheduleResponse.json();
      if (!scheduleResponse.ok) {
        setError(extractError(payload, `Schedule list failed with HTTP ${scheduleResponse.status}`));
        return;
      }
      const parsedSchedules = PayrollScheduleSchema.array().safeParse(
        (payload as { schedules?: unknown }).schedules,
      );
      if (!parsedSchedules.success) {
        setError("Schedule list failed schema validation");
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
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading schedules");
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
    setError(null);
    setFeedback(null);
    try {
      const payeesPayload = Object.entries(selectedAmounts).map(([payeeId, amount]) => ({
        payeeId,
        amount,
      }));
      if (payeesPayload.length === 0) {
        setError("Select at least one payee for this schedule");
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
        setError(extractError(payload, `Schedule creation failed with HTTP ${response.status}`));
        return;
      }
      const parsed = PayrollScheduleSchema.safeParse(payload);
      if (!parsed.success) {
        setError("Schedule response failed schema validation");
        return;
      }
      setFeedback(`Created schedule "${parsed.data.name}" · next run ${formatTimestamp(parsed.data.nextRunAt)}`);
      setName("");
      setSelectedAmounts({});
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error creating schedule");
    } finally {
      setBusy(null);
    }
  }

  async function handleStatus(schedule: PayrollSchedule, status: "active" | "paused") {
    setBusy(`${schedule.id}:status`);
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch(`/api/schedules/${encodeURIComponent(schedule.id)}/status`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(extractError(payload, `Status update failed with HTTP ${response.status}`));
        return;
      }
      setFeedback(`${status === "paused" ? "Paused" : "Resumed"} schedule "${schedule.name}"`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error updating schedule status");
    } finally {
      setBusy(null);
    }
  }

  async function handleDelete(schedule: PayrollSchedule) {
    setBusy(`${schedule.id}:delete`);
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch(`/api/schedules/${encodeURIComponent(schedule.id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const payload: unknown = await response.json();
        setError(extractError(payload, `Delete failed with HTTP ${response.status}`));
        return;
      }
      setFeedback(`Deleted schedule "${schedule.name}"`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error deleting schedule");
    } finally {
      setBusy(null);
    }
  }

  async function handleRun(schedule: PayrollSchedule, action: "run-now" | "simulate") {
    setBusy(`${schedule.id}:${action}`);
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch(`/api/schedules/${encodeURIComponent(schedule.id)}/run`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(extractError(payload, `Schedule run failed with HTTP ${response.status}`));
        return;
      }
      const parsed = ScheduleRunResultResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setError("Schedule run response failed schema validation");
        return;
      }
      setFeedback(
        parsed.data.run.status === "succeeded"
          ? `${action === "simulate" ? "Simulated next period" : "Ran schedule"} "${schedule.name}" → draft ${parsed.data.run.draftId} submitted for approval`
          : `Schedule "${schedule.name}" failed: ${parsed.data.run.failureReason ?? "unknown reason"}`,
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error running schedule");
    } finally {
      setBusy(null);
    }
  }

  return (
    <main
      data-ready={!loading ? "true" : "false"}
      className="mx-auto max-w-[1320px] px-4 pb-16 pt-7 sm:px-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 font-mono text-[10.5px] uppercase tracking-[0.12em] text-acid">
            Recurring Payroll Schedules · Weekly / Biweekly / Monthly
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[620] leading-[1.02] tracking-[-0.05em]">
            Recurring Payroll
          </h1>
          <p className="m-0 max-w-[720px] text-[13.5px] text-muted">
            A due schedule generates a Payroll Draft through the same audit, policy cap, KYC gate and
            Reflector FX pricing, submits it for approval and notifies approvers. Schedules never
            approve, lock or call Fystack transfer paths.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className={ui.chip}>{schedules.length} schedule(s)</span>
          <span className={ui.chipAccent}>Human approval required</span>
        </div>
      </div>

      {error ? (
        <p role="alert" className={`${ui.alertBase} ${ui.alertError} mb-4 mt-0`}>
          {error}
        </p>
      ) : null}
      {feedback ? (
        <p role="status" className={`${ui.alertBase} ${ui.alertSuccess} mb-4 mt-0`}>
          {feedback}
        </p>
      ) : null}

      <section className={ui.card} aria-labelledby="create-schedule-heading">
        <div className={ui.sectionHead}>
          <div className={ui.sectionHeadLeft}>
            <span className={ui.stepIndex}>
              <CalendarClock size={14} />
            </span>
            <div>
              <h2 id="create-schedule-heading" className={ui.stepTitle}>
                Create Payroll Schedule
              </h2>
              <p className={ui.stepDesc}>
                Pick active payees and amounts. Anchor day is weekday 0–6 Sunday–Saturday for weekly /
                biweekly, or day-of-month 1–31 for monthly.
              </p>
            </div>
          </div>
        </div>
        <form className="grid gap-3" onSubmit={(event) => void handleCreate(event)}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="grid gap-1 text-[11.5px] text-muted">
              Schedule name
              <input
                required
                className={ui.input}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Monthly IDR payroll"
              />
            </label>
            <label className="grid gap-1 text-[11.5px] text-muted">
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
            <label className="grid gap-1 text-[11.5px] text-muted">
              {isWeekly ? "Anchor weekday (0 Sun – 6 Sat)" : "Anchor day of month (1–31)"}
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
                <span className="text-[10px] text-dim">
                  {WEEKDAYS[Number(anchorDay)] ?? "Invalid weekday"}
                </span>
              ) : null}
            </label>
            <label className="grid gap-1 text-[11.5px] text-muted">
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
            <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">
              Payees &amp; per-run amounts
            </div>
            {payees.length === 0 ? (
              <p className="m-0 mt-2 text-[12px] text-muted">
                No active payees yet.{" "}
                <Link href="/dashboard/payees" className="text-acid hover:underline">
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
                      className="rounded-[10px] border border-white/[0.08] bg-white/[0.02] px-3 py-2"
                    >
                      <label className="flex items-center gap-2 text-[12px] text-ink">
                        <input
                          type="checkbox"
                          aria-label={`Schedule payee ${payee.name}`}
                          checked={selected}
                          onChange={(event) => togglePayee(payee, event.target.checked)}
                        />
                        <span className="truncate">{payee.name}</span>
                        <span className="ml-auto font-mono text-[10px] text-dim">
                          {payee.payoutCurrency}
                        </span>
                      </label>
                      {selected ? (
                        <label className="mt-2 grid gap-1 text-[10.5px] text-muted">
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
          <div>
            <button
              type="submit"
              disabled={busy === "create"}
              className={ui.btnAccent}
              data-testid="create-schedule"
            >
              <Plus size={14} /> {busy === "create" ? "Creating schedule…" : "Create schedule"}
            </button>
          </div>
        </form>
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
        {loading ? <p className="text-[12.5px] text-muted">Loading schedules…</p> : null}
        {!loading && schedules.length === 0 ? (
          <p className="m-0 rounded-[12px] border border-dashed border-white/15 p-5 text-center text-[12.5px] text-muted">
            No recurring payroll schedules yet. Create one above.
          </p>
        ) : null}
        <div className="grid gap-3">
          {schedules.map((schedule) => (
            <article
              key={schedule.id}
              data-testid={`schedule-card-${schedule.name}`}
              className="rounded-[13px] border border-white/[0.08] bg-white/[0.02] p-4"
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
                  <div className="mt-1 font-mono text-[10.5px] text-dim">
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
                    className="rounded-[9px] border border-white/[0.06] bg-white/[0.015] px-2.5 py-2 font-mono text-[10.5px] text-muted"
                  >
                    {entry.payeeId} · {entry.amount}
                  </div>
                ))}
              </div>
              <div className="mt-3 rounded-[10px] border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-[11.5px]">
                {schedule.lastRun ? (
                  <>
                    <span
                      className={
                        schedule.lastRun.status === "succeeded" ? "text-emerald-200" : "text-red-200"
                      }
                    >
                      Last run {schedule.lastRun.status}
                    </span>{" "}
                    · {formatTimestamp(schedule.lastRun.createdAt)} · trigger{" "}
                    <span className="font-mono">{schedule.lastRun.trigger}</span>
                    {schedule.lastRun.draftId ? (
                      <>
                        {" "}
                        · draft{" "}
                        <Link
                          href="/dashboard/approvals"
                          className={ui.explorerLink}
                        >
                          <span className="font-mono">{schedule.lastRun.draftId}</span>
                        </Link>
                      </>
                    ) : null}
                    {schedule.lastRun.totalUsdcStroops ? (
                      <> · {formatUsdcHeadline(schedule.lastRun.totalUsdcStroops)}</>
                    ) : null}
                    {schedule.lastRun.failureReason ? (
                      <div className="mt-1 text-red-200">Reason: {schedule.lastRun.failureReason}</div>
                    ) : null}
                  </>
                ) : (
                  <span className="text-dim">No runs recorded yet.</span>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
