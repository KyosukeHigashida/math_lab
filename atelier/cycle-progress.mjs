import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { slugPattern } from "../scripts/work-scope.mjs";

export const defaults = { proposals: 10, target: 3, parallel: 2, improvements: 1, hours: 4, attempts: 5 };

export function startCycle(overrides = {}, now = Date.now()) {
  const settings = { ...defaults, ...overrides };
  for (const [key, value] of Object.entries(settings)) {
    if (!Object.hasOwn(defaults, key) || !Number.isSafeInteger(value) || value < (key === "improvements" ? 0 : 1)) {
      throw new Error(`Invalid cycle setting: ${key}`);
    }
  }
  return { settings, startedAt: new Date(now).toISOString(), deadline: now + settings.hours * 3_600_000, attempts: [], interruption: null };
}

export function cycleStatus(state, now = Date.now()) {
  const completed = state.attempts.filter(attempt => attempt.status === "completed").length;
  const active = state.attempts.filter(attempt => attempt.status === "active").length;
  const status = completed >= state.settings.target ? "completed"
    : state.interruption || now >= state.deadline || (active === 0 && state.attempts.length >= state.settings.attempts)
      ? "interrupted" : "running";
  return { completed, active, status, canStart: status === "running"
    && active < state.settings.parallel && state.attempts.length < state.settings.attempts };
}

export function recordProgress(state, event, now = Date.now()) {
  if (event.type === "interrupt") {
    if (!event.reason?.trim()) throw new Error("An interruption needs a reason.");
    state.interruption = event.reason;
    return;
  }
  if (!slugPattern.test(event.id ?? "")) throw new Error("Invalid work ID.");
  const attempt = state.attempts.find(item => item.id === event.id);
  if (event.type === "start") {
    if (attempt || !cycleStatus(state, now).canStart) throw new Error("Cannot start this attempt.");
    state.attempts.push({ id: event.id, status: "active", updates: [] });
    return;
  }
  if (!attempt || attempt.status !== "active") throw new Error("Work must already be active.");
  if (event.type === "checkpoint" || event.type === "fail") {
    if (!event.note?.trim()) throw new Error("Record the outcome and source.");
    attempt.updates.push({ ...event, at: new Date(now).toISOString() });
    if (event.type === "fail") attempt.status = "failed";
    return;
  }
  const checks = ["implemented", "testsPassed", "independentBrowserReview", "reverified", "deployed", "liveBrowserVerified"];
  if (event.type !== "complete" || !checks.every(key => event[key] === true) ||
      !/^https:\/\/[^/]+\//.test(event.url ?? "") || !/^[a-f0-9]{40}$/.test(event.revision ?? "") ||
      !event.record?.trim()) throw new Error("Completion requires verified deployment and an evidence record.");
  Object.assign(attempt, { status: "completed", completion: { ...event, at: new Date(now).toISOString() } });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [operation, file, payload = "{}"] = process.argv.slice(2);
  if (!file || !["init", "event", "status"].includes(operation)) throw new Error("Usage: cycle-progress.mjs init|event|status FILE [JSON]");
  if (operation === "init" && existsSync(file)) throw new Error("Cycle record already exists.");
  const state = operation === "init" ? startCycle(JSON.parse(payload)) : JSON.parse(readFileSync(file, "utf8"));
  if (operation !== "status") {
    if (operation === "event") recordProgress(state, JSON.parse(payload));
    mkdirSync(dirname(file), { recursive: true });
    const temp = `${file}.${randomUUID()}.tmp`;
    writeFileSync(temp, JSON.stringify(state, null, 2) + "\n");
    renameSync(temp, file);
  }
  console.log(JSON.stringify(cycleStatus(state)));
}
