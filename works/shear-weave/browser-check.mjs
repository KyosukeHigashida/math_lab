import assert from 'node:assert/strict';
export async function check(page){const root=page.locator('[data-example="shear-weave"]');await page.waitForSelector('[data-ready="true"]');const before=await root.getAttribute('data-matrix');await root.getByRole('button',{name:'順序を入れ替える'}).click();assert.notEqual(await root.getAttribute('data-matrix'),before);await root.locator('[data-a]').fill('0');const zero=await root.getAttribute('data-matrix');await root.getByRole('button',{name:'順序を入れ替える'}).press('Enter');assert.equal(await root.getAttribute('data-matrix'),zero);await root.locator('[data-a]').fill('-100');await root.locator('[data-b]').fill('100');await root.getByRole('button',{name:'リセット'}).click();assert.equal(await root.getAttribute('data-matrix'),before);}

// Standalone regression runner; start the built site on port 3000 first.
if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file:').href) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'});
  try { for (const width of [1360,390,320]) {
    const page = await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.goto((process.env.ART_BASE_URL || 'http://127.0.0.1:3000')+'/works/shear-weave/');
    await check(page);
    await page.waitForFunction(()=>[...document.querySelectorAll('[data-tex]')].every(n=>n.dataset.mathState==='ready'&&n.dataset.renderedTex===n.dataset.tex));
    assert.deepEqual(await page.evaluate(()=>SiteMath.errors),[]);assert.deepEqual(errors,[]);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.screenshot({path:`/tmp/shear-weave-${width}.png`,fullPage:true});
    console.log('PASS shear-weave',width);await page.close();
  }} finally { await browser.close(); }
}
