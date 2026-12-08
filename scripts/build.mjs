import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const worksDir = join(root, "works");
const output = join(root, "dist");
import { normalizeWorkMetadata, validateWorkReading, STATUS, AI, AUTHOR } from "./work-metadata.mjs";
import { readingMigration } from "./reading-migration.mjs";

const requiredFiles = ["model.js", "view.js", "style.css"];
const byText = (a, b) => a.localeCompare(b, "ja");
const escape = (value) => value.replace(/[&<>"']/g, (char) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

const tours = [
  { id: "fibonacci", title: "二つを足すと何が育つ？", tag: "フィボナッチをたどる", works: {
    "fibonacci-recurrence": "二本の棒を足して次の長さを作る",
    "fibonacci-square-sum": "辺を足すたびに長方形を育てる",
    "fibonacci-tilings": "先頭を外して敷き詰めの数を数える",
  } },
  { id: "moves", title: "一手でどこまで行ける？", tag: "パズルの一手を比べる", works: {
    "hanoi": "円盤の一手を配置の地図でたどる",
    "domino-tiling-space": "ドミノの組み替えを配置の地図でたどる",
    "sliding-puzzle-invariant": "一手で変わる並びと残る偶奇を追う",
  } },
];
const tourFor = id => tours.find(tour => Object.hasOwn(tour.works, id));

function loadWork({ name: id }) {
  const dir = join(worksDir, id);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))
    throw Error(`作品ディレクトリ名が不正です: ${id}`);
  const work = normalizeWorkMetadata(JSON.parse(readFileSync(join(dir, "work.json"), "utf8")), id);
  const missingReading = validateWorkReading(work, id, { allowMissing: readingMigration.has(id) });
  for (const file of requiredFiles)
    readFileSync(join(dir, file));
  return {
    ...work, id, dir, missingReading, tone: work.tone ?? "sage",
    preview: existsSync(join(dir, "preview.png")),
  };
}

function page({ title, description, prefix = "", extraHead = "", content }) {
  return `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escape(description)}">
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="${prefix}assets/lab.css">
  ${extraHead}
  <title>${escape(title)}</title>
</head>
<body>
  <header class="site-header wrap">
    <a class="wordmark" href="${prefix || "./"}"><span aria-hidden="true"></span>math_lab</a>
    <a href="${prefix || "./"}#works">作品一覧</a>
  </header>
  ${content}
</body>
</html>
`;
}

function card(work) {
  const href = `works/${work.id}/`;
  const searchable = [work.title, work.description, work.field, ...work.tags, ...work.prerequisites].join(" ");
  const tour = tourFor(work.id);
  const customPreview = existsSync(join(root, "assets", "gallery-previews", work.id + ".jpg"));
  const previewSource = customPreview ? "assets/gallery-previews/" + work.id + ".jpg" : work.preview ? href + "preview.png" : "";
  return `<li data-tour="${tour?.id ?? ""}" data-field="${escape(work.field)}" data-status="${work.status}" data-tags="${escape(JSON.stringify(work.tags))}" data-search="${escape(searchable)}">
    <a class="work-card" href="${href}">
      <div class="preview ${work.tone}" aria-hidden="true">${previewSource ? `<img src="${previewSource}" alt="" width="640" height="400">` : ""}</div>
      <div class="work-caption">
        <h3>${escape(work.title)}</h3>
        <p class="work-question">${escape(work.description)}</p>
        <span class="card-arrow" aria-hidden="true">→</span>
      </div>
    </a>
  </li>`;
}

function gallery(works) {
  const overview = "図を動かしながら、数学の構造を眺める。ひとつずつ触って試せる、インタラクティブの作品集です。";
  const fields = [...new Set(works.map(({ field }) => field))].sort(byText);
  const tags = [...new Set(works.flatMap(work => work.tags))].sort(byText);
  const filters = fields.map((field) =>
    `<a href="?field=${encodeURIComponent(field)}#works" data-filter="${escape(field)}">${escape(field)}</a>`);
  return page({
    title: "数学実験室 | math_lab", description: overview,
    extraHead: '<script src="assets/gallery.js" defer></script>',
    content: `<main class="wrap">
  <section class="intro" aria-labelledby="title"><h1 id="title">数学実験室</h1><p>${overview}</p></section>
  <section id="works" aria-labelledby="works-title">
    <div class="section-header">
      <h2 id="works-title">作品一覧</h2>
      <details class="catalog-filters">
        <summary>作品を検索・絞り込む</summary>
        <nav class="filters" aria-label="数学分野"><a href="./#works" data-filter="" aria-current="true">すべて</a>${filters.join("")}</nav>
        <form class="catalog-controls" role="search" hidden>
          <label>作品を検索<input type="search" name="q" placeholder="題名・概念・前提知識" autocomplete="off"></label>
          <label>タグ<select name="tag"><option value="">すべてのタグ</option>${tags.map(tag => `<option value="${escape(tag)}">${escape(tag)}</option>`).join("")}</select></label>
          <label>制作状況<select name="status"><option value="">すべての状況</option>${Object.entries(STATUS).map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}</select></label>
          <button type="button" data-clear>絞り込みを解除</button>
        </form>
        <p class="catalog-count" role="status" data-count></p>
      </details>
    </div>
    <nav class="gallery-tours" aria-label="問いから作品をたどる">
      ${tours.map(tour => `<a data-tour-filter="${tour.id}" href="?series=${tour.id}#works">${tour.title}</a>`).join("")}
      <a data-tour-filter="" href="./#works" hidden>問いの絞り込みを外す</a>
    </nav>
    <p data-empty hidden>条件に合う作品はありません。絞り込みを変えてください。</p>
    <ul class="work-grid">${works.map(card).join("\n")}</ul>
    ${works.length ? "" : "<p>作品の準備中です。</p>"}
  </section></main>`,
  });
}

function assessmentDetail(record) {
  return [record.date, record.revision ? `対象コミット ${record.revision}` : "", record.note]
    .filter(Boolean).map(value => ` / ${escape(value)}`).join("");
}

function relatedWorks(work, works) {
  const tour = tourFor(work.id);
  if (!tour) return "";
  const choices = Object.entries(tour.works).flatMap(([id, action]) => {
    const next = works.find(item => item.id === id);
    if (!next || next.id === work.id) return [];
    return [`<li><a href="../${id}/">${escape(next.title)}</a><span>${escape(action)}</span></li>`];
  });
  return choices.length ? `<nav class="related-works" aria-label="${tour.tag}">
    <h2>${tour.title}</h2><ul>${choices.join("")}</ul></nav>` : "";
}

function workReading(work) {
  const interpretation = work.interpretation
    ? `<section class="work-interpretation" aria-labelledby="work-interpretation"><h2 id="work-interpretation">解題</h2>
      ${work.interpretation.map(text => `<p>${escape(text)}</p>`).join("")}</section>`
    : "";
  const background = work.mathematicalBackground
    ? `<details class="work-background"><summary>数学的な背景</summary>
      ${work.mathematicalBackground.map(section => `<section><h2>${escape(section.heading)}</h2>
        ${section.paragraphs.map(block => typeof block === "string" ? `<p>${escape(block)}</p>`
          : `<div class="work-formula" data-tex="${escape(block.tex)}" data-display="true"></div>`).join("")}
      </section>`).join("")}</details>`
    : "";
  return interpretation + background;
}

function individual(work, works) {
  return page({
    title: `${work.title} | math_lab`, description: work.description, prefix: "../../",
    extraHead: '<link rel="stylesheet" href="style.css"><script src="../../assets/math.js" defer></script>',
    content: `<main class="wrap ind">
      <a class="back" href="../../#works">← ギャラリーに戻る</a>
      <div class="work-heading"><p class="field">${escape(work.field)}</p>
      <h1>${escape(work.title)}</h1>
      ${work.introduction ? `<p class="work-introduction">${escape(work.introduction)}</p>` : `<p>${escape(work.action)}</p>`}</div>
      ${work.introduction ? `<p class="work-action">${escape(work.action)}</p>` : ""}
      <div data-example="${work.id}" aria-label="${escape(work.title)}の操作領域"></div>
      <p id="work-error" role="alert" hidden>作品を表示できませんでした。ページを再読み込みしてください。</p>
      ${workReading(work)}
      ${relatedWorks(work, works)}
      <details class="work-info"><summary>作品情報・検証と評価</summary>
        <dl><dt>制作状況</dt><dd>${STATUS[work.status]}（著者の承認とは別です）</dd>
        <dt>タグ</dt><dd>${work.tags.map(escape).join(" · ") || "未記載"}</dd>
        <dt>前提知識</dt><dd>${work.prerequisites.map(escape).join(" · ") || "未記載"}</dd>
        <dt>AIによる検証記録</dt><dd>${AI[work.aiValidation.status]}${assessmentDetail(work.aiValidation)}</dd>
        <dt>著者による鑑賞・評価</dt><dd>${AUTHOR[work.authorReview.status]}${assessmentDetail(work.authorReview)}</dd></dl>
        <p>記録はwork.jsonに明記されたものです。CI成功や制作完了から著者の評価を推測しません。未記録は未実施の断定ではありません。</p>
      </details>
      <noscript>作品の操作と数式の表示にはJavaScriptが必要です。</noscript>
      <script type="module">
        import { mount } from "./view.js";
        mount(document.querySelector("[data-example]")).catch((error) => {
          document.getElementById("work-error").hidden = false;
          console.error(error);
        });
      </script>
    </main>`,
  });
}

const works = readdirSync(worksDir, { withFileTypes: true }).filter((entry) => entry.isDirectory())
  .map(loadWork).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
const unconverted = works.filter(work => work.missingReading.length);
if (unconverted.length) console.warn(`鑑賞文章の移行待ち ${unconverted.length} 作品\n`
  + unconverted.map(work => `- ${work.id} (${work.missingReading.join(", ")})`).join("\n"));
const temp = mkdtempSync(join(root, ".build-"));
try {
  cpSync(join(root, "assets"), join(temp, "assets"), { recursive: true });
  for (const work of works) {
    const dest = join(temp, "works", work.id);
    mkdirSync(dest, { recursive: true });
    for (const file of [...requiredFiles, ...(work.preview ? ["preview.png"] : [])])
      copyFileSync(join(work.dir, file), join(dest, file));
    const extra = join(work.dir, "media");
    if (existsSync(extra)) cpSync(extra, join(dest, "media"), { recursive: true });
    writeFileSync(join(dest, "index.html"), individual(work, works));
  }
  writeFileSync(join(temp, "index.html"), gallery(works));
  writeFileSync(join(temp, ".nojekyll"), "");
  rmSync(output, { recursive: true, force: true });
  renameSync(temp, output);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
console.log(`Built ${works.length} works in dist/`);
