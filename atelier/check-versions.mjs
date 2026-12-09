import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const files = (...args) => git("diff", "--no-renames", "--name-only", "-z", ...args).split("\0").filter(Boolean);
const main = process.argv[2];
if (!main) throw new Error("Pass a trusted main ref.");
const base = git("merge-base", main, "HEAD").trim();
const paths = files(base, "HEAD");
if (paths.some(path => !/^(works\/[a-z0-9-]+\/|assets\/gallery-previews\/[a-z0-9-]+\.jpg$|production\/(ideas|reviews|nightly|knowledge\/entries)\/)/.test(path))) {
  throw new Error("Develop contains changes outside work assets and production records. Merge infrastructure through main first.");
}
const assetEntries = git("ls-tree", "-r", "-z", "HEAD", "--", "works", "assets").split("\0");
if (assetEntries.some(entry => /^(120000|160000) /.test(entry))) {
  throw new Error("Atelier assets cannot contain symbolic links or submodules.");
}
if (process.argv[3] === "--preflight") process.exit(0);
const prototypes = JSON.parse(readFileSync("dist-atelier/atelier-works.json", "utf8"));
for (const path of files(base, "HEAD", "--", "works", "assets/gallery-previews")) {
  const id = path.match(/^works\/([^/]+)\//)?.[1] ?? path.match(/^assets\/gallery-previews\/([^/]+)\.jpg$/)?.[1];
  if (!id || !Object.hasOwn(prototypes, id)) throw new Error(`Missing Atelier record for changed path: ${path}`);
}
for (const [id, record] of Object.entries(prototypes)) {
  git("merge-base", "--is-ancestor", record.revision, "HEAD");
  const path = `works/${id}`;
  const changed = files(record.revision, "HEAD", "--", path, `assets/gallery-previews/${id}.jpg`)
    .filter(name => name !== `${path}/atelier.json`);
  if (changed.length) throw new Error(`The recorded revision of ${id} differs from the deployed work: ${changed.join(", ")}`);
}
