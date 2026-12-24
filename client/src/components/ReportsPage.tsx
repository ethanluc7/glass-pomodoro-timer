import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Coffee, Flame, Timer } from "lucide-react";
import type { Session } from "../lib/sessions";
import { buildReport, changeLabel, dateKey, formatTime, shiftDate, type Period, type Report } from "../lib/reports";
import { useTasks } from "../context/TasksContext";

const PERIODS = { day: "Day", week: "7 days", all: "All time" } as const;

function dateLabel(day: string) {
  return new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function rangeLabel(start: string, end: string) {
  return start === end ? dateLabel(end) : `${dateLabel(start)} – ${dateLabel(end)}`;
}

export default function ReportsPage({ sessions }: { sessions: Session[] }) {
  const today = dateKey(new Date());
  const [date, setDate] = useState(today);
  const [period, setPeriod] = useState<Period>("week");
  const report = useMemo(() => buildReport(sessions, date, period), [sessions, date, period]);
  const { current, previous, streak } = report;
  const comparison = period !== "all";

  function showDay(day: string) {
    if (!day || day > today) return;
    setDate(day);
    setPeriod("day");
  }

  return (
    <main className="reports">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl font-semibold tracking-tight">Reports</h2>
        {comparison && (
          <div className="flex items-center gap-1">
            <button className="icon-button" aria-label="Previous day" onClick={() => showDay(shiftDate(date, -1))}>
              <ChevronLeft size={18} />
            </button>
            <input type="date" aria-label="Search by date" title="Search by date" max={today} value={date}
              onChange={(e) => showDay(e.target.value)} />
            <button className="icon-button" aria-label="Next day" disabled={date >= today}
              onClick={() => showDay(shiftDate(date, 1))}>
              <ChevronRight size={18} />
            </button>
            <button className="text-sm font-medium min-h-11" onClick={() => showDay(today)}>Today</button>
          </div>
        )}
      </header>

      <section className="glass-card report-panel">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div role="group" aria-label="Report period" className="modes">
            {(["day", "week", "all"] as const).map((key) => (
              <button key={key} aria-pressed={period === key}
                onClick={() => { setPeriod(key); if (key === "all") setDate(today); }}>
                {PERIODS[key]}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 text-sm">
            <Flame size={17} /> {streak}-day streak
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1" aria-live="polite">
          <h3>{comparison ? rangeLabel(report.start, date) : "All recorded sessions"}</h3>
          {comparison && (
            <span className="text-sm text-blue-100">
              vs {period === "day" ? "same day last week" : "previous week"} · {rangeLabel(report.previousStart, report.previousEnd)}
            </span>
          )}
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-y-5 sm:grid-cols-4">
          <Stat label="Focus time" value={current.focus} baseline={comparison ? previous.focus : undefined} />
          <Stat label="Focus sessions" value={current.count} baseline={comparison ? previous.count : undefined} count />
          <Stat label="Break time" value={current.breaks} baseline={comparison ? previous.breaks : undefined} />
          <Stat label="Avg. session" value={current.average} baseline={comparison ? previous.average : undefined} />
        </dl>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="glass-card report-panel md:order-last">
          <TaskBreakdown report={report} />
        </section>
        <section className="glass-card report-panel">
          {period === "week"
            ? <WeeklyChart report={report} showDay={showDay} />
            : <History key={`${period}:${date}`} entries={report.entries} all={period === "all"} />}
        </section>
      </div>
    </main>
  );
}

function Stat({ label, value, baseline, count }: { label: string; value: number; baseline?: number; count?: boolean }) {
  const format = count ? String : formatTime;
  const up = value > (baseline ?? 0);
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  return (
    <div>
      <dt className="text-sm text-blue-100">{label}</dt>
      <dd className="my-1 text-xl font-medium tracking-tight tabular-nums sm:text-2xl">{format(value)}</dd>
      {baseline !== undefined && (
        <dd className="flex flex-wrap items-center gap-x-1 text-xs">
          <span className={`flex items-center font-medium ${value === baseline ? "" : up ? "text-emerald-200" : "text-orange-200"}`}>
            {value !== baseline && <Arrow size={15} />}
            {changeLabel(value, baseline)}
          </span>
          {baseline !== value && <span className="text-blue-100">from {format(baseline)}</span>}
        </dd>
      )}
    </div>
  );
}

function TaskBreakdown({ report }: { report: Report }) {
  const { tasks } = useTasks();
  const names = new Map(tasks.map((task) => [task.id, task.title]));
  return (
    <>
      <h3>Focus by task</h3>
      {report.tasks.length === 0 && <p className="mt-4 text-sm text-blue-100">No focus time in this period.</p>}
      <ul className="mt-5 space-y-4">
        {report.tasks.map((task) => (
          <li key={task.id ?? "unassigned"}>
            <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
              <span className="wrap-anywhere">{task.id ? names.get(task.id) ?? task.title : task.title}</span>
              <span className="shrink-0 tabular-nums">{formatTime(task.seconds)}</span>
            </div>
            <div className="rounded-full bg-white/15">
              <div className="h-1.5 rounded-full bg-blue-100" style={{ width: `${100 * task.seconds / report.current.focus}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function WeeklyChart({ report, showDay }: { report: Report; showDay: (day: string) => void }) {
  const max = Math.max(1, ...report.days.flatMap((d) => [d.focus, d.previous]));
  return (
    <>
      <h3>Daily focus</h3>
      <p className="mt-1 text-sm text-blue-100">{formatTime(report.current.focus / 7)} daily average</p>
      <div className="mt-4 grid grid-cols-7">
        {report.days.map(({ day, focus, previous }) => {
          const details = `${dateLabel(day)}: ${formatTime(focus)} vs ${formatTime(previous)} last week`;
          return (
            <button key={day} className="rounded-md py-1 text-xs hover:bg-white/10"
              title={details} aria-label={details} onClick={() => showDay(day)}>
              <span className="mb-2 flex h-28 items-end justify-center gap-1 border-b border-white/25">
                <span className="report-bar bg-blue-200/40" style={{ height: `${100 * previous / max}%` }} />
                <span className="report-bar bg-blue-50" style={{ height: `${100 * focus / max}%` }} />
              </span>
              {new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { weekday: "short" })}
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-xs">
        <span><span className="report-key bg-blue-50" />Selected week</span>
        <span><span className="report-key bg-blue-200/40" />Previous week</span>
      </div>
    </>
  );
}

function History({ entries, all }: { entries: Session[]; all: boolean }) {
  const [limit, setLimit] = useState(8);
  return (
    <>
      <h3>Session history</h3>
      {entries.length === 0 && <p className="mt-4 text-sm text-blue-100">No sessions in this period.</p>}
      <ul className="mt-3 divide-y divide-white/15">
        {entries.slice(0, limit).map((entry) => {
          const time = new Date(entry.startedAt);
          const focus = entry.type === "focus";
          const titles = [...new Set(entry.taskTimes?.map((task) => task.title))].join(", ");
          const Icon = focus ? Timer : Coffee;
          return (
            <li className="flex items-center gap-2 py-3 text-sm" key={entry.id}>
              <Icon className="shrink-0" size={17} />
              <div className="wrap-anywhere">
                {focus ? titles || "Unassigned" : entry.type === "long-break" ? "Long break" : "Short break"}
                <p className="text-xs text-blue-100">
                  {focus && "Focus · "}
                  {all && `${time.toLocaleDateString()} · `}
                  {time.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                </p>
              </div>
              <span className="ml-auto shrink-0 tabular-nums">{formatTime(entry.elapsedSeconds)}</span>
            </li>
          );
        })}
      </ul>
      {limit < entries.length && (
        <button className="glass-pill mt-2 px-4" onClick={() => setLimit(limit + 8)}>Show more</button>
      )}
    </>
  );
}
