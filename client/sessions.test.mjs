import assert from "node:assert/strict";
import test from "node:test";
import { SessionTracker, upsertSession } from "./src/lib/sessions.ts";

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
