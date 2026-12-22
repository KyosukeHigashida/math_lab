import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync } from "node:fs";
import { slugPattern } from "./work-scope.mjs";

const full = reason => ({ mode: "full", ids: [], reason });
const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

function affectedWorks(base) {
  if (!/^[a-f0-9]{40}$/.test(base ?? "") || /^0+$/.test(base)) {
    return full("No usable base commit");
  }
  git("merge-base", "--is-ancestor", base, "HEAD");
  // With --no-renames, a move is treated as a deletion and an addition.
  const diff = git("diff", "--no-renames", "--name-only", "-z", base, "HEAD", "--");
  const files = diff.split("\0").filter(Boolean);
  if (!files.length) return full("Empty comparison");

  const ids = new Set();
  let catalog = false;
  for (const path of files) {
    const [directory, id, ...parts] = path.split("/");
    if (directory !== "works" || !slugPattern.test(id ?? "") || !parts.length) {
      return full(`Change outside works/: ${JSON.stringify(path)}`);
    }
    if (existsSync(`works/${id}/work.json`)) ids.add(id);
    else catalog = true;
    if (parts.length === 1 && ["work.json", "preview.png", "share.jpg"].includes(parts[0])) catalog = true;
  }
  return {
    mode: catalog ? "catalog" : "works",
    ids: [...ids].sort(),
    reason: catalog ? "Work catalog or related links changed" : "Changes confined to existing works",
  };
}

function comparisonBase() {
  if (process.env.GITHUB_EVENT_NAME !== "pull_request") return process.argv[2];
  // Checkout tests GitHub's merge result, so compare it to its actual base parent.
  if (git("rev-parse", "HEAD^2").trim() !== process.env.PR_HEAD) {
    throw new Error("Checkout is not the expected PR merge commit");
  }
  return git("rev-parse", "HEAD^1").trim();
}

let scope;
try {
  const event = process.env.GITHUB_EVENT_NAME;
  scope = ["workflow_dispatch", "schedule"].includes(event)
    ? full(event === "schedule" ? "Scheduled full regression" : "Manual site validation")
    : affectedWorks(comparisonBase());
} catch {
  scope = full("Unable to determine the Git diff");
}
const { mode, ids, reason } = scope;
const summary = `Validation scope: ${mode}${ids.length ? ` (${ids.join(", ")})` : ""} — ${reason}`;
console.log(summary);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `mode=${mode}\nworks=${ids.join(" ")}\n`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
