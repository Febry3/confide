import type { ScheduleCadence } from "./schema";

const DAY_MS = 24 * 60 * 60 * 1000;
const SCHEDULE_HOUR = 9;
const EPOCH_SUNDAY_MS = Date.UTC(1970, 1 - 1, 4);

type LocalParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

function getLocalParts(date: Date, timeZone: string): LocalParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(date);
  const values: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal" && part.type !== "dayPeriod") {
      values[part.type] = Number(part.value);
    }
  }
  return {
    year: values.year ?? 1970,
    month: values.month ?? 1,
    day: values.day ?? 1,
    hour: values.hour ?? 0,
    minute: values.minute ?? 0,
    second: values.second ?? 0,
  };
}

function wallClockMs(parts: LocalParts): number {
  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
}

function localWallClockToUtc(parts: LocalParts, timeZone: string): Date {
  const targetWall = wallClockMs(parts);
  let candidate = targetWall;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const actualWall = wallClockMs(getLocalParts(new Date(candidate), timeZone));
    const difference = targetWall - actualWall;
    if (difference === 0) break;
    candidate += difference;
  }
  return new Date(candidate);
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function partsFromCalendarMs(calendarMs: number): LocalParts {
  const date = new Date(calendarMs);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: SCHEDULE_HOUR,
    minute: 0,
    second: 0,
  };
}

export function computeNextRunAt(input: {
  cadence: ScheduleCadence;
  anchorDay: number;
  timeZone: string;
  from: Date;
}): string {
  const { cadence, anchorDay, timeZone, from } = input;
  const local = getLocalParts(from, timeZone);
  if (cadence === "monthly") {
    let year = local.year;
    let month = local.month;
    for (let attempt = 0; attempt < 480; attempt += 1) {
      const day = Math.min(anchorDay, daysInMonth(year, month));
      const target = localWallClockToUtc(
        { year, month, day, hour: SCHEDULE_HOUR, minute: 0, second: 0 },
        timeZone,
      );
      if (target.getTime() > from.getTime()) return target.toISOString();
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
    throw new Error("Could not compute next monthly run date");
  }
  const todayCalendarMs = Date.UTC(local.year, local.month - 1, local.day);
  const weekday = new Date(todayCalendarMs).getUTCDay();
  let delta = (anchorDay - weekday + 7) % 7;
  let candidateCalendarMs = todayCalendarMs + delta * DAY_MS;
  for (let attempt = 0; attempt < 1040; attempt += 1) {
    if (cadence === "biweekly") {
      const weekIndex = Math.floor((candidateCalendarMs - EPOCH_SUNDAY_MS) / (7 * DAY_MS));
      if (((weekIndex % 2) + 2) % 2 !== 0) {
        delta = 0;
        candidateCalendarMs += 7 * DAY_MS;
        continue;
      }
    }
    const target = localWallClockToUtc(partsFromCalendarMs(candidateCalendarMs), timeZone);
    if (target.getTime() > from.getTime()) return target.toISOString();
    candidateCalendarMs += (cadence === "biweekly" ? 14 : 7) * DAY_MS;
  }
  throw new Error("Could not compute next weekly run date");
}

export function advanceNextRunAt(input: {
  cadence: ScheduleCadence;
  anchorDay: number;
  timeZone: string;
  currentNextRunAt: string;
}): string {
  const current = new Date(input.currentNextRunAt);
  if (Number.isNaN(current.getTime())) {
    throw new Error(`Invalid nextRunAt timestamp: ${input.currentNextRunAt}`);
  }
  return computeNextRunAt({
    cadence: input.cadence,
    anchorDay: input.anchorDay,
    timeZone: input.timeZone,
    from: new Date(current.getTime() + 1000),
  });
}
