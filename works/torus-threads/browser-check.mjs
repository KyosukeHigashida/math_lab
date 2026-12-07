import assert from 'node:assert/strict';
export async function check(page){const root=page.locator('[data-example="torus-threads"]');await page.waitForSelector('[data-ready="true"]');assert.equal(await root.getAttribute('data-components'),'1');await root.getByRole('button',{name:'二本の輪',exact:true}).click();assert.equal(await root.getAttribute('data-components'),'2');await root.getByRole('button',{name:'三本の輪',exact:true}).click();assert.equal(await root.getAttribute('data-components'),'3');await root.locator('select').selectOption('1');await root.locator('[data-tilt]').fill('80');assert.equal(await root.getAttribute('data-components'),'3');await root.locator('[data-p]').fill('8');await root.locator('[data-q]').fill('8');assert.equal(await root.getAttribute('data-components'),'8');await root.getByRole('button',{name:'リセット'}).click();assert.equal(await root.getAttribute('data-windings'),'2,3');}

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
