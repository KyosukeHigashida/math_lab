import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { groupExhibitions } from "./exhibitions.mjs";

const works = readdirSync("works", { withFileTypes: true })
  .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();

for (const gallery of ["archive.html", "exhibition-compare.html"]) {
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
  checkNavigation(html, route, "../../archive.html#works");
}
for (const { id, exhibition, artDirection } of metadata) {
  const route = join("dist", "works", id, "index.html");
  const html = readFileSync(route, "utf8");
  const parent = exhibition ? `exhibitions/${exhibition.id}/` : "archive.html#works";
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

const logo = readFileSync("assets/quivarium.svg", "utf8");
const entrance = readFileSync("dist/index.html", "utf8");
assert(entrance.includes(logo), "Missing inline entrance logo");
assert(entrance.includes("<canvas") && entrance.includes("ボイドモデル"));
assert(!/流れを変える|一時停止|<title>曲水/.test(entrance));
for (const route of ["permanent.html", "archive.html"]) assert(entrance.includes('href="' + route + '"'));
const source = readFileSync("entrance/kyokusui.html", "utf8");
assert(readFileSync("dist/kyokusui.html", "utf8").endsWith(source.slice(source.indexOf("<style>"))));
assert(!existsSync("dist/atelier") && !existsSync("dist/.atelier"));
const selection = readFileSync("dist/permanent.html", "utf8");
const ids = [...selection.matchAll(/href="works\/([^/"]+)\/\?from=permanent"/g)].map(match => match[1]);
assert(ids.length > 0 && ids.length === new Set(ids).size);
for (const id of ids) assert(works.includes(id));

const pages = readdirSync("dist", { recursive: true }).filter(path => path.endsWith(".html"));
const base = "https://quivarium.com/";
const listed = [];
const missing = readFileSync("dist/404.html", "utf8");
for (const url of ["/", "/archive.html#works", "/permanent.html", "/assets/lab.css"])
  assert(missing.includes(`href="${url}"`), `404 needs root-relative ${url}`);
for (const path of pages) {
  const html = readFileSync(join("dist", path), "utf8");
  if (path !== "index.html" && path !== "kyokusui.html") {
    const src = html.match(/class="wordmark"[^>]*><img src="data:image\/svg\+xml,([^"]+)"/)?.[1];
    assert(src && decodeURIComponent(src) === logo, path + " missing inline Quivarium logo");
  }
  const url = base + path.replace(/(^|\/)index\.html$/, "$1");
  const hidden = ["404.html", "kyokusui.html", "exhibition-compare.html"].includes(path) || path.endsWith("/compare/index.html");
  if (hidden) assert(html.includes('<meta name="robots" content="noindex">'), path);
  else {
    assert(html.includes(`<link rel="canonical" href="${url}">`), path);
    assert(!html.includes('content="noindex"'), path);
    listed.push(url);
  }
  const image = html.match(/property="og:image" content="([^"]+)"/)?.[1];
  assert(image?.startsWith(base), path);
  const asset = image.slice(base.length);
  assert(existsSync(join("dist", asset)), path + " missing share image");
  const slug = path.match(/^works\/([^/]+)\/index\.html$/)?.[1];
  if (slug) {
    const dir = "works/" + slug + "/";
    const name = ["share.jpg", "preview.png"].find(file => existsSync(dir + file));
    if (name) assert.equal(asset, dir + name);
    const work = metadata.find(w => w.id === slug);
    if (!work.status) assert(!html.includes("<dt>制作状況</dt>"), slug);
    if (!work.authorReview) assert(!html.includes("<dt>著者による鑑賞・評価</dt>"), slug);
  }
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  assert(title?.endsWith("Quivarium"), path);
  for (const tag of [
    'property="og:site_name" content="Quivarium"',
    `property="og:url" content="${url}"`,
    `property="og:title" content="${title}"`,
    `name="twitter:title" content="${title}"`,
    `property="og:image" content="${image}"`,
    `name="twitter:image" content="${image}"`,
  ]) assert(html.includes(tag), path + " missing " + tag);
}
assert(existsSync("dist/assets/quivarium-icon.png"));
const png = readFileSync("dist/assets/quivarium-share.png");
assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
console.log(`PASS Quivarium link previews: ${pages.length} pages`);
const xml = readFileSync("dist/sitemap.xml", "utf8");
assert.deepEqual([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]), listed.sort());
assert.equal(readFileSync("dist/robots.txt", "utf8").trim(), "Sitemap: " + base + "sitemap.xml");
console.log("PASS sitemap:", listed.length, "public URLs");
