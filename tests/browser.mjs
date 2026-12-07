import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, mkdir, readdir, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { chromium, firefox } from "playwright";

const temp = await mkdtemp(join(tmpdir(), "math-lab-browser-"));
const screenshots = process.env.SCREENSHOTS;
const engines = process.env.BROWSER === "firefox" ? [firefox] : [chromium];
const launcher = spawn("python3", ["-u", "-m", "http.server", "0", "--bind", "127.0.0.1", "--directory", temp]);
try {
  await symlink(resolve("dist"), join(temp, "math_lab"), "dir");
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
  const base = `http://127.0.0.1:${port}/math_lab/`;
  const ids = (await readdir("dist/works", { withFileTypes: true }))
    .filter((entry) => entry.isDirectory()).map((entry) => entry.name);

  for (const engine of engines) {
    const browser = await engine.launch(engine === chromium && process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH } : {});
    try {
      for (const width of [1360, 390]) {
        const page = await browser.newPage({ viewport: { width, height: 960 }, reducedMotion: "reduce" });
        page.setDefaultTimeout(8000);
        const errors = [];
        const requests = [];
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
        page.on("request", (request) => requests.push(request.url()));
        page.on("response", (response) => { if (response.status() >= 400) errors.push(response.url()); });
        const fit = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
        await page.goto(base);
        assert.equal(await page.locator(".work-card").count(), ids.length);
        assert(await fit());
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
        assert.equal(await page.locator(".work-card:visible").count(), ids.length);
        for (const id of ids) {
          await page.goto(base);
          requests.length = 0;
          await page.locator(`.work-card[href="works/${id}/"]`).click();
          await page.waitForURL(base + `works/${id}/`);
          const work = page.locator(`[data-example="${id}"][data-ready="true"]`);
          await work.waitFor();
          assert(await fit(), id);
          if (id === "hanoi") {
            await work.getByRole("button", { name: "円盤3枚" }).press("Enter");
            await work.locator('[data-node="222"]').press("Enter");
            await page.waitForFunction(() => document.querySelector("[data-example]").dataset.state === "222");
          }
          if (id === "robot-space") {
            await work.getByRole("slider", { name: "中心の横位置" }).fill("2");
            await work.locator("input[data-coordinate=y]").fill("2");
            await page.waitForSelector('[data-example][data-allowed="false"]');
          }
          if (id === "motion-functions") {
            const slider = work.getByRole("slider", { name: "時刻" });
            await slider.press("End");
            await page.waitForSelector('[data-example][data-time="1"]');
          }
          await page.waitForFunction(() => [...document.querySelectorAll("[data-tex]")].every(
            (node) => node.dataset.mathState === "ready",
          ));
          assert.deepEqual(await page.evaluate(() => SiteMath.errors), []);
          for (const url of requests) {
            assert(url.startsWith(base), `External request: ${url}`);
            if (url.includes("/works/")) assert(url.startsWith(base + `works/${id}/`), `Other work dependency: ${url}`);
          }
          if (screenshots && width === 390) await page.screenshot({ path: join(screenshots, `${id}-${engine.name()}.png`), fullPage: true });
          await page.getByRole("link", { name: "ギャラリーに戻る" }).click();
          await page.locator("#works").waitFor();
        }
        assert.deepEqual(errors, []);
        await page.close();
        console.log(`PASS ${engine.name()} ${width}px: gallery, filters, ${ids.length} independent works, controls and SiteMath`);
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  if (launcher.exitCode === null) {
    const stopped = once(launcher, "exit");
    launcher.kill();
    await stopped;
  }
  await rm(temp, { recursive: true, force: true });
}
