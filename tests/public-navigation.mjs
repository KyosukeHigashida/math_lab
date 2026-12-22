import assert from "node:assert/strict";
import { permanent } from "../scripts/permanent.mjs";

// Check geometry AND hit testing. A preview can cover the previous card
// without increasing the document's scrollWidth.
export async function checkPublicNavigation(browser, base, width) {
  const page = await browser.newPage({
    viewport: { width, height: 812 }, hasTouch: true, reducedMotion: "reduce",
  });
  page.setDefaultTimeout(10000);
  try {
    await page.goto(base + "permanent.html");
    for (const [slug] of permanent) {
      const target = "works/" + slug + "/?from=permanent";
      const card = page.locator('.selection a[href="' + target + '"]');
      await page.evaluate(() => document.fonts.ready);
      await card.scrollIntoViewIfNeeded();
      assert(await card.evaluate(a => {
        const link = a.getBoundingClientRect();
        const image = a.querySelector(".preview").getBoundingClientRect();
        const title = a.querySelector("h2").getBoundingClientRect();
        return image.top >= link.top - 1 && image.bottom <= title.top + 1 &&
          a.contains(document.elementFromPoint(link.x + link.width / 2, link.y + link.height / 2));
      }), slug + ": preview and title must stay within their own link");
      await card.tap();
      await page.waitForURL(base + target);
      await page.locator('[data-ready="true"][data-example="' + slug + '"]').waitFor();
      await page.locator("a.back").tap();
      await page.waitForURL(base + "permanent.html");
    }
    const url = base + "works/" + permanent[0][0] + "/";
    await page.route(url + "view.js", route => route.abort(), { times: 1 });
    await page.goto(url);
    const failure = page.locator("#work-error");
    await failure.waitFor();
    assert.equal(await failure.locator("a").first().evaluate(a => a.href), base + "archive.html#works");
    await failure.locator("button").click();
    await page.locator('[data-example][data-ready="true"]').waitFor();
    assert(await failure.isHidden());
  } finally {
    await page.close();
  }
}
