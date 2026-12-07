import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
const base=process.env.BASE_URL||'http://127.0.0.1:3000/';
await mkdir('/tmp/math-lab-animation',{recursive:true});
try {
 for(const width of [1360,390]){
  for(const slug of ['traffic-pulse','spin-domains','midpoint-loom']){
   const page=await browser.newPage({viewport:{width,height:1000},reducedMotion:'no-preference'}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(`${base}works/${slug}/`);await page.waitForSelector('[data-ready=true]');
   const root=page.locator('[data-example]'),toggle=root.locator('[data-act=play]');
   await page.waitForFunction(()=>Number(document.querySelector('[data-example]').dataset.result)>=2);
   assert.equal(await root.getAttribute('data-playing'),'true');
   await toggle.click();await page.waitForTimeout(100);const paused=await root.getAttribute('data-result');
   await page.waitForTimeout(700);assert.equal(await root.getAttribute('data-result'),paused);
   await toggle.press('Enter');await page.waitForFunction(t=>Number(document.querySelector('[data-example]').dataset.result)>Number(t),paused);
   await root.locator('[name=speed]').selectOption('2');assert.equal(await root.getAttribute('data-playing'),'true');
   await root.locator('[data-act=reset]').click();await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.result==='0');
   assert.equal(await root.getAttribute('data-playing'),'false');await page.waitForTimeout(600);assert.equal(await root.getAttribute('data-result'),'0');
   await toggle.click();const parameter=root.locator('input[type=range]').first();await parameter.press('ArrowRight');
   assert.equal(await root.getAttribute('data-playing'),'false');await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.result==='0');
   await toggle.click();
   // Simulated visibility event exercises the browser lifecycle handler.
   await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
   assert.equal(await root.getAttribute('data-playing'),'false');await page.evaluate(()=>delete document.hidden);
   await toggle.click();await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.playing==='false');await page.reload();await page.waitForSelector('[data-ready=true]');
   await page.waitForTimeout(650);assert.equal(await root.getAttribute('data-result'),'0');assert.equal(await root.getAttribute('data-playing'),'false');
   await toggle.press('Enter');await page.waitForFunction(()=>Number(document.querySelector('[data-example]').dataset.result)>=2);await toggle.click();
   // Rapid toggles leave only one scheduler, then a paused state.
   await toggle.evaluate(b=>{for(let i=0;i<10;i++)b.click();});assert.equal(await root.getAttribute('data-playing'),'false');
   await page.screenshot({path:`/tmp/math-lab-animation/${slug}-${width}.png`,fullPage:true});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.deepEqual(await page.evaluate(()=>SiteMath.errors),[]);
   if(slug==='midpoint-loom'){await root.locator('[name=alpha]').fill('0');await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.result==='0');await toggle.click();await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.result==='1'&&document.querySelector('[data-example]').dataset.playing==='false');}
   assert(await page.evaluate(async()=>{const {mount}=await import('./view.js');const r=document.createElement('div');document.body.append(r);const instance=await mount(r);r.querySelector('[data-act=play]').click();instance.destroy();const before=r.dataset.revision;await new Promise(resolve=>setTimeout(resolve,650));const ok=r.children.length===0&&r.dataset.revision===before;r.remove();return ok;}));
   assert.deepEqual(errors,[]);await page.close();console.log(`PASS ${slug} ${width}: autoplay/pause/speed/reset/parameters/reduced-motion/visibility/destroy`);
  }
 }
} finally {await browser.close();}
