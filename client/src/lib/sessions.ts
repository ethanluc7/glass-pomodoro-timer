export type TimerMode = "focus" | "short-break" | "long-break";

interface TaskRef {
  id: string;
  title: string;
}

export interface Session {
  id: string;
  type: TimerMode;
  startedAt: number;
  duration: number;
  elapsedSeconds: number;
  taskTimes?: (TaskRef & { seconds: number })[];
}

const MERGE_WINDOW_MS = 5 * 60 * 1000;

// Keep pause boundaries out of stored history. Only live runs can be resumed.
export class SessionTracker {
  private session: Session | null = null;
  private resumedAt: number | null = null;
  private pausedAt: number | null = null;
  private task?: TaskRef;
  private taskSince = 0;

  setTask(task?: TaskRef, now = Date.now()) {
    if (task?.id !== this.task?.id && this.session?.type === "focus" && this.resumedAt !== null) {
      // Checkpoint only the assignment, not the clock or the session count.
      const snapshot = this.snapshot(now)!;
      this.taskSince = snapshot.elapsedSeconds;
      this.session = { ...this.session, taskTimes: snapshot.taskTimes };
    }
    this.task = task && { id: task.id, title: task.title };
  }

  start(type: TimerMode, duration: number, now = Date.now()) {
    if (this.session?.type !== type || this.pausedAt === null || now - this.pausedAt >= MERGE_WINDOW_MS) {
      this.session = { id: crypto.randomUUID(), type, startedAt: now, duration, elapsedSeconds: 0 };
    }
    this.resumedAt = now;
    this.taskSince = this.session.elapsedSeconds;
    this.pausedAt = null;
  }

  snapshot(now = Date.now()): Session | null {
    if (!this.session || this.resumedAt === null) return null;
    const elapsedSeconds = this.session.elapsedSeconds + Math.max(0, Math.round((now - this.resumedAt) / 1000));
    const result = { ...this.session, elapsedSeconds };
    const seconds = elapsedSeconds - this.taskSince;
    if (result.type === "focus" && this.task && seconds > 0) {
      result.taskTimes = [...(result.taskTimes ?? []), { ...this.task, seconds }];
    }
    return result;
  }

  stop(pause: boolean, now = Date.now()) {
    const snapshot = this.snapshot(now);
    this.session = pause ? snapshot : null;
    this.resumedAt = null;
    this.pausedAt = pause ? now : null;
    return snapshot;
  }
}

export function upsertSession(history: Session[], session: Session): Session[] {
  return [session, ...history.filter((s) => s.id !== session.id)];
}
