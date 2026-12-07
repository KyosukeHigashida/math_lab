// Run after build with server on port 3000: node works/parity-ring/browser-check.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const base=process.env.BASE_URL || 'http://127.0.0.1:3000/';
const out=process.env.SCREENSHOTS || '/tmp/math-lab-local-global';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'});
try {
 for (const width of [1360,390,320]) {
  const page=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  for (const id of ['parity-ring','sand-echo']) {
   await page.goto(`${base}works/${id}/`);
   await page.waitForSelector('[data-example][data-ready="true"]');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const root=page.locator('[data-example]');
   if(id==='parity-ring'){
    await root.locator('[data-action="propagate"]').click();await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.defects==='1');
    await root.locator('[data-edge="2"]').click();await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.parity==='0');
    await root.locator('[data-action="propagate"]').click();await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.defects==='0');
    await root.locator('[data-node="0"]').press('Enter');await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.defects==='2');
    await root.locator('[data-node="0"]').press('Enter');await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.defects==='0');
    for(let i=0;i<8;i++)await root.locator('[data-node="1"]').click({noWaitAfter:true});
    await root.locator('[data-action="reset"]').click();await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.parity==='1');
   } else {
    await root.locator('[data-cell="4"]').press('Enter');await page.waitForFunction(()=>document.querySelector('[data-count="4"]').dataset.tex.includes('1'));
    await root.locator('[data-action="finish"]').click();await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.stable==='true');
    assert(await page.evaluate(()=>Array.from({length:9},(_,i)=>document.querySelector(`[data-value="${i}"]`).dataset.tex===document.querySelector(`[data-ref="${i}"]`).dataset.tex && document.querySelector(`[data-count="${i}"]`).dataset.tex===document.querySelector(`[data-ref-count="${i}"]`).dataset.tex).every(Boolean)));
    await root.locator('[data-action="reset"]').click();await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.lost==='0');
    await root.locator('[data-action="mode"]').click();await root.locator('[data-cell="0"]').click();await page.waitForFunction(()=>document.querySelector('[data-value="0"]').dataset.tex==='4');
    await root.locator('[data-action="mode"]').click();await root.locator('[data-action="finish"]').click();await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.stable==='true');
    await root.locator('[data-action="reset"]').click();await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.stable==='false');
   }
   await page.waitForFunction(()=>[...document.querySelectorAll('[data-tex]')].every(n=>n.dataset.mathState==='ready' && n.dataset.tex===n.dataset.renderedTex));
   assert.deepEqual(await page.evaluate(()=>SiteMath.errors),[]);
   await page.screenshot({path:`${out}/${id}-${width}.png`,fullPage:true});
   if(width===1360)await root.locator(id==='parity-ring'?'.pr-stage':'.se-pair').screenshot({path:`works/${id}/preview.png`});
   // Independent mounts and teardown, including an update queued immediately before destroy.
   const lifecycle=await page.evaluate(async(id)=>{
     const {mount}=await import(`./view.js`);const a=document.createElement('div'),b=document.createElement('div');document.body.append(a,b);
     const x=await mount(a),y=await mount(b);
     a.querySelector('button').click();x.destroy();await new Promise(r=>setTimeout(r,100));
     const ok=a.children.length===0&&b.dataset.ready==='true';y.destroy();a.remove();b.remove();return ok;
   },id);assert(lifecycle);
   console.log(`PASS ${id} ${width}px: controls, reset, math, layout, lifecycle`);
  }
  assert.deepEqual(errors,[]);await page.close();
 }
} finally {await browser.close();}
