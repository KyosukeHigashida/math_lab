import assert from 'node:assert/strict';
export async function check(page) {
  const root = page.locator('[data-example="torus-threads"]');
  await root.locator('[data-cover]').waitFor();
  assert.equal(await root.getAttribute('data-components'), '1');
  const cover = root.locator('[data-cover]');
  await cover.scrollIntoViewIfNeeded();
  const box = await cover.boundingBox();
  const at = (p, q) => ({ x: box.x + (17 + 15.5*p)*box.width/160, y: box.y + (143 - 15.5*q)*box.height/160 });
  const from = at(2,3), to = at(2,4);
  await page.mouse.move(from.x,from.y);
  await page.mouse.down();
  await page.mouse.move(to.x,to.y,{steps:6});
  await page.mouse.up();
  assert.equal(await root.getAttribute('data-components'), '2');
  await cover.press('ArrowRight');
  await cover.press('ArrowUp');
  await cover.press('ArrowUp');
  assert.equal(await root.getAttribute('data-windings'), '3,6');
  const torus = root.locator('[data-torus]');
  await torus.press('Enter');
  assert.equal(await root.getAttribute('data-selected'), '0');
  await torus.press('ArrowUp');
  assert.equal(await root.getAttribute('data-components'), '3');
  await root.locator('[data-reset]').click();
  assert.equal(await root.getAttribute('data-windings'), '2,3');
}

// Standalone regression runner; start the built site on port 3000 first.
if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file:').href) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'});
  try { for (const width of [1360,390,320]) {
    const page = await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.goto((process.env.ART_BASE_URL || 'http://127.0.0.1:3000')+'/works/torus-threads/');
    await check(page);
    await page.waitForFunction(()=>[...document.querySelectorAll('[data-tex]')].every(n=>n.dataset.mathState==='ready'&&n.dataset.renderedTex===n.dataset.tex));
    assert.deepEqual(await page.evaluate(()=>SiteMath.errors),[]);assert.deepEqual(errors,[]);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.screenshot({path:`/tmp/torus-threads-${width}.png`,fullPage:true});
    console.log('PASS torus-threads',width);await page.close();
  }} finally { await browser.close(); }
}
