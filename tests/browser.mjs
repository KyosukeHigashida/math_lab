import { checkPublicNavigation } from "./public-navigation.mjs";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, mkdir, readdir, readFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { chromium, firefox, webkit } from "playwright";
import { discoverScenarios, runScenario } from "../scripts/browser-scenarios.mjs";

import { installSampler, readScenarioTiming, summarizeInteraction, observeInteraction } from "./interaction-quality.mjs";
import { checkPlayback, observePlayback } from "./playback-observation.mjs";
import { checkWorkBackground } from "./work-background.mjs";
import { workSlugs } from "../scripts/work-scope.mjs";
import { exhibitions } from "../scripts/exhibitions.mjs";
import { permanent } from "../scripts/permanent.mjs";

const args = process.argv.slice(2);
const scoped = args.length > 0;
if (scoped && args[0] !== "--works") throw new Error("Expected --works followed by work slugs.");
const selected = scoped ? workSlugs(args.slice(1)) : [];
const dist = scoped ? process.env.QUIVARIUM_SCOPED_DIST : "dist";
if (!dist) throw new Error("Run scoped browser checks through npm run check:work.");

const temp = await mkdtemp(join(tmpdir(), "quivarium-browser-"));
const screenshots = process.env.SCREENSHOTS;
const engines = process.env.BROWSER === "firefox" ? [firefox] : [chromium];
const launcher = spawn("python3", ["-u", "-m", "http.server", "0", "--bind", "127.0.0.1", "--directory", temp]);
let context = "browser setup";
try {
  await symlink(resolve(dist), join(temp, "quivarium"), "dir");
  if (screenshots) await mkdir(screenshots, { recursive: true });
  const port = await new Promise((ready, fail) => {
    launcher.stdout.on("data", (chunk) => {
      const match = String(chunk).match(/port (\d+)/);
      if (match) ready(match[1]);
    });
    launcher.on("error", fail);
    launcher.on("exit", (code) => fail(Error(`HTTP server exited: ${code}`)));
  });
  launcher.stderr.resume();
  const base = `http://127.0.0.1:${port}/quivarium/`;
  const ids = scoped ? selected : (await readdir(join(dist, "works"), { withFileTypes: true }))
    .filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  const memberships = new Map(await Promise.all(ids.map(async id => {
    const work = JSON.parse(await readFile(join("works", id, "work.json"), "utf8"));
    return [id, work.exhibition?.id];
  })));
  const galleryURL = id => memberships.get(id) ? base + `exhibitions/${memberships.get(id)}/` : base + "archive.html#works";

  const scenarios = await discoverScenarios(resolve("works"), ids);
  console.log(`Discovered ${scenarios.size} work scenarios for ${ids.length} works`);
  for (const id of ids) if (!scenarios.has(id)) console.log(`SKIP ${id}: no browser.scenario.mjs; shared smoke checks still run`);

  // WebKit checks the release path only. Individual work suites run in both other engines.
  if (process.env.BROWSER === "webkit" && !scoped) {
    const browser = await webkit.launch();
    try {
      for (const width of [375, 390, 430, 768, 1360]) {
        context = `webkit ${width}px permanent gallery`;
        await checkPublicNavigation(browser, base, width);
        console.log("PASS", context);
      }
    } finally { await browser.close(); }
  } else for (const engine of engines) {
    const browser = await engine.launch(engine === chromium && process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH } : {});
    try {
      if (!scoped) {
        const fixture = await browser.newPage();
        try {
          await fixture.setContent(`<main style="width: 320px"><div id="work" style="min-height: 80px"></div></main>`);
          const work = fixture.locator("#work");
          await checkWorkBackground(work);
          const oldBackground = await fixture.addStyleTag({ content: "#work { background: #fffefa; }" });
          await assert.rejects(checkWorkBackground(work), /background must show through/);
          await oldBackground.evaluate(style => style.remove());
          await work.evaluate(root => {
            root.innerHTML = '<svg width="320" height="100"><rect width="320" height="100" fill="#fffefa"/></svg>';
          });
          await assert.rejects(checkWorkBackground(work), /background must show through/);
          await work.evaluate(root => {
            root.innerHTML = '<canvas width="320" height="100"></canvas>';
            const ctx = root.firstElementChild.getContext("2d");
            ctx.fillRect(0, 0, 320, 100);
          });
          await assert.rejects(checkWorkBackground(work), /background must show through/);
          await work.locator("canvas").evaluate(canvas => { canvas.dataset.workSurface = "local grid"; });
          await checkWorkBackground(work);

          // Releasing the pointer erases the bug. Check the held frame as well.
          await fixture.setContent('<div class="probe-dot"></div>');
          const probeDrag = duplicate => observeInteraction(fixture, async () => {
            await fixture.mouse.move(20, 20);
            await fixture.mouse.down();
            await fixture.evaluate(async duplicate => {
              const dot = document.querySelector(".probe-dot");
              const copy = dot.cloneNode();
              if (duplicate) dot.after(copy);
              await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
              copy.remove();
            }, duplicate);
            await fixture.mouse.up();
          }, { marker: ".probe-dot" });
          assert((await probeDrag(false)).inputToRafMs.count > 0);
          await assert.rejects(probeDrag(true), /marker count mismatch/);

          const stalled = await observeInteraction(fixture, () => fixture.evaluate(() => {
            window.dispatchEvent(new Event("input"));
            const until = performance.now() + 125;
            while (performance.now() < until) { /* simulate synchronous work during input */ }
          }));
          assert(stalled.review && stalled.inputToRafMs.over100 > 0, JSON.stringify(stalled));
          console.log("PASS interaction probes", engine.name(), "held duplicate and blocked input detected");

          async function probePlayback(change, failure) {
            await fixture.setContent(`<main><p class="work-introduction">導入</p>
              <div id="work"><button>Pause</button><div class="status" style="height: 20px">短い状態</div></div>
              <p class="work-interpretation">解題</p></main>`);
            await observePlayback(work, ["button"], [".status"], [".status"]);
            await work.evaluate(async (root, change) => {
              const button = root.querySelector("button");
              const status = root.querySelector(".status");
              const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
              if (change === "flicker") {
                button.hidden = true;
                button.hidden = false;
              }
              if (change === "shift") {
                // Change computed layout without a style mutation. Only frame
                // sampling sees the shift, and the end state matches the start.
                const motion = status.animate([{ height: "40px" }, { height: "40px" }], { duration: 1000, fill: "both" });
                motion.pause();
                motion.currentTime = 500;
                await nextFrame();
                await nextFrame();
                motion.cancel();
              }
              if (change === "copy") {
                const intro = document.querySelector(".work-introduction");
                intro.firstChild.data = "途中の説明";
                intro.firstChild.data = "導入";
              }
              if (change === "instant-edit") {
                const replacement = button.cloneNode(true);
                button.replaceWith(replacement);
                replacement.replaceWith(button);
              }
              if (change === "status") status.textContent = "同じ高さの確定状態";
            }, change);
            if (failure) await assert.rejects(checkPlayback(fixture, assert), failure);
            else assert.equal((await checkPlayback(fixture, assert)).text.length, 1);
          }
          await probePlayback("status");
          await probePlayback("flicker", error =>
            error.actual?.some?.(event => event.error === "hidden changed"));
          await probePlayback("shift", /surrounding copy stay in place/);
          await probePlayback("copy", /interpretation text stay stable/);
          await probePlayback("instant-edit", error =>
            error.actual?.some?.(event => event.error === "control detached"));
          console.log(`PASS playback probes ${engine.name()}: stable immediate edit, frame-only shift, transient visibility, prose change, transient node replacement`);
        } finally {
          await fixture.close();
        }
      }
      if (!scoped) await checkPublicNavigation(browser, base, 375);
      for (const width of [1360, 390]) {
        context = `${engine.name()} ${width}px gallery`;
        const page = await browser.newPage({ viewport: { width, height: 960 }, reducedMotion: "reduce" });
        page.setDefaultTimeout(8000);
        const errors = [];
        const requests = [];
        await page.addInitScript(installSampler, { suite: true });
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
        page.on("request", (request) => requests.push(request.url()));
        page.on("response", (response) => { if (response.status() >= 400) errors.push(response.url()); });
        const fit = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
        if (!scoped) {
          if (width === 1360) {
            const plain = await browser.newPage({ javaScriptEnabled: false });
            try {
              await plain.goto(base + "archive.html");
              assert.equal(await plain.locator(".work-card:visible").count(),
                ids.length - await plain.locator("[data-exhibition-member]").count() + await plain.locator("[data-exhibition-card]").count());
              assert(await plain.locator(".catalog-controls").isHidden());
              for (const id of [ids.find(id => memberships.get(id)), ids.find(id => !memberships.get(id))].filter(Boolean)) {
                await plain.goto(base + `works/${id}/`);
                await plain.reload();
                await plain.locator("a.back").click();
                await plain.waitForURL(galleryURL(id));
                if (memberships.get(id)) {
                  await plain.locator("a.back").click();
                  await plain.waitForURL(base + "archive.html#works");
                }
              }
            } finally { await plain.close(); }
          }
          await page.goto(base);
          await page.locator("canvas").waitFor();
          assert.equal(await page.title(), "Quivarium");
          assert.equal(await page.locator("footer button").count(), 1);
          const brand = page.getByRole("button", { name: /Quivarium/ });
          const logoBox = await brand.boundingBox();
          assert(logoBox.y + logoBox.height < (await page.locator("nav").boundingBox()).y);
          const wave = brand.locator("#wave");
          const initial = await wave.getAttribute("d");
          await brand.click();
          await page.waitForFunction(d => document.querySelector("#wave").getAttribute("d") !== d, initial);
          assert.equal(await page.locator("nav a").first().evaluate(el => getComputedStyle(el).writingMode), "vertical-rl");
          await page.getByRole("button", { name: "解説" }).click();
          await page.locator("article").getByText(/ボイドモデル/).waitFor();
          await page.getByRole("button", { name: "閉じる" }).click();
          assert(await page.locator("article").isHidden());
          assert(await fit());
          await page.getByRole("link", {name: /常設展/}).click();
          assert.equal(await page.locator(".selection li").count(), permanent.length);
          assert.equal(await page.title(), "常設展 | Quivarium");
          const flow = page.locator("#kyokusui");
          await flow.waitFor();
          assert(await flow.evaluate(el => getComputedStyle(el).pointerEvents === "none" && el.width > 0));
          const beforeFlow = await page.locator(".selection ol").boundingBox();
          await page.mouse.move(120, 200);
          assert.deepEqual(await page.locator(".selection ol").boundingBox(), beforeFlow);
          assert(await page.getByAltText("Quivarium").evaluate(img => img.naturalWidth > 0));
          assert(await fit());
          await page.locator(".selection li a").first().click();
          await page.locator("a.back").click();
          await page.waitForURL(base + "permanent.html");
          await page.locator("[data-catalog-link]").click();
          await page.waitForURL(base + "archive.html#works");
          await page.goto(base + "exhibition-compare.html");
          const reference = await page.locator("html").getAttribute("data-theme");
          assert.equal(await page.locator(".work-card").count(), ids.length + await page.locator("[data-exhibition-card]").count());
          await page.locator(".catalog-filters summary").click();
          await page.getByRole("searchbox").fill("長方形");
          assert.equal(await page.locator(".work-card:visible").count(), 1);
          assert.equal(new URL(page.url()).searchParams.get("q"), "長方形");
          await page.goto(base + "archive.html");
          const publishedTheme = await page.locator("html").getAttribute("data-theme");
          assert.notEqual(publishedTheme, reference);
          if (publishedTheme === "salon") {
            const faces = await page.evaluate(async () => {
              const japanese = await document.fonts.load('400 24px "Zen Kaku Gothic New"', '数学');
              const latin = await document.fonts.load('500 24px "Cormorant Garamond"', 'Quivarium');
              return [japanese.length, latin.length];
            });
            assert.deepEqual(faces, [1, 1], "salon loads the Japanese and Latin exhibition faces");
          }
          assert.equal(await page.locator(".work-card").count(), ids.length + await page.locator("[data-exhibition-card]").count());
          assert.equal(await page.locator(".work-caption > :not(h3, .work-question, .card-arrow)").count(), 0);
          assert(await fit());
          assert(await page.locator(".catalog-controls").isHidden());
          for (const selector of [".preview img", ".work-question"]) {
            const item = page.locator(selector + ":visible").first();
            const bounds = await item.boundingBox();
            assert(bounds && bounds.y >= 0 && bounds.y + bounds.height <= 700, `First view: ${selector}`);
          }
          if (screenshots) await page.screenshot({ path: join(screenshots, `gallery-${engine.name()}-${width}.png`), fullPage: true });
          for (const filter of await page.locator("[data-filter]").evaluateAll(
            (items) => items.slice(1).map((item) => [item.href, item.dataset.filter]),
          )) {
            const [url, field] = filter;
            await page.goto(url);
            assert.equal(await page.locator("[data-filter][aria-current]").getAttribute("data-filter"), field);
            assert.deepEqual(await page.locator(".work-grid > li:visible").evaluateAll(
              (items) => [...new Set(items.map((item) => item.dataset.field))],
            ), [field]);
          }
          await page.getByRole("link", { name: "すべて", exact: true }).click();
          assert.equal(await page.locator(".work-card:visible").count(),
            ids.length - await page.locator("[data-exhibition-member]").count() + await page.locator("[data-exhibition-card]").count());
          await page.locator(".catalog-filters summary").click();
          const search = page.getByRole("searchbox", { name: "作品を検索" });
          await search.fill("__no_matching_work__");
          assert.equal(await page.locator(".work-card:visible").count(), 0);
          assert(await page.locator("[data-empty]").isVisible());
          await page.getByRole("button", { name: "絞り込みを解除" }).click();
          assert.equal(await page.locator(".work-card:visible").count(),
            ids.length - await page.locator("[data-exhibition-member]").count() + await page.locator("[data-exhibition-card]").count());
          const title = await page.locator("li[data-field] .work-card:visible h3").first().textContent();
          await search.fill(title);
          assert.equal(await page.locator(".work-card:visible").count(), 1);
          await page.reload();
          assert.equal(await search.inputValue(), title);
          assert.equal(await page.locator(".work-card:visible").count(), 1);
          await page.getByRole("button", { name: "絞り込みを解除" }).click();
          const tags = await page.locator("select[name=tag] option").evaluateAll(options => options.map(option => option.value).filter(Boolean));
          if (tags.length) {
            await page.locator("select[name=tag]").selectOption(tags[0]);
            assert((await page.locator(".work-grid > li:visible").count()) > 0);
            assert(await page.locator(".work-grid > li:visible").evaluateAll((cards, tag) => cards.every(card => JSON.parse(card.dataset.tags).includes(tag)), tags[0]));
            const matching = page.locator(".work-grid > li:visible").first();
            const matchingTitle = await matching.locator("h3").textContent();
            const matchingField = await matching.getAttribute("data-field");
            await search.fill(matchingTitle);
            await page.getByRole("link", { name: matchingField, exact: true }).click();
            assert.equal(await search.inputValue(), matchingTitle);
            assert.equal(await page.locator("select[name=tag]").inputValue(), tags[0]);
            assert.equal(await page.locator(".work-card:visible").count(), 1);
            await page.reload();
            assert.equal(await page.locator(".work-card:visible").count(), 1);
          }
          await page.getByRole("button", { name: "絞り込みを解除" }).click();
          for (const status of ["unspecified", "prototype", "in-progress", "complete"]) {
            const expected = await page.locator(".work-grid > li[data-status]").evaluateAll((cards, value) => cards.filter(card => card.dataset.status === value).length, status);
            await page.locator("select[name=status]").selectOption(status);
            assert.equal(await page.locator(".work-card:visible").count(), expected);
          }
          await page.getByRole("button", { name: "絞り込みを解除" }).click();
          assert(await fit(), "gallery controls");
          const exhibitionCards = await page.locator("[data-exhibition-card]").evaluateAll(groups =>
            groups.map(group => [group.dataset.exhibitionCard, group.querySelector("a").href]));
          for (const [id, url] of exhibitionCards) {
            // Returning to the gallery resets the disclosure on each visit.
            const catalog = page.locator(".catalog-filters");
            if (!(await catalog.evaluate(details => details.open))) {
              await catalog.locator("summary").click();
            }
            const members = page.locator(`[data-exhibition-member="${id}"]`);
            const links = await members.locator("a").evaluateAll(nodes => nodes.map(node => node.href));
            const title = await members.locator("h3").first().textContent();
            assert.equal(await members.locator(".work-card:visible").count(), 0);
            const card = page.locator(`[data-exhibition-card="${id}"]`);
            assert.equal(await card.locator(".work-question").textContent(), exhibitions.get(id).question);
            assert.equal(await card.locator(".series-count").textContent(), `連作　${links.length}作品`);
            await search.fill(exhibitions.get(id).title);
            assert.equal(await members.locator(".work-card:visible").count(), links.length);
            await search.fill(title);
            assert.equal(await members.locator(".work-card:visible").count(), 1);
            assert(await page.locator(`[data-exhibition-card="${id}"]`).isHidden());
            await page.goto(url);
            const exhibitLinks = await page.locator(".work-card").evaluateAll(nodes => nodes.map(node => node.href));
            assert.deepEqual(exhibitLinks.sort(), links.sort());
            assert(await fit(), "exhibition cards");
            assert.equal(await page.locator("[data-catalog-link]").evaluate(link => link.href), base + "archive.html#works");
            await page.locator("a.back").click();
            await page.waitForURL(base + "archive.html#works");
          }
          await page.locator('[data-tour-filter="fibonacci"]').click();
          await page.locator('[data-tour-filter="fibonacci"][aria-current="true"]').waitFor();
          assert.equal(await page.locator(".work-card:visible").count(), 2);
          await page.locator(".catalog-filters summary").click();
          await search.fill("長方形");
          await page.reload();
          assert.equal(await search.inputValue(), "長方形");
          assert.equal(new URL(page.url()).searchParams.get("series"), "fibonacci");
          assert.equal(await page.locator(".work-card:visible").count(), 1);
          await page.locator(".work-card:visible").click();
          await page.locator('[data-example="fibonacci-square-sum"][data-ready="true"]').waitFor();
          assert(await page.locator('.related-works a[href="../fibonacci-recurrence/"]').isVisible());
          assert.equal(await page.locator('.related-works a[href="../fibonacci-tilings/"]').count(), 0);
          await page.locator('.related-works a[href="../fibonacci-recurrence/"]').click();
          await page.locator('[data-example="fibonacci-recurrence"][data-ready="true"]').waitFor();
          assert(await page.locator('.related-works a[href="../fibonacci-square-sum/"]').isVisible());
          assert.equal(await page.locator('.related-works a[href="../fibonacci-tilings/"]').count(), 0);
          await page.goto(base + "archive.html");
          await page.locator('[data-tour-filter="moves"]').click();
          await page.locator('[data-tour-filter="moves"][aria-current="true"]').waitFor();
          assert.equal(await page.locator(".work-card:visible").count(), 3);
          await page.locator('.work-card[href="works/domino-tiling-space/"]').click();
          await page.locator('[data-example="domino-tiling-space"][data-ready="true"]').waitFor();
          await page.locator('.related-works a[href="../hanoi/"]').click();
          await page.locator('[data-example="hanoi"][data-ready="true"]').waitFor();
          assert(await page.locator('.related-works a[href="../sliding-puzzle-invariant/"]').isVisible());
        }
        for (const id of ids) {
          context = `${engine.name()} ${width}px ${id}`;
          const workURL = base + `works/${id}/`;
          if (scoped) {
            requests.length = 0;
            await page.goto(workURL);
          } else {
            await page.goto(base + "archive.html");
            requests.length = 0;
            const card = page.locator(`.work-card[href="works/${id}/"]`);
            if (await card.isHidden()) {
              await page.locator(".catalog-filters summary").click();
              await page.getByRole("searchbox").fill(await card.locator("h3").textContent());
            }
            await card.click();
            await page.waitForURL(workURL);
          }
          const work = page.locator(`[data-example="${id}"][data-ready="true"]`);
          await work.waitFor();
          const checkBackground = () => checkWorkBackground(work);
          await checkBackground();
          assert(await fit(), id);
          const settle = () => page.waitForFunction(() => [...document.querySelectorAll("[data-tex]")].every(
            node => node.dataset.mathState === "ready" && node.dataset.renderedTex === node.dataset.tex,
          ));
          const background = page.locator(".work-background");
          assert.equal(await background.getAttribute("open"), null, `${id}: initially closed background`);
          const perform = async action => {
            const revision = await work.getAttribute("data-revision");
            await action();
            if (revision !== null) await page.waitForFunction(previous => document.querySelector("[data-example]").dataset.revision !== previous, revision);
            await settle();
            await checkBackground();
          };
          if (scenarios.has(id)) {
            await page.evaluate(readScenarioTiming);
            await runScenario(scenarios.get(id), { id, page, work, baseURL: base, workURL, width, browserName: engine.name(), assert, settle, perform, checkBackground });
            const timing = summarizeInteraction(await page.evaluate(readScenarioTiming));
            console.log(timing.review ? "REVIEW interaction" : "MEASURE interaction", context, JSON.stringify(timing));
            console.log(`PASS scenario ${id} ${engine.name()} ${width}px`);
          }
          await checkBackground();
          assert(await fit(), `${id}: layout after scenario`);
          const introduction = page.locator(".work-introduction");
          assert(await introduction.isVisible(), `${id}: visible introduction`);
          const interpretation = page.locator(".work-interpretation");
          assert(await interpretation.isVisible(), `${id}: visible interpretation`);
          assert.equal(await background.getAttribute("open"), null, `${id}: closed after work scenario`);
          assert(await page.evaluate(() => {
            const parts = [".work-introduction", ".work-action", "[data-example]", ".work-interpretation", ".work-background",
              ...(document.querySelector(".related-works") ? [".related-works"] : []), ".work-info"]
              .map(selector => document.querySelector(selector));
            return parts.every((part, i) => i === 0 || Boolean(parts[i - 1].compareDocumentPosition(part) & Node.DOCUMENT_POSITION_FOLLOWING));
          }), `${id}: order of reading and interaction`);
          const summary = background.locator("summary");
          await summary.press("Enter");
          assert(await background.locator("section").first().isVisible(), `${id}: opened background`);
          await settle();
          assert(await fit(), `${id}: no horizontal overflow with background open`);
          await summary.press("Enter");
          assert.equal(await background.getAttribute("open"), null, `${id}: background closes again`);
          await page.waitForFunction(() => [...document.querySelectorAll("[data-tex]")].every(
            (node) => node.dataset.mathState === "ready",
          ));
          assert.deepEqual(await page.evaluate(() => SiteMath.errors), []);
          for (const url of requests) {
            assert(url.startsWith(base), `External request: ${url}`);
            if (url.includes("/works/")) assert(url.startsWith(base + `works/${id}/`), `Other work dependency: ${url}`);
          }
          if (screenshots && width === 390) await page.screenshot({ path: join(screenshots, `${id}-${engine.name()}.png`), fullPage: true });
          const back = page.locator("a.back");
          const title = exhibitions.get(memberships.get(id))?.title ?? "収蔵庫";
          assert.equal((await back.textContent()).trim(), `← ${title}に戻る`, `${id}: back link label`);
          assert.equal(await back.evaluate(link => link.href), galleryURL(id), `${id}: back link`);
          assert.equal(await page.locator("[data-catalog-link]").evaluate(link => link.href), galleryURL(id), `${id}: catalog link`);
          if (!scoped) {
            await back.click();
            await page.waitForURL(galleryURL(id));
            await page.locator("#works").waitFor();
          }
        }
        assert.deepEqual(errors, []);
        await page.close();
        console.log(`PASS ${engine.name()} ${width}px: ${ids.length} works, ${scenarios.size} scenarios, SiteMath${scoped ? `: ${ids.join(", ")}` : ", gallery and catalog"}`);
      }
    } finally {
      await browser.close();
    }
  }
} catch (error) {
  if (process.env.GITHUB_ACTIONS === "true") {
    // Keep failure details visible in PR checks even when the Actions log is unavailable.
    const message = `${context}: ${error.stack ?? error}`.slice(0, 4000)
      .replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
    console.log(`::error::${message}`);
  }
  throw error;
} finally {
  if (launcher.exitCode === null) {
    const stopped = once(launcher, "exit");
    launcher.kill();
    await stopped;
  }
  await rm(temp, { recursive: true, force: true });
}
