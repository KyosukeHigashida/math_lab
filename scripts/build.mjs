import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { permanent } from "./permanent.mjs";
import { exhibitions, groupExhibitions } from "./exhibitions.mjs";
import { slugPattern, workSlugs } from "./work-scope.mjs";
import { normalizeWorkMetadata, validateWorkReading, STATUS, AI, AUTHOR } from "./work-metadata.mjs";
import { concepts, selectedTheme, themes, validateArtDirection } from "./art-direction.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const atelier = process.argv.length === 3 && process.argv[2] === "--atelier";
const workspace = atelier ? join(root, ".atelier") : root;
const worksDir = join(workspace, "works");
if (atelier) mkdirSync(worksDir, { recursive: true });
const catalog = atelier ? "index.html" : "archive.html";
const catalogTitle = atelier ? "アトリエ" : "収蔵庫";

const args = process.argv.slice(2);
const scoped = !atelier && args.length > 0;
if (scoped && args[0] !== "--works") throw new Error("Expected --works followed by work slugs.");
const ids = scoped ? workSlugs(args.slice(1)) : [];
const output = scoped ? process.env.MATH_LAB_SCOPED_DIST : join(workspace, "dist");
if (!output) throw new Error("Run a scoped build through npm run check:work.");

const theme = process.env.MATH_LAB_THEME ?? selectedTheme;
if (!themes.has(theme)) throw new Error("Unknown gallery theme: " + theme);
const referenceTheme = theme === "salon" ? "legacy" : "salon";
const assetsDir = join(root, "assets");
const previewsDir = join(assetsDir, "gallery-previews");
const requiredFiles = ["model.js", "view.js", "style.css"];
const byText = (a, b) => a.localeCompare(b, "ja");
const escape = (value) => value.replace(/[&<>"']/g, (char) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

const tours = [
  { id: "fibonacci", title: "二つを足すと何が育つ？", tag: "フィボナッチをたどる", works: {
    "fibonacci-recurrence": "二本の棒の長さを足して、次の一本を作る",
    "fibonacci-square-sum": "正方形を一枚ずつ添えて長方形を作る",
  } },
  { id: "moves", title: "一手ずつ、どこまで行ける？", tag: "パズルの一手を比べる", works: {
    "hanoi": "円盤を一枚動かして、配置の地図をたどる",
    "domino-tiling-space": "ドミノの組み替えを配置の地図でたどる",
    "sliding-puzzle-invariant": "一手で変わるものと、変わらないものを探す",
  } },
];
const tourFor = id => tours.find(tour => Object.hasOwn(tour.works, id));

function loadWork({ name: id }) {
  const dir = join(worksDir, id);
  if (!slugPattern.test(id))
    throw Error(`作品ディレクトリ名が不正です: ${id}`);
  const metadata = JSON.parse(readFileSync(join(dir, "work.json"), "utf8"));
  const work = normalizeWorkMetadata(metadata, id);
  validateWorkReading(work, id);
  validateArtDirection(work.artDirection, id);
  if (work.exhibition !== undefined && (!exhibitions.has(work.exhibition?.id)
    || !Number.isSafeInteger(work.exhibition.order) || work.exhibition.order < 1))
    throw Error(`作品の展示メタデータが不正です: ${id}`);
  for (const file of requiredFiles)
    readFileSync(join(dir, file));
  return {
    ...work, id, dir, tone: work.tone ?? "sage",
    preview: existsSync(join(dir, "preview.png")),
    share: existsSync(join(dir, "share.jpg")),
    galleryPreview: !atelier && !scoped && existsSync(join(previewsDir, id + ".jpg")),
  };
}

const logo = readFileSync(join(root, "assets", "quivarium.svg"), "utf8");
const logoSrc = `data:image/svg+xml,${encodeURIComponent(logo)}`;

function page({ title, description, prefix = "", extraHead = "", content, exhibition = theme,
  catalogHref = `${prefix}${catalog}#works`, catalogLabel = catalogTitle }) {
  return `<!doctype html>
<html lang="ja" data-theme="${exhibition}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escape(description)}">
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="${prefix}assets/lab.css">
  <link rel="stylesheet" href="${prefix}assets/themes/${exhibition}.css">
  ${extraHead}
  <title>${escape(title)}</title>
</head>
<body>
  <header class="site-header wrap">
    <a class="wordmark" href="${prefix || "./"}"><img src="${logoSrc}" width="165" height="40" alt="Quivarium"></a>
    <a data-catalog-link href="${catalogHref}">${catalogLabel}</a>
  </header>
  ${content}
</body>
</html>
`;
}

function workGallery(work, prefix) {
  const id = work.exhibition?.id;
  return id
    ? { href: `${prefix}exhibitions/${id}/`, title: exhibitions.get(id).title, label: "展示作品一覧" }
    : { href: `${prefix}${catalog}#works`, title: catalogTitle, label: catalogTitle };
}

function backLink(href, title) {
  return `<a class="back" href="${href}">← ${escape(title)}に戻る</a>`;
}

function exhibitionTitle(title) {
  return escape(title).replace(/（([A-Za-z ]+)）$/, ' <small lang="en">$1</small>');
}

function card(work, prefix = "", grouped = false) {
  const href = `${prefix}works/${work.id}/`;
  const searchable = [work.title, work.description, work.field, exhibitions.get(work.exhibition?.id)?.title, ...work.tags, ...work.prerequisites].join(" ");
  const tour = tourFor(work.id);
  return `<li${grouped ? ` data-exhibition-member="${work.exhibition.id}" hidden` : ""} data-tour="${tour?.id ?? ""}" data-field="${escape(work.field)}" data-status="${work.status}" data-tags="${escape(JSON.stringify(work.tags))}" data-search="${escape(searchable)}">
    <a class="work-card" href="${href}">
      ${cardPreview(work, prefix)}
      <div class="work-caption">
        <h3>${escape(work.title)}</h3>
        <p class="work-question">${escape(work.description)}</p>
        <span class="card-arrow" aria-hidden="true">→</span>
      </div>
    </a>
  </li>`;
}

function cardPreview(work, prefix) {
  const source = work.galleryPreview ? `${prefix}assets/gallery-previews/${work.id}.jpg`
    : work.preview ? `${prefix}works/${work.id}/preview.png` : "";
  return `<div class="preview ${work.tone}" aria-hidden="true">${source ? `<img src="${source}" alt="" width="640" height="400">` : ""}</div>`;
}

function exhibitionCard(group) {
  const representative = group.members.find(work => work.id === group.representative) ?? group.members[0];
  return `<li data-exhibition-card="${group.id}">
    <a class="work-card exhibition-card" href="exhibitions/${group.id}/">
      ${cardPreview(representative, "")}
      <div class="work-caption"><h3><span class="series-count">連作　${group.members.length}作品</span>${exhibitionTitle(group.title)}</h3>
        <p class="work-question">${escape(group.question)}</p><span class="card-arrow" aria-hidden="true">→</span>
      </div>
    </a>
  </li>`;
}

function exhibitionPage(group) {
  return page({
    title: `${group.title} | Quivarium`, description: group.description, prefix: "../../",
    content: `<main class="wrap gallery exhibition-page">
      ${backLink("../../" + catalog + "#works", catalogTitle)}
      <section class="intro"><h1>${exhibitionTitle(group.title)}</h1><p>${escape(group.description)}</p></section>
      <section id="works" aria-label="展示作品"><ol class="work-grid">${group.members.map(work => card(work, "../../")).join("\n")}</ol></section>
    </main>`,
  });
}

function gallery({ works, groups }, exhibition = theme) {
  const overview = atelier ? "制作中の作品を、この端末で試すための場所です。" : `全${works.length}作品。気になる絵や問いからどうぞ。`;
  const fields = [...new Set(works.map(({ field }) => field))].sort(byText);
  const tags = [...new Set(works.flatMap(work => work.tags))].sort(byText);
  const filters = fields.map((field) =>
    `<a href="?field=${encodeURIComponent(field)}#works" data-filter="${escape(field)}">${escape(field)}</a>`);
  return page({
    title: catalogTitle + " | Quivarium", description: overview, exhibition,
    catalogHref: atelier ? "#works" : "permanent.html", catalogLabel: atelier ? "ローカル限定" : "常設展",
    extraHead: '<script src="assets/gallery.js" defer></script>',
    content: `<main class="wrap gallery">
  <section class="intro" aria-labelledby="title"><h1 id="title">${catalogTitle}</h1><p>${overview}</p></section>
  <section id="works" aria-labelledby="works-title">
    <div class="section-header">
      <h2 id="works-title">作品一覧</h2>
      <details class="catalog-filters">
        <summary>作品を検索・絞り込む</summary>
        <form class="catalog-controls" role="search" hidden>
          <label>作品を検索<input type="search" name="q" placeholder="作品名・展示名・キーワード" autocomplete="off"></label>
          <label>タグ<select name="tag"><option value="">すべてのタグ</option>${tags.map(tag => `<option value="${escape(tag)}">${escape(tag)}</option>`).join("")}</select></label>
          <label>制作状況<select name="status"><option value="">すべての状況</option>${Object.entries(STATUS).map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}</select></label>
          <button type="button" data-clear>絞り込みを解除</button>
        </form>
        <nav class="filters" aria-label="数学分野"><a href="${catalog}#works" data-filter="" aria-current="true">すべて</a>${filters.join("")}</nav>
        <p class="catalog-count" role="status" data-count></p>
      </details>
    </div>
    <nav class="gallery-tours" aria-label="問いから作品をたどる">
      ${tours.filter(tour => !atelier || works.some(work => Object.hasOwn(tour.works, work.id))).map(tour => `<a data-tour-filter="${tour.id}" href="?series=${tour.id}#works">${tour.title}</a>`).join("")}
      <a data-tour-filter="" href="${catalog}#works" hidden>すべての問いに戻る</a>
    </nav>
    <p data-empty hidden>該当する作品がありません。キーワードを短くするか、絞り込みを解除してください。</p>
    <ul class="work-grid">${groups.map(exhibitionCard).join("\n")}${works.map(work => card(work, "", Boolean(work.exhibition))).join("\n")}</ul>
    ${works.length ? "" : "<p>作品の準備中です。</p>"}
  </section></main>`,
  });
}

function permanentGallery({ workById }) {
  const cards = permanent.map(([id, question], i) => {
    const work = workById.get(id);
    if (!work) throw Error("常設作品が見つかりません: " + id);
    return `<li><a href="works/${id}/?from=permanent">
      <span class="folio">${String(i + 1).padStart(2, "0")} <span aria-hidden="true">↗</span></span>
      ${cardPreview(work, "")}
      <h2>${escape(work.title)}</h2><p>${escape(question)}</p>
    </a></li>`;
  });
  return page({ title: "常設展 | Quivarium", description: "十の問いから数学に触れる。",
    extraHead: '<link rel="stylesheet" href="assets/permanent.css"><script defer src="assets/permanent-flow.js"></script>',
    content: `<canvas id="kyokusui" aria-hidden="true"></canvas>
    <main class="wrap gallery selection">
      <div class="intro"><h1>常設展</h1><small lang="en">PERMANENT</small></div>
      <ol>${cards.join("")}</ol>
    </main>` });
}

function assessmentDetail(record) {
  return [record.date, record.revision ? `対象コミット ${record.revision}` : "", record.note]
    .filter(Boolean).map(value => ` / ${escape(value)}`).join("");
}

function relatedWorks(work, { workById, groupById }) {
  const tour = tourFor(work.id);
  const group = groupById.get(work.exhibition?.id);
  const exhibited = group?.members ?? [];
  const touring = [...Object.entries(tour?.works ?? {}), ...exhibited.map(member => [member.id, ""])];
  const connection = work.relatedWorks ?? [];
  const choices = new Map([...touring, ...connection.filter(id => !tour || !Object.hasOwn(tour.works, id))
    .map(id => [id, ""])]);
  const items = [...choices].flatMap(([id, action]) => {
    const next = workById.get(id);
    if (!next || next.id === work.id) return [];
    return [`<li><a href="../${id}/">${escape(next.title)}</a>${action ? `<span>${escape(action)}</span>` : ""}</li>`];
  });
  return items.length || group ? `<nav class="related-works" aria-label="${tour?.tag ?? "関連作品"}">
    <h2>${tour?.title ?? "関連作品"}</h2>${group ? `<p><a href="../../exhibitions/${work.exhibition.id}/">${escape(group.title)}</a></p>` : ""}${items.length ? `<ul>${items.join("")}</ul>` : ""}</nav>` : "";
}

function workReading(work) {
  const interpretation = `<section class="work-interpretation" aria-labelledby="work-interpretation"><h2 id="work-interpretation">解題</h2>
      ${work.interpretation.map(text => `<p>${escape(text)}</p>`).join("")}</section>`;
  const background = `<details class="work-background"><summary>数学的な背景</summary>
      ${work.mathematicalBackground.map(section => `<section><h2>${escape(section.heading)}</h2>
        ${section.paragraphs.map(block => typeof block === "string" ? `<p>${escape(block)}</p>`
          : `<div class="work-formula" data-tex="${escape(block.tex)}" data-display="true"></div>`).join("")}
      </section>`).join("")}</details>`;
  return interpretation + background;
}

function workRoot(work) {
  const art = work.artDirection;
  const artwork = art?.artworks?.find(item => item.id === art.adopted);
  const concept = artwork?.concept ?? art?.concept;
  return `<div data-example="${work.id}"${concept ? ` data-art-concept="${concept}"` : ""}${artwork ? ` data-artwork="${artwork.id}"` : ""}
    aria-label="${escape(work.title)}の操作領域"></div>`;
}

function workHead(relative, prefix) {
  return `<link rel="stylesheet" href="${prefix}assets/art-tokens.css">
    <link rel="stylesheet" href="${relative}style.css"><script src="${prefix}assets/math.js" defer></script>`;
}

function mountWork(relative, prefix, work) {
  const report = "https://github.com/KyosukeHigashida/math_lab/issues/new?title=" +
    encodeURIComponent(work.title + "が表示されません");
  return `<p id="work-loading" role="status" hidden>作品を読み込んでいます…</p>
      <div id="work-error" role="alert" hidden>
        <p>作品を読み込めませんでした。通信環境を確認して、もう一度お試しください。</p>
        <nav aria-label="作品が開かないとき">
          <button type="button">再読み込み</button>
          <a href="${prefix}${catalog}#works">${catalogTitle}に戻る</a>
          ${atelier ? "" : `<a href="${report}">不具合を報告する（GitHub）</a>`}
        </nav>
      </div>
      <script type="module">
        const loading = document.getElementById("work-loading");
        const timer = setTimeout(() => { loading.hidden = false; }, 1200);
        const root = document.querySelector("[data-example]");
        try {
          const { mount } = await import("${relative}view.js");
          await mount(root);
        } catch (error) {
          root.hidden = true;
          const notice = document.getElementById("work-error");
          notice.querySelector("button").addEventListener("click", () => location.reload());
          notice.hidden = false;
          console.error(error);
        } finally {
          clearTimeout(timer);
          loading.hidden = true;
        }
      </script>`;
}

function workInfo(work) {
  const records = [
    work.status !== "unspecified" && `<dt>制作状況</dt><dd>${STATUS[work.status]}</dd>`,
    work.aiValidation.status !== "unverified" && `<dt>AIによる検証記録</dt><dd>${AI[work.aiValidation.status]}${assessmentDetail(work.aiValidation)}</dd>`,
    work.authorReview.status !== "unreviewed" && `<dt>著者による鑑賞・評価</dt><dd>${AUTHOR[work.authorReview.status]}${assessmentDetail(work.authorReview)}</dd>`,
  ].filter(Boolean);
  return `<details class="work-info"><summary>作品情報</summary>
        <dl><dt>タグ</dt><dd>${work.tags.map(escape).join(" · ") || "未記載"}</dd>
        <dt>前提知識</dt><dd>${work.prerequisites.map(escape).join(" · ") || "未記載"}</dd></dl>
        ${work.artDirection?.artworks ? '<p><a href="compare/">アートワークを比較する</a></p>' : ""}
        ${records.length ? `<details class="production-record"><summary>制作・検証の記録</summary><dl>${records.join("")}</dl></details>` : ""}
      </details>`;
}

function artComparison(work) {
  const art = work.artDirection;
  const gallery = workGallery(work, "../../../");
  const options = art.artworks.map(item =>
    `<option value="${item.id}" data-concept="${item.concept ?? art.concept}"${item.id === art.adopted ? " selected" : ""}>${escape(item.title)}</option>`);
  return page({
    title: `${work.title} · 表現比較 | Quivarium`, description: work.description, prefix: "../../../",
    catalogHref: gallery.href, catalogLabel: gallery.label,
    extraHead: workHead("../", "../../../") + '<script src="../../../assets/art-compare.js" defer></script>',
    content: `<main class="wrap ind">
      ${backLink("../", work.title)}
      <h1 class="compare-title">表現比較</h1>
      <section class="art-comparison" data-art-comparison="${art.adopted}" aria-label="アートワークの比較">
        <fieldset disabled>
          <label>表現 <select>${options.join("")}</select></label>
          <button type="button" data-restore-art>公開版に戻す</button>
        </fieldset>
        <p>図を操作したあと、同じ状態で表現を切り替えられます。</p>
        <output class="art-comparison-current" aria-live="polite"></output>
      </section>
      ${workRoot(work)}
      ${mountWork("../", "../../../", work)}
      <details class="work-info">
        <summary>比較条件と各案の記録</summary>
        <p>${escape(art.rationale)}</p>
        ${art.artworks.map(item => `<section data-variant-note="${item.id}"${item.id === art.adopted ? "" : " hidden"}>
          <h2>${escape(item.title)}</h2>
          <p>${escape(item.note)}</p>
          <p>${concepts[item.concept ?? art.concept]} · ${item.id}</p>
          <p>比較元 <code>${item.baseline}</code></p>
        </section>`).join("")}
      </details>
    </main>`,
  });
}

function individual(work, index) {
  const gallery = workGallery(work, "../../");
  return page({
    title: `${work.title} | Quivarium`, description: work.description, prefix: "../../",
    catalogHref: gallery.href, catalogLabel: gallery.label,
    extraHead: workHead("./", "../../") + (!atelier && permanent.some(([id]) => work.id === id)
      ? '<script defer src="../../assets/permanent-return.js"></script>' : ""),
    content: `<main class="wrap ind">
      ${backLink(gallery.href, gallery.title)}
      <div class="work-heading"><p class="field">${escape(work.field)}</p>
      <h1>${escape(work.title)}</h1>
      <p class="work-introduction">${escape(work.introduction)}</p></div>
      <p class="work-action">${escape(work.action)}</p>
      ${workRoot(work)}
      ${mountWork("./", "../../", work)}
      ${workReading(work)}
      ${relatedWorks(work, index)}
      ${workInfo(work)}
      <noscript>作品の操作と数式の表示にはJavaScriptが必要です。</noscript>
    </main>`,
  });
}

// A scoped build needs the same navigation as the public page, but no other
// work's implementation. Exhibition membership lives in each sibling's work.json.
function navigationPeers(entries, selected) {
  const related = new Set(selected.flatMap(work => [
    ...Object.keys(tourFor(work.id)?.works ?? {}), ...work.relatedWorks,
  ]));
  const exhibitionsNeeded = new Set(selected.map(work => work.exhibition?.id).filter(Boolean));
  const peers = [];
  for (const { name: id } of entries) {
    if (ids.includes(id) || (!exhibitionsNeeded.size && !related.has(id))) continue;
    if (!slugPattern.test(id)) continue;
    let metadata;
    try {
      metadata = JSON.parse(readFileSync(join(worksDir, id, "work.json"), "utf8"));
    } catch (error) {
      // An unrelated, unfinished directory must not block a single-work check.
      // Explicit links and full builds still report invalid metadata as errors.
      if (related.has(id) || !(error instanceof SyntaxError || error.code === "ENOENT")) throw error;
      console.warn("Skipping unreadable navigation metadata: " + id);
      continue;
    }
    if (related.has(id) || exhibitionsNeeded.has(metadata?.exhibition?.id))
      peers.push({ id, title: metadata.title.trim(), exhibition: metadata.exhibition });
  }
  return peers;
}

const entries = readdirSync(worksDir, { withFileTypes: true }).filter(entry => entry.isDirectory());
const selected = entries.filter(entry => !scoped || ids.includes(entry.name))
  .map(loadWork).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
const works = scoped ? [...selected, ...navigationPeers(entries, selected)] : selected;
const groups = groupExhibitions(works);
const index = {
  works, groups,
  workById: new Map(works.map(work => [work.id, work])),
  groupById: new Map(groups.map(group => [group.id, group])),
};
const temp = mkdtempSync(join(dirname(output), ".build-"));
const publicRoot = "https://quivarium.com/";
const sitemap = [];
function writePage(file, html, { work, listed = true } = {}) {
  if (!atelier) {
    const route = relative(temp, file).split(sep).join("/").replace(/(^|\/)index\.html$/, "$1");
    const url = new URL(route, publicRoot);
    // Reuse the HTML-escaped values so cards and browser titles stay in sync.
    const [, title] = html.match(/<title>([^<]+)<\/title>/);
    const [, description] = html.match(/<meta name="description" content="([^"]+)">/);
    const asset = work?.share ? "share.jpg" : work?.preview ? "preview.png" : null;
    const image = publicRoot + (asset ? `works/${work.id}/${asset}` : "assets/quivarium-share.png");
    const alt = asset ? escape(work.title) + "の図" : "Quivarium（クイバリウム）";
    if (listed) sitemap.push(url.href);
    const icon = route === "404.html" ? "/assets/quivarium-icon.png" : relative(dirname(file), join(temp, "assets", "quivarium-icon.png")).split(sep).join("/");
    const metadata = `<script>
    if (location.protocol === "http:" && ["quivarium.com", "www.quivarium.com"].includes(location.hostname))
      location.replace("https://quivarium.com" + location.pathname + location.search + location.hash);
  </script>
  ${listed ? `<link rel="canonical" href="${url}">` : '<meta name="robots" content="noindex">'}
  <meta name="application-name" content="Quivarium">
  <meta name="apple-mobile-web-app-title" content="Quivarium">
  <link rel="icon" type="image/png" href="${icon}">
  <link rel="apple-touch-icon" href="${icon}">
  <meta property="og:site_name" content="Quivarium">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ja_JP">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${image}">
  <meta property="og:image:type" content="${work?.share ? 'image/jpeg' : 'image/png'}">
  ${asset === "preview.png" ? "" : `<meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">`}
  <meta property="og:image:alt" content="${alt}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${image}">
  <meta name="twitter:image:alt" content="${alt}">`;
    html = html.replace('<link rel="icon" href="data:,">', () => metadata);
  }
  writeFileSync(file, html);
}

try {
  // Gallery images belong to the public works that actually use them.
  cpSync(assetsDir, join(temp, "assets"), { recursive: true, filter: source => source !== previewsDir });
  for (const work of selected) {
    if (work.galleryPreview) {
      const dir = join(temp, "assets", "gallery-previews");
      mkdirSync(dir, { recursive: true });
      copyFileSync(join(previewsDir, work.id + ".jpg"), join(dir, work.id + ".jpg"));
    }
    const dest = join(temp, "works", work.id);
    mkdirSync(dest, { recursive: true });
    for (const file of [...requiredFiles, ...(work.preview ? ["preview.png"] : [])])
      copyFileSync(join(work.dir, file), join(dest, file));
    if (work.share) copyFileSync(join(work.dir, "share.jpg"), join(dest, "share.jpg"));
    const extra = join(work.dir, "media");
    if (existsSync(extra)) cpSync(extra, join(dest, "media"), { recursive: true });
    writePage(join(dest, "index.html"), individual(work, index), { work });
    if (work.artDirection?.artworks) {
      mkdirSync(join(dest, "compare"));
      writePage(join(dest, "compare", "index.html"), artComparison(work), { work, listed: false });
    }
  }
  if (!scoped) {
    for (const group of groups) {
      const destination = join(temp, "exhibitions", group.id);
      mkdirSync(destination, { recursive: true });
      writePage(join(destination, "index.html"), exhibitionPage(group), {
        work: group.members.find(member => member.id === group.representative) ?? group.members[0],
      });
    }
    writePage(join(temp, catalog), gallery(index));
    if (!atelier) {
      const entrance = readFileSync(join(root, "entrance", "index.html"), "utf8");
      writePage(join(temp, "index.html"), entrance.replace("<!-- quivarium -->", logo));
      writePage(join(temp, "kyokusui.html"), readFileSync(join(root, "entrance", "kyokusui.html"), "utf8"), { listed: false });
      writePage(join(temp, "permanent.html"), permanentGallery(index));
    }
    if (!atelier) {
      writePage(join(temp, "exhibition-compare.html"), gallery(index, referenceTheme), { listed: false });
      writePage(join(temp, "404.html"), page({
        title: "ページが見つかりません | Quivarium", description: "常設展や収蔵庫から作品を探せます。",
        prefix: "/", catalogHref: "/archive.html#works",
        content: `<main class="wrap missing-page">
          <p class="field">404</p><h1>ページが見つかりません</h1>
          <p>作品の場所が変わったか、展示が終了した可能性があります。</p>
          <nav aria-label="展示へ"><a href="/permanent.html">常設展を見る</a><a href="/archive.html#works">収蔵庫で探す</a></nav>
        </main>`,
      }), { listed: false });
      writeFileSync(join(temp, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/">
${sitemap.sort().map(url => `  <url><loc>${url}</loc></url>`).join("\n")}
</urlset>
`);
      writeFileSync(join(temp, "robots.txt"), `Sitemap: ${publicRoot}sitemap.xml\n`);
    }
  }
  writeFileSync(join(temp, ".nojekyll"), "");
  if (!scoped) rmSync(output, { recursive: true, force: true });
  renameSync(temp, output);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
console.log(`Built ${selected.length} works (${theme})${scoped ? `: ${ids.join(", ")}` : atelier ? " in .atelier/dist/" : " in dist/"}`);
const legacyWorks = selected.filter(work => !work.artDirection);
if (legacyWorks.length) console.log(`Art direction pending (${legacyWorks.length}): ${legacyWorks.map(work => work.id).join(", ")}`);
