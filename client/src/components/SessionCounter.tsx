interface SessionCounterProps {
  completed: number;
  total: number;
  mode: "focus" | "short-break" | "long-break";
}

export default function SessionCounter({ completed, total, mode }: SessionCounterProps) {
  const session = Math.min(completed + 1, total);
  return (
    <div className="session-counter">
      <div className="flex gap-1.5" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={i < completed || (mode === "focus" && i === completed) ? "current" : ""} />
        ))}
      </div>
      <span>{mode === "focus" ? "Session" : "Next session"} {session} of {total}</span>
    </div>
  );
}
