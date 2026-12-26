import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { exhibitions } from "../scripts/exhibitions.mjs";
import { permanent } from "../scripts/permanent.mjs";

// Run the real CLI on a disposable catalog. Never touch an author's .atelier or dist.
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "gallery-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(new URL("../scripts/", import.meta.url), join(root, "scripts"), { recursive: true });
  function put(file, value = "") {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), value);
  }
  function add(id, metadata = {}, prefix = "") {
    const dir = prefix + "works/" + id + "/";
    put(dir + "work.json", JSON.stringify({
      title: id, date: "2026-12-01", description: "概要", field: "分野", action: "操作",
      introduction: "導入", interpretation: ["解題"],
      mathematicalBackground: [{ heading: "背景", paragraphs: ["説明"] }], ...metadata,
    }));
    for (const file of ["model.js", "view.js", "style.css", "preview.png"]) put(dir + file);
  }
  put("assets/quivarium.svg", "<svg/>");
  put("assets/gallery-previews/one.jpg");
  put("assets/gallery-previews/obsolete.jpg");
  for (const page of ["index", "kyokusui"])
    put("entrance/" + page + ".html", '<title>Quivarium</title><meta name="description" content="入口">');
  for (const [id] of permanent) add(id);
  const id = exhibitions.keys().next().value;
  add("one", { exhibition: { id, order: 2 } });
  add("two", { exhibition: { id, order: 1 } });
  add("one", {}, ".atelier/");
  function build(...args) {
    execFileSync(process.execPath, ["scripts/build.mjs", ...args], {
      cwd: root, stdio: "pipe", env: { ...process.env, QUIVARIUM_SCOPED_DIST: join(root, "partial") },
    });
  }
  return { build, root, read: path => readFileSync(join(root, path), "utf8") };
}

test("単体でも同じ展示への導線を保ち、選んだ作品だけを出力する", t => {
  const { build, root, read } = fixture(t);
  build();
  mkdirSync(join(root, "works", "unfinished"));
  rmSync(join(root, "works", "two", "model.js"));
  build("--works", "one");
  const page = read("dist/works/one/index.html");
  assert.match(page, /href="\.\.\/two\/"/);
  assert.equal(read("partial/works/one/index.html"), page);
  assert.deepEqual(readdirSync(join(root, "partial/works")), ["one"]);
  assert(!existsSync(join(root, "partial/exhibitions")));
  assert(!existsSync(join(root, "partial/assets/gallery-previews")));
});

test("公開用の一覧画像は現存する作品に限定し、同名の下書きには使わない", t => {
  const { build, root, read } = fixture(t);
  build();
  build("--atelier");
  assert.match(read("dist/archive.html"), /src="assets\/gallery-previews\/one\.jpg"/);
  assert.match(read(".atelier/dist/index.html"), /src="works\/one\/preview\.png"/);
  assert(!existsSync(join(root, ".atelier/dist/assets/gallery-previews")));
  assert.deepEqual(readdirSync(join(root, "dist/assets/gallery-previews")), ["one.jpg"]);
});

test("単体検証が対象作品の仕様参照切れをブラウザ起動前に検出する", t => {
  const { root } = fixture(t);
  writeFileSync(join(root, "works/one/work.json"), JSON.stringify({ specification: "missing.md" }));
  assert.throws(() => execFileSync(process.execPath, ["scripts/check-work.mjs", "one"], {
    cwd: root, stdio: "pipe", env: { ...process.env, GITHUB_STEP_SUMMARY: "" },
  }), /one: missing\.md/);
});
