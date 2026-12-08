import assert from 'node:assert/strict';
import scenario from './browser.scenario.mjs';

export async function check(page) {
  const work = page.locator('[data-example="symmetry-seed"]');
  await work.waitFor();
  await page.waitForSelector('[data-ready="true"]');
  await scenario({ page, work, assert });
}

// Standalone regression runner; start the built site on port 3000 first.
if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file:').href) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'});
  try { for (const width of [1360,390,320]) {
    const page = await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.goto((process.env.ART_BASE_URL || 'http://127.0.0.1:3000')+'/works/symmetry-seed/');
    await check(page);
    await page.waitForFunction(()=>[...document.querySelectorAll('[data-tex]')].every(n=>n.dataset.mathState==='ready'&&n.dataset.renderedTex===n.dataset.tex));
    assert.deepEqual(await page.evaluate(()=>SiteMath.errors),[]);assert.deepEqual(errors,[]);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.screenshot({path:`/tmp/symmetry-seed-${width}.png`,fullPage:true});
    console.log('PASS symmetry-seed',width);await page.close();
  }} finally { await browser.close(); }
}
