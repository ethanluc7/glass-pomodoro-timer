import assert from "node:assert/strict";
import test from "node:test";
import { SessionTracker, upsertSession } from "./src/lib/sessions.ts";
import { buildReport, changeLabel, dateKey, shiftDate } from "./src/lib/reports.ts";

test("resuming within five minutes updates one session without counting the pause", () => {
  const tracker = new SessionTracker();
  tracker.start("focus", 1500, 0);
  const paused = tracker.stop(true, 10_000);
  assert.equal(paused.elapsedSeconds, 10);
  tracker.start("focus", 1500, 309_999);
  const finished = tracker.stop(false, 329_999);
  const history = upsertSession([paused], finished);
  assert.deepEqual(history, [{ ...paused, elapsedSeconds: 30 }]);
  assert.equal(tracker.stop(false, 340_000), null);
});

test("long pauses, resets and mode changes start new entries", () => {
  const tracker = new SessionTracker();
  tracker.start("focus", 1500, 0);
  const first = tracker.stop(true, 10_000);
  tracker.start("focus", 1500, 310_000);
  const later = tracker.stop(false, 330_000);
  tracker.start("focus", 1500, 340_000);
  const reset = tracker.stop(true, 350_000);
  tracker.start("short-break", 300, 360_000);
  const rest = tracker.stop(false, 370_000);
  assert.equal(new Set([first.id, later.id, reset.id, rest.id]).size, 4);
  assert.equal(rest.type, "short-break");
  assert.equal(later.elapsedSeconds, 20);
});

test("saving a page-hide snapshot does not double count a continuing timer", () => {
  const tracker = new SessionTracker();
  tracker.start("long-break", 900, 0);
  const snapshot = tracker.snapshot(10_000);
  const completed = tracker.stop(false, 900_000);
  assert.equal(snapshot.elapsedSeconds, 10);
  assert.deepEqual(upsertSession([snapshot], completed), [{ ...snapshot, elapsedSeconds: 900 }]);
});

test("switching tasks splits active seconds, without double counting snapshots, pauses or breaks", () => {
  const tracker = new SessionTracker();
  const design = { id: "a", title: "Design" };
  const review = { id: "b", title: "Review" };
  tracker.start("focus", 1500, 0);
  tracker.setTask(design, 2000);
  const partial = tracker.snapshot(5000);
  tracker.setTask(review, 12_000);
  const paused = tracker.stop(true, 20_000);
  tracker.setTask(design, 21_000);
  tracker.start("focus", 1500, 40_000);
  tracker.setTask(undefined, 45_000);
  const done = tracker.stop(false, 46_000);
  tracker.setTask(design, 47_000);
  tracker.start("short-break", 300, 47_000);
  const rest = tracker.stop(false, 57_000);
  assert.equal(rest.taskTimes, undefined);
  const history = upsertSession(upsertSession([rest, partial], paused), done);
  const report = buildReport(history, dateKey(new Date(0)), "all");
  assert.deepEqual(report.current, { focus: 26, breaks: 10, count: 1, average: 26 });
  assert.deepEqual(report.tasks, [
    { ...design, seconds: 15 }, { ...review, seconds: 8 },
    { id: null, title: "Unassigned", seconds: 3 },
  ]);
});

test("date search uses local calendar days; weekly comparisons and all-time history include older logs", () => {
  const run = (day, seconds) => {
    const tracker = new SessionTracker();
    const now = new Date(`${day}T23:58:00`).getTime();
    tracker.start("focus", 1500, now);
    return tracker.stop(false, now + seconds * 1000);
  };
  const sessions = [
    run("2026-03-11", 4), run("2026-03-10", 40), run("2026-03-09", 10),
    run("2026-03-04", 20), run("2026-03-03", 80), run("2026-02-25", 20), run("2026-02-24", 50),
  ];
  const week = buildReport(sessions, "2026-03-10", "week");
  assert.equal(week.start, "2026-03-04");
  assert.equal(week.previousStart, "2026-02-25");
  assert.equal(week.current.focus, 70);
  assert.equal(week.previous.focus, 100);
  assert.equal(week.streak, 2);
  assert.deepEqual(week.days[6], { day: "2026-03-10", focus: 40, previous: 80 });
  assert.equal(week.tasks[0].title, "Unassigned");
  assert.equal(week.tasks[0].seconds, 70);
  const day = buildReport(sessions, "2026-03-10", "day");
  assert.equal(day.current.focus, 40);
  assert.equal(day.previous.focus, 80);
  assert.equal(day.entries.length, 1);
  assert.equal(buildReport(sessions, "2026-03-08", "day").entries.length, 0);
  assert.equal(buildReport(sessions, "2026-03-11", "all").current.focus, 224);
  assert.equal(shiftDate("2026-01-01", -1), "2025-12-31");
});

test("comparisons describe increases, declines, unchanged values and missing baselines", () => {
  assert.equal(changeLabel(90, 60), "Up 50%");
  assert.equal(changeLabel(30, 60), "Down 50%");
  assert.equal(changeLabel(0, 60), "Down 100%");
  assert.equal(changeLabel(12, 0), "New");
  assert.equal(changeLabel(0, 0), "No change");
  assert.equal(changeLabel(60, 60), "No change");
});
