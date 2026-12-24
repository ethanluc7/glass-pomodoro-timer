export type TimerMode = "focus" | "short-break" | "long-break";

export interface Session {
  id: string;
  type: TimerMode;
  startedAt: number;
  duration: number;
  elapsedSeconds: number;
}

const MERGE_WINDOW_MS = 5 * 60 * 1000;

// Keep pause boundaries out of stored history. Only live runs can be resumed.
export class SessionTracker {
  private session: Session | null = null;
  private resumedAt: number | null = null;
  private pausedAt: number | null = null;

  start(type: TimerMode, duration: number, now = Date.now()) {
    if (this.session?.type !== type || this.pausedAt === null || now - this.pausedAt >= MERGE_WINDOW_MS) {
      this.session = { id: crypto.randomUUID(), type, startedAt: now, duration, elapsedSeconds: 0 };
    }
    this.resumedAt = now;
    this.pausedAt = null;
  }

  snapshot(now = Date.now()): Session | null {
    if (!this.session || this.resumedAt === null) return null;
    const elapsedSeconds = this.session.elapsedSeconds + Math.max(0, Math.round((now - this.resumedAt) / 1000));
    return { ...this.session, elapsedSeconds };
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
