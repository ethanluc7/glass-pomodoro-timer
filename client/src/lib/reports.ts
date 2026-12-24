import type { Session } from "./sessions";

export type Period = "day" | "week" | "all";

// Use local calendar days, not UTC dates or fixed 24-hour offsets across DST.
export function dateKey(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${String(date.getFullYear()).padStart(4, "0")}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function shiftDate(day: string, offset: number) {
  const date = new Date(`${day}T12:00:00`);
  date.setDate(date.getDate() + offset);
  return dateKey(date);
}

export function formatTime(seconds: number) {
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  if (hours) return `${hours}h ${minutes}m`;
  if (minutes) return total % 60 ? `${minutes}m ${total % 60}s` : `${minutes}m`;
  return `${total}s`;
}

export function changeLabel(current: number, previous: number) {
  if (previous === current) return "No change";
  if (!previous) return "New";
  const percent = Math.round(Math.abs(current - previous) / previous * 100);
  return `${current > previous ? "Up" : "Down"} ${percent || "<1"}%`;
}

interface TaskTotal {
  id: string | null;
  title: string;
  seconds: number;
}

function groupTasks(sessions: Session[]) {
  const totals = new Map<string | null, TaskTotal>();
  function add(id: string | null, title: string, seconds: number) {
    if (seconds <= 0) return;
    const existing = totals.get(id);
    if (existing) existing.seconds += seconds;
    else totals.set(id, { id, title, seconds });
  }

  for (const session of sessions) {
    if (session.type !== "focus") continue;
    let remaining = session.elapsedSeconds;
    for (const task of session.taskTimes ?? []) {
      add(task.id, task.title, task.seconds);
      remaining -= task.seconds;
    }
    // Legacy sessions have no task history; never attribute them retroactively.
    add(null, "Unassigned", remaining);
  }
  return [...totals.values()].sort((a, b) => b.seconds - a.seconds);
}

function summarize(sessions: Session[]) {
  let focus = 0;
  let count = 0;
  let breaks = 0;
  for (const session of sessions) {
    if (session.type === "focus") {
      focus += session.elapsedSeconds;
      count++;
    } else {
      breaks += session.elapsedSeconds;
    }
  }
  return { focus, count, breaks, average: count ? focus / count : 0 };
}

export function buildReport(sessions: Session[], end: string, period: Period) {
  const start = period === "week" ? shiftDate(end, -6) : end;
  const previousStart = shiftDate(start, -7);
  const previousEnd = shiftDate(end, -7);
  const current: Session[] = [];
  const previous: Session[] = [];
  const dailyFocus = new Map<string, number>();

  for (const session of sessions) {
    const day = dateKey(new Date(session.startedAt));
    if (period === "all" || (day >= start && day <= end)) current.push(session);
    else if (day >= previousStart && day <= previousEnd) previous.push(session);
    if (session.type === "focus") {
      dailyFocus.set(day, (dailyFocus.get(day) ?? 0) + session.elapsedSeconds);
    }
  }

  let streak = 0;
  while (dailyFocus.has(shiftDate(end, -streak))) streak++;
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = shiftDate(end, i - 6);
    return {
      day,
      focus: dailyFocus.get(day) ?? 0,
      previous: dailyFocus.get(shiftDate(day, -7)) ?? 0,
    };
  });
  return {
    start, end, previousStart, previousEnd, days, streak,
    current: summarize(current),
    previous: summarize(previous),
    tasks: groupTasks(current),
    entries: current,
  };
}

export type Report = ReturnType<typeof buildReport>;
