import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const works = readdirSync("works", { withFileTypes: true })
  .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();

for (const gallery of ["index.html", "exhibition-compare.html"]) {
  const html = readFileSync(join("dist", gallery), "utf8");
  const cards = [...html.matchAll(/class="work-card" href="works\/([^/"]+)\/"/g)]
    .map(([, id]) => id).sort();
  assert.deepEqual(cards, works, `Gallery membership: ${gallery}`);
}
for (const id of works) {
  const html = readFileSync(join("dist", "works", id, "index.html"), "utf8");
  const related = html.match(/<nav class="related-works"[\s\S]*?<\/nav>/)?.[0] ?? "";
  for (const [, target] of related.matchAll(/href="\.\.\/([^/"]+)\/"/g)) {
    assert(works.includes(target) && existsSync(join("dist", "works", target, "index.html")),
      `Broken related work link: ${id} → ${target}`);
  }
}
console.log(`PASS catalog: ${works.length} works and their related links`);
