import { useState, useEffect, useLayoutEffect, useCallback, useRef } from "react";
import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useSettings } from "./context/SettingsContext";
import { useTasks } from "./context/TasksContext";
import NavBar from "./components/NavBar";
import SettingsPanel from "./components/SettingsPanel";
import SessionCounter from "./components/SessionCounter";
import TaskList from "./components/TaskList";
import ReportsPage from "./components/ReportsPage";
import { playAlarm } from "./lib/alarm";
import { SessionTracker, upsertSession, type Session, type TimerMode } from "./lib/sessions";
import { loadFromStorage, saveToStorage, STORAGE_ERROR } from "./lib/storage";

const MODE_LABELS: Record<TimerMode, string> = {
  focus: "Focus",
  "short-break": "Short break",
  "long-break": "Long break",
};

const SESSIONS_KEY = "pomofocus-sessions";

function loadSessions() {
  return loadFromStorage<Session[]>(SESSIONS_KEY, []);
}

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
  const { settings, getDuration, updateSettings } = useSettings();
  const { tasks, activeTaskId, incrementActiveTaskPomodoro } = useTasks();

  const [mode, setMode] = useState<TimerMode>("focus");
  const [secondsLeft, setSecondsLeft] = useState(() => getDuration("focus"));
  const [running, setRunning] = useState(false);
  const [completedPomodoros, setCompletedPomodoros] = useState(0);
  const [view, setView] = useState<"timer" | "reports">("timer");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [sessions, setSessions] = useState(loadSessions);
  const [tracker] = useState(() => new SessionTracker());
  const activeTask = tasks.find((t) => t.id === activeTaskId && !t.done);

  useLayoutEffect(() => {
    tracker.setTask(activeTask);
  }, [tracker, activeTask]);

  const prevDurationRef = useRef(getDuration(mode));
  const completionHandled = useRef(false);
  const autoStart = useRef<number | undefined>(undefined);

  const logSession = useCallback((session: Session | null) => {
    if (!session?.elapsedSeconds) return;
    const next = upsertSession(loadSessions(), session);
    saveToStorage(SESSIONS_KEY, next);
    setSessions(next);
  }, []);

  useEffect(() => {
    const saveProgress = () => logSession(tracker.snapshot());
    const warn = () => setStorageError(true);
    window.addEventListener("pagehide", saveProgress);
    window.addEventListener(STORAGE_ERROR, warn);
    return () => {
      window.clearTimeout(autoStart.current);
      window.removeEventListener("pagehide", saveProgress);
      window.removeEventListener(STORAGE_ERROR, warn);
    };
  }, [tracker, logSession]);

  const switchToMode = useCallback(
    (newMode: TimerMode) => {
      setMode(newMode);
      setSecondsLeft(getDuration(newMode));
      prevDurationRef.current = getDuration(newMode);
    },
    [getDuration]
  );

  const start = useCallback((next: TimerMode) => {
    window.clearTimeout(autoStart.current);
    tracker.start(next, getDuration(next));
    completionHandled.current = false;
    setRunning(true);
  }, [tracker, getDuration]);

  function handlePause() {
    setRunning(false);
    logSession(tracker.stop(true));
  }

  function reset(next: TimerMode = mode) {
    window.clearTimeout(autoStart.current);
    logSession(tracker.stop(false));
    switchToMode(next);
    setRunning(false);
  }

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

    logSession(tracker.stop(false));

    if (!settings.muted) playAlarm(settings.volume);

    let next: TimerMode = "focus";
    if (mode === "focus") {
      if (activeTask) incrementActiveTaskPomodoro();
      const newCount = completedPomodoros + 1;
      next = newCount >= settings.longBreakInterval ? "long-break" : "short-break";
      setCompletedPomodoros(next === "long-break" ? 0 : newCount);
    }
    switchToMode(next);
    if (next === "focus" ? settings.autoStartFocus : settings.autoStartBreak) {
      autoStart.current = window.setTimeout(() => start(next), 500);
    }
  }, [secondsLeft, running, mode, completedPomodoros, settings, logSession, tracker, start, activeTask, incrementActiveTaskPomodoro, switchToMode]);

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
    document.title = `${mins}:${secs} · ${MODE_LABELS[mode]} · Pomofocus`;
  }, [mins, secs, mode]);

  const remaining = Math.min(1, secondsLeft / getDuration(mode));
  const liveSession = view === "reports" && running ? tracker.snapshot() : null;
  const soundLabel = settings.muted ? "Unmute alarm" : "Mute alarm";
  const ActionIcon = running ? Pause : Play;

  return (
    <div className="app" data-mode={mode}>
      <NavBar
        currentView={view}
        onSettingsClick={() => setSettingsOpen(true)}
        onViewChange={setView}
      />
      {storageError && (
        <p role="alert" className="mx-auto max-w-lg bg-slate-900/80 p-3 text-center text-sm">
          Browser storage is unavailable or full. Unsaved changes will be lost when you close this tab.
        </p>
      )}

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
              <button className="primary start-button" onClick={running ? handlePause : () => start(mode)}>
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
        <ReportsPage sessions={liveSession?.elapsedSeconds ? upsertSession(sessions, liveSession) : sessions} />
      )}

      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
