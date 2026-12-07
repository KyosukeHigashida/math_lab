// Integration checks for this batch only. Existing shared tests stay unchanged.
import {chromium} from 'playwright';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
const base=process.env.BASE_URL||'http://127.0.0.1:3000/',out=process.env.SCREENSHOTS||'/tmp/math-lab-phenomena';await mkdir(out,{recursive:true});
try{for(const width of [1360,390,320]){
 const page=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
 for(const slug of ['rain-connect','traffic-pulse','spin-domains','midpoint-loom','pascal-light']){
  await page.goto(base+'works/'+slug+'/');await page.waitForSelector('[data-example][data-ready="true"]');
  const root=page.locator('[data-example]');
  async function act(fn){const revision=await root.getAttribute('data-revision');await fn();await page.waitForFunction(r=>document.querySelector('[data-example]').dataset.revision!==r,revision);await page.waitForFunction(()=>[...document.querySelectorAll('[data-tex]')].every(n=>n.dataset.mathState==='ready'&&n.dataset.renderedTex===n.dataset.tex));}
  const button=a=>root.locator(`[data-act="${a}"]`);const input=n=>root.locator(`[name="${n}"]`);
  if(slug==='rain-connect'){
   await act(()=>input('p').fill('0'));assert.equal(await root.getAttribute('data-result'),'false');
   await act(()=>input('p').fill('1'));assert.equal(await root.getAttribute('data-result'),'true');
   await act(()=>button('edge').click());assert.equal(await root.getAttribute('data-result'),'false');
   await act(()=>input('p').press('ArrowRight'));assert.equal(await root.getAttribute('data-result'),'true');
   await act(()=>button('next').click());await act(()=>button('reset').click());assert.equal(await input('p').inputValue(),'0.55');
   await act(()=>button('edge').click());await act(()=>input('p').press('ArrowRight'));
  }else if(slug==='traffic-pulse'){
   await act(()=>button('step').press('Enter'));assert.equal(await root.getAttribute('data-result'),'1');
   await act(()=>button('batch').click());assert.equal(await root.getAttribute('data-result'),'61');
   await act(()=>input('count').fill('60'));await act(()=>button('step').click());assert((await root.locator('.ph-status').textContent()).includes('動いた車 0'));
   await act(()=>button('reset').click());assert.equal(await root.getAttribute('data-result'),'0');await act(()=>button('batch').click());
  }else if(slug==='spin-domains'){
   await act(()=>button('step').press('Enter'));assert.equal(await root.getAttribute('data-result'),'1');
   await act(()=>input('temp').fill('4'));await act(()=>button('batch').click());const text=await root.locator('.ph-status').textContent();const match=text.match(/左のエネルギー (-?\d+) ／ 右 (-?\d+)/);assert(match);assert.equal(match[1],match[2]);
   await act(()=>button('reset').click());assert.equal(await root.getAttribute('data-result'),'0');await act(()=>button('batch').click());
  }else if(slug==='midpoint-loom'){
   await act(()=>input('alpha').fill('1'));await act(()=>button('batch').click());assert((await root.locator('.ph-status').textContent()).includes('位置を交換'));
   await act(()=>input('x').fill('0.4'));assert.equal(await root.getAttribute('data-result'),'0');
   await act(()=>button('reset').click());assert.equal(await input('x').inputValue(),'0.67');for(let i=0;i<8;i++)await act(()=>button('step').press('Enter'));
  }else{
   await act(()=>input('mod').selectOption('3'));await act(()=>input('row').fill('27'));assert((await root.locator('.ph-status').textContent()).includes('マス 2 / 28'));
   await act(()=>button('next').press('Enter'));assert.equal(await root.getAttribute('data-result'),'28');
   await act(()=>button('power').click());assert.equal(await root.getAttribute('data-result'),'3');
   await act(()=>button('reset').click());assert.equal(await root.getAttribute('data-result'),'32');
  }
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(await page.evaluate(()=>SiteMath.errors),[]);
  await page.screenshot({path:`${out}/${slug}-${width}.png`,fullPage:true});if(width===1360)await root.locator('canvas').screenshot({path:`works/${slug}/preview.png`});
  assert(await page.evaluate(async()=>{const {mount}=await import('./view.js'),a=document.createElement('div'),b=document.createElement('div');document.body.append(a,b);const x=await mount(a),y=await mount(b);a.querySelector('button').click();x.destroy();await new Promise(r=>setTimeout(r,50));const ok=!a.children.length&&b.dataset.ready==='true';y.destroy();a.remove();b.remove();return ok;}));
  console.log(`PASS ${slug} ${width}px: interaction, reset, math, layout, isolated mounts`);
 }
 assert.deepEqual(errors,[]);await page.close();
}}finally{await browser.close();}
