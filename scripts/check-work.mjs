import { spawn } from "node:child_process";
import { once } from "node:events";
import { appendFileSync, existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { workSlugs } from "./work-scope.mjs";
import { checkWorkSpecification } from "./work-specification.mjs";

const ids = workSlugs(process.argv.slice(2));
const temp = mkdtempSync(join(tmpdir(), "quivarium-work-"));
const dist = join(temp, "dist");
const started = performance.now();
const timings = [];

async function run(label, args, overrides = {}) {
  const start = performance.now();
  try {
    const child = spawn(process.execPath, args, {
      stdio: "inherit",
      env: { ...process.env, QUIVARIUM_SCOPED_DIST: dist, ...overrides },
    });
    const [status, signal] = await once(child, "close");
    if (status !== 0) throw new Error(`${label} failed (${signal ?? status})`);
  } finally {
    const line = `${label}: ${((performance.now() - start) / 1000).toFixed(2)} s`;
    timings.push(line);
    console.log(line);
  }
}

console.log(`Checking works: ${ids.join(", ")}`);
try {
  const modelTests = [];
  for (const id of ids) {
    checkWorkSpecification(id);
    const files = readdirSync(join("works", id))
      .filter(name => /\.test\.(?:mjs|cjs|js)$/.test(name))
      .map(name => join("works", id, name));
    if (!files.length) console.log(`SKIP ${id}: no model test file`);
    modelTests.push(...files);
  }
  if (modelTests.length) await run("Model tests", ["--test", ...modelTests]);
  await run("Scoped build", ["scripts/build.mjs", "--works", ...ids]);
  const actual = readdirSync(join(dist, "works")).sort();
  if (actual.join(",") !== ids.join(",") || existsSync(join(dist, "index.html"))) {
    throw new Error(`Unexpected output for partial build: ${actual.join(", ")}`);
  }
  const browsers = process.env.BROWSER ? [process.env.BROWSER] : ["chromium", "firefox"];
  for (const browser of browsers) {
    if (!["chromium", "firefox"].includes(browser)) throw new Error(`Unknown browser: ${browser}`);
  }
  // The two browser processes have separate servers and share only read-only build output.
  const results = await Promise.allSettled(browsers.map(browser =>
    run(browser, ["tests/browser.mjs", "--works", ...ids], { BROWSER: browser }),
  ));
  const failures = results.filter(result => result.status === "rejected");
  if (failures.length) throw new AggregateError(failures.map(result => result.reason), "Browser verification failed");
} finally {
  rmSync(temp, { recursive: true, force: true });
  const total = `Scoped verification time: ${((performance.now() - started) / 1000).toFixed(2)} s`;
  console.log(total);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, [`\n### ${ids.join(", ")}\n`,
      ...[...timings, total].map(line => `- ${line}`), ""].join("\n"));
  }
}
