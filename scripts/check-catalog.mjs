import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { groupExhibitions } from "./exhibitions.mjs";

const works = readdirSync("works", { withFileTypes: true })
  .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();

for (const gallery of ["index.html", "exhibition-compare.html"]) {
  const html = readFileSync(join("dist", gallery), "utf8");
  const cards = [...html.matchAll(/class="work-card" href="works\/([^/"]+)\/"/g)]
    .map(([, id]) => id).sort();
  assert.deepEqual(cards, works, `Gallery membership: ${gallery}`);
}
function checkNavigation(html, route, back, catalog = back) {
  assert.deepEqual([...html.matchAll(/<a class="back" href="([^"]*)">/g)].map(match => match[1]),
    [back], `Back link: ${route}`);
  assert.deepEqual([...html.matchAll(/<a data-catalog-link href="([^"]*)">/g)].map(match => match[1]),
    [catalog], `Catalog link: ${route}`);
}

const metadata = works.map(id => ({ ...JSON.parse(readFileSync(join("works", id, "work.json"), "utf8")), id }));
const groups = groupExhibitions(metadata);
for (const group of groups) {
  const route = join("dist", "exhibitions", group.id, "index.html");
  const html = readFileSync(route, "utf8");
  const actual = [...html.matchAll(/class="work-card" href="\.\.\/\.\.\/works\/([^/"]+)\/"/g)].map(([, id]) => id);
  assert.deepEqual(actual, group.members.map(work => work.id), `Exhibition membership and order: ${group.id}`);
  checkNavigation(html, route, "../../#works");
}
for (const { id, exhibition, artDirection } of metadata) {
  const route = join("dist", "works", id, "index.html");
  const html = readFileSync(route, "utf8");
  const parent = exhibition ? `exhibitions/${exhibition.id}/` : "#works";
  if (exhibition) assert(existsSync(join("dist", parent, "index.html")), `Missing exhibition: ${id} → ${parent}`);
  checkNavigation(html, route, `../../${parent}`);
  if (artDirection?.artworks) {
    const comparison = join("dist", "works", id, "compare", "index.html");
    checkNavigation(readFileSync(comparison, "utf8"), comparison, "../", `../../../${parent}`);
  }
  const related = html.match(/<nav class="related-works"[\s\S]*?<\/nav>/)?.[0] ?? "";
  for (const [, target] of related.matchAll(/href="\.\.\/([^/"]+)\/"/g)) {
    assert(works.includes(target) && existsSync(join("dist", "works", target, "index.html")),
      `Broken related work link: ${id} → ${target}`);
  }
}
console.log(`PASS catalog: ${works.length} works, ${groups.length} exhibitions, and their navigation and related links`);
