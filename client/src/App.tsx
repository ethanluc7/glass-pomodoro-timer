import { useState, useEffect, useLayoutEffect, useCallback, useRef } from "react";
import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useAuth } from "./context/AuthContext";
import { useSettings } from "./context/SettingsContext";
import { useTasks } from "./context/TasksContext";
import AuthForm from "./components/AuthForm";
import NavBar from "./components/NavBar";
import SettingsPanel from "./components/SettingsPanel";
import SessionCounter from "./components/SessionCounter";
import TaskList from "./components/TaskList";
import ReportsPage from "./components/ReportsPage";
import { playAlarm } from "./lib/alarm";

type TimerMode = "focus" | "short-break" | "long-break";

const MODE_LABELS: Record<TimerMode, string> = {
  focus: "Focus",
  "short-break": "Short break",
  "long-break": "Long break",
};

const MERGE_WINDOW_MS = 5 * 60 * 1000;

function ProgressRing({ remaining }: { remaining: number }) {
  return (
    <svg viewBox="-160 -160 320 320" className="absolute inset-0" fill="none" aria-hidden="true">
      <circle r="150" stroke="white" opacity=".2" strokeWidth="3" />
      {Array.from({ length: 60 }, (_, i) => (
        <path
          key={i}
          transform={`rotate(${i * 6})`}
          d={i % 5 === 0 ? "M0 -137v10" : "M0 -137v5"}
          stroke="white"
          strokeWidth={i % 5 === 0 ? 2 : 1.5}
          strokeLinecap="round"
          opacity={i % 5 === 0 ? .75 : .36}
        />
      ))}
      <g transform="rotate(-90)" className="progress-ring">
        <circle r="150" pathLength="1" stroke="currentColor" strokeWidth="3"
          strokeLinecap="round" strokeDasharray="1" strokeDashoffset={1 - remaining} />
        <circle cx="150" r="5" fill="currentColor" transform={`rotate(${remaining * 360})`} />
      </g>
    </svg>
  );
}

export default function App() {
  const { user, session, loading } = useAuth();
  const { settings, getDuration, updateSettings } = useSettings();
  const { tasks, activeTaskId, incrementActiveTaskPomodoro } = useTasks();

  const [mode, setMode] = useState<TimerMode>("focus");
  const [secondsLeft, setSecondsLeft] = useState(() => getDuration("focus"));
  const [running, setRunning] = useState(false);
  const [completedPomodoros, setCompletedPomodoros] = useState(0);
  const [view, setView] = useState<"timer" | "reports">("timer");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const prevDurationRef = useRef(getDuration(mode));
  const completionHandled = useRef(false);

  // Session logging state
  const sessionStartTime = useRef<Date | null>(null);
  const currentSessionId = useRef<string | null>(null);
  const lastPauseAt = useRef<Date | null>(null);
  const totalElapsed = useRef(0);
  const sessionMode = useRef<TimerMode>(mode);
  const sessionStartedAt = useRef<Date | null>(null);

  const authHeaders = useCallback(() => {
    const token = session?.access_token;
    return {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }, [session]);

  const logSession = useCallback(
    async (elapsed: number, startedAt: Date) => {
      if (elapsed <= 0) return;
      if (currentSessionId.current) {
        await fetch(`/api/sessions/${currentSessionId.current}`, {
          method: "PATCH",
          headers: authHeaders(),
          body: JSON.stringify({ elapsed_seconds: elapsed }),
        });
      } else {
        const res = await fetch("/api/sessions", {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({
            duration: getDuration(sessionMode.current),
            elapsed_seconds: elapsed,
            type: sessionMode.current,
            started_at: startedAt.toISOString(),
            user_id: user?.id,
          }),
        });
        const data = await res.json();
        if (data?.id) currentSessionId.current = data.id;
      }
    },
    [authHeaders, user, getDuration]
  );

  const clearTracking = useCallback(() => {
    sessionStartTime.current = null;
    currentSessionId.current = null;
    lastPauseAt.current = null;
    totalElapsed.current = 0;
    sessionStartedAt.current = null;
  }, []);

  const flushAndClear = useCallback(async () => {
    if (sessionStartTime.current) {
      const segmentMs = Date.now() - sessionStartTime.current.getTime();
      totalElapsed.current += Math.round(segmentMs / 1000);
    }
    if (totalElapsed.current > 0 && sessionStartedAt.current) {
      await logSession(totalElapsed.current, sessionStartedAt.current);
    }
    clearTracking();
  }, [logSession, clearTracking]);

  const switchToMode = useCallback(
    (newMode: TimerMode) => {
      setMode(newMode);
      setSecondsLeft(getDuration(newMode));
      prevDurationRef.current = getDuration(newMode);
    },
    [getDuration]
  );

  const handleStart = useCallback(() => {
    const now = new Date();
    const withinMergeWindow =
      lastPauseAt.current &&
      now.getTime() - lastPauseAt.current.getTime() < MERGE_WINDOW_MS &&
      sessionMode.current === mode;
    if (!withinMergeWindow) {
      currentSessionId.current = null;
      totalElapsed.current = 0;
      sessionStartedAt.current = now;
      sessionMode.current = mode;
    }
    sessionStartTime.current = now;
    if (!sessionStartedAt.current) sessionStartedAt.current = now;
    completionHandled.current = false;
    setRunning(true);
  }, [mode]);

  const handlePause = useCallback(async () => {
    setRunning(false);
    if (sessionStartTime.current) {
      const segmentMs = Date.now() - sessionStartTime.current.getTime();
      totalElapsed.current += Math.round(segmentMs / 1000);
    }
    if (totalElapsed.current > 0 && sessionStartedAt.current) {
      await logSession(totalElapsed.current, sessionStartedAt.current);
    }
    lastPauseAt.current = new Date();
    sessionStartTime.current = null;
  }, [logSession]);

  const reset = useCallback(
    async (newMode?: TimerMode) => {
      await flushAndClear();
      const m = newMode ?? mode;
      switchToMode(m);
      setRunning(false);
    },
    [mode, flushAndClear, switchToMode]
  );

  // Countdown
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) { setRunning(false); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  // Switch modes before painting a stopped 00:00 with a Resume button.
  useLayoutEffect(() => {
    if (secondsLeft !== 0 || running || completionHandled.current) return;
    completionHandled.current = true;

    if (sessionStartTime.current) {
      const segmentMs = Date.now() - sessionStartTime.current.getTime();
      totalElapsed.current += Math.round(segmentMs / 1000);
    }
    if (totalElapsed.current > 0 && sessionStartedAt.current) {
      logSession(totalElapsed.current, sessionStartedAt.current);
    }
    clearTracking();

    if (!settings.muted) playAlarm(settings.volume);

    if (mode === "focus") {
      incrementActiveTaskPomodoro();
      const newCount = completedPomodoros + 1;
      setCompletedPomodoros(newCount);
      if (newCount >= settings.longBreakInterval) {
        switchToMode("long-break");
        setCompletedPomodoros(0);
      } else {
        switchToMode("short-break");
      }
      if (settings.autoStartBreak) {
        setTimeout(() => { completionHandled.current = false; setRunning(true); }, 500);
      }
    } else {
      switchToMode("focus");
      if (settings.autoStartFocus) {
        setTimeout(() => { completionHandled.current = false; setRunning(true); }, 500);
      }
    }
  }, [secondsLeft, running, mode, completedPomodoros, settings, logSession, clearTracking, incrementActiveTaskPomodoro, switchToMode]);

  // Sync duration when settings change while idle
  useEffect(() => {
    const currentDuration = getDuration(mode);
    if (!running && secondsLeft === prevDurationRef.current) {
      setSecondsLeft(currentDuration);
    }
    prevDurationRef.current = currentDuration;
  }, [getDuration, mode, running, secondsLeft]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");
  useEffect(() => {
    document.title = user ? `${mins}:${secs} · ${MODE_LABELS[mode]} · Pomofocus` : "Pomofocus";
  }, [mins, secs, mode, user]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen w-full p-6">
        <p role="status">Loading…</p>
      </div>
    );
  }

  if (!user) return <AuthForm />;

  const remaining = Math.min(1, secondsLeft / getDuration(mode));
  const activeTask = tasks.find((t) => t.id === activeTaskId && !t.done);
  const soundLabel = settings.muted ? "Unmute alarm" : "Mute alarm";
  const ActionIcon = running ? Pause : Play;

  return (
    <div className="app" data-mode={mode}>
      <NavBar
        currentView={view}
        onSettingsClick={() => setSettingsOpen(true)}
        onViewChange={setView}
      />

      {view === "timer" ? (
        <main className="workspace">
          <section className="glass-card timer-panel" aria-label="Pomodoro timer">
            <div className="modes" role="group" aria-label="Timer mode">
              {(["focus", "short-break", "long-break"] as const).map((m) => (
                <button key={m} aria-pressed={mode === m} onClick={() => reset(m)}>
                  {MODE_LABELS[m]}
                </button>
              ))}
            </div>

            <div className="dial">
              <ProgressRing remaining={remaining} />
              <div role="timer" className={`timer-display ${mins.length > 2 ? "wide" : ""}`}>
                {mins}:{secs}
              </div>
              <SessionCounter completed={completedPomodoros} total={settings.longBreakInterval} mode={mode} />
            </div>

            <div className="flex items-center gap-4">
              <button className="glass-pill" aria-label="Reset" title="Reset" onClick={() => reset()}>
                <RotateCcw size={20} />
              </button>
              <button className="primary start-button" onClick={running ? handlePause : handleStart}>
                <ActionIcon size={18} fill="currentColor" />
                {running ? "Pause" : remaining < 1 ? "Resume" : "Start"}
              </button>
              <button className="glass-pill" aria-label={soundLabel} title={soundLabel}
                onClick={() => updateSettings({ muted: !settings.muted })}>
                {settings.muted ? <VolumeX size={21} /> : <Volume2 size={21} />}
              </button>
            </div>
            {activeTask && (
              <p className="max-w-full truncate text-sm font-medium" title={activeTask.title}>
                {activeTask.title}
              </p>
            )}
          </section>
          <TaskList />
        </main>
      ) : (
        <ReportsPage />
      )}

      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
