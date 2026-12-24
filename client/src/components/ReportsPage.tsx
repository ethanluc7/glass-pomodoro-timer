import type { Session } from "../lib/sessions";

interface DayStat {
  date: string;
  label: string;
  focusSeconds: number;
}

function formatTime(seconds: number): string {
  if (seconds > 0 && seconds < 60) return "<1m";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function getDateStr(date: Date): string {
  return date.toDateString();
}

export default function ReportsPage({ sessions }: { sessions: Session[] }) {
  const dayMap = new Map<string, DayStat>();
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const date = getDateStr(d);
    dayMap.set(date, { date, label: d.toLocaleDateString("en-US", { weekday: "short" }), focusSeconds: 0 });
  }

  let totalFocus = 0;
  let totalSessions = 0;

  for (const s of sessions) {
    if (s.type === "focus") {
      totalFocus += s.elapsedSeconds;
      totalSessions++;
      const day = dayMap.get(getDateStr(new Date(s.startedAt)));
      if (day) day.focusSeconds += s.elapsedSeconds;
    }
  }

  const dayStats = [...dayMap.values()];
  const maxFocus = Math.max(...dayStats.map((d) => d.focusSeconds), 1);
  const avgDaily = dayStats.reduce((sum, d) => sum + d.focusSeconds, 0) / 7;

  let streak = 0;
  for (let i = dayStats.length - 1; i >= 0; i--) {
    if (dayStats[i].focusSeconds > 0) streak++;
    else break;
  }

  const todayStr = getDateStr(now);
  const todayFocus = dayMap.get(todayStr)?.focusSeconds ?? 0;

  return (
    <main className="workspace">
      <div className="glass-card p-6 sm:p-8">
        <h2 className="text-xl font-semibold">Reports</h2>
        <p className="text-sm text-white/90 mt-1">
          {totalSessions} focus session{totalSessions !== 1 ? "s" : ""} total
        </p>
        <dl className="grid grid-cols-2 gap-6 my-7">
          <StatCard label="Today" value={formatTime(todayFocus)} />
          <StatCard label="Total focus" value={formatTime(totalFocus)} />
          <StatCard label="Daily average" value={formatTime(avgDaily)} />
          <StatCard label="Streak" value={`${streak} day${streak !== 1 ? "s" : ""}`} />
        </dl>
        <section className="border-t border-white/25 pt-6">
          <h3 className="font-medium mb-5">Last 7 days</h3>
          <svg viewBox="0 0 420 160" className="w-full" style={{ overflow: "visible" }}>
            {dayStats.map((day, i) => {
              const barWidth = 36;
              const gap = (420 - barWidth * 7) / 6;
              const x = i * (barWidth + gap);
              const barMaxHeight = 110;
              const barHeight = Math.max(2, (day.focusSeconds / maxFocus) * barMaxHeight);
              const y = barMaxHeight - barHeight + 10;
              return (
                <g key={day.date}>
                  <rect x={x} y={10} width={barWidth} height={barMaxHeight} rx={4} fill="rgba(255,255,255,0.12)" />
                  <rect className="reports-bar" x={x} y={y} width={barWidth} height={barHeight} rx={4} fill="var(--accent)" opacity={day.date === todayStr ? 1 : 0.65}>
                    <title>{`${day.label}: ${formatTime(day.focusSeconds)}`}</title>
                  </rect>
                  <text x={x + barWidth / 2} y={146} textAnchor="middle" fill="white" fontSize="15">{day.label}</text>
                  {day.focusSeconds > 0 && (
                    <text x={x + barWidth / 2} y={y - 6} textAnchor="middle" fill="white" fontSize="13" className="reports-bar-label">{formatTime(day.focusSeconds)}</text>
                  )}
                </g>
              );
            })}
          </svg>
        </section>
      </div>
    </main>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-white/90 mb-1">{label}</dt>
      <dd className="text-2xl sm:text-3xl tracking-tight tabular-nums">{value}</dd>
    </div>
  );
}
