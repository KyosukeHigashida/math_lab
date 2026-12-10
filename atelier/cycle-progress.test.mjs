import test from "node:test";
import assert from "node:assert/strict";
import { startCycle, cycleStatus, recordProgress } from "./cycle-progress.mjs";

test("two works are required, failed attempts do not stop another work, and checkpoints survive restart", () => {
  const now = Date.parse("2026-12-10T00:00:00+09:00");
  let state = startCycle({ target: 2, parallel: 1 }, now);
  const record = event => recordProgress(state, event, now);
  const result = id => ({
    type: "complete", id, revision: "a".repeat(40), url: `https://atelier.example.test/works/${id}/`,
    record: `production/reviews/${id}/REPORT.md`, implemented: true, testsPassed: true,
    independentBrowserReview: true, reverified: true, deployed: true, liveBrowserVerified: true,
  });
  record({ type: "start", id: "hanoi" });
  assert.throws(() => record({ ...result("hanoi"), deployed: false }), /verified deployment/);
  record(result("hanoi"));
  assert.deepEqual(cycleStatus(state, now), { completed: 1, active: 0, status: "running", canStart: true });
  record({ type: "start", id: "unavailable-candidate" });
  record({ type: "fail", id: "unavailable-candidate", note: "Missing candidate evidence." });
  record({ type: "start", id: "resistance-bridge" });
  record({ type: "checkpoint", id: "resistance-bridge", note: "Independent operation passed." });
  state = JSON.parse(JSON.stringify(state));
  assert.equal(state.attempts[2].updates.length, 1);
  assert.equal(cycleStatus(state, state.deadline).status, "interrupted");
  record(result("resistance-bridge"));
  assert.equal(cycleStatus(state, now).status, "completed");
});
