export default async function ({page,work,assert,settle,checkBackground,width,browserName}) {
  const cell=id=>work.locator(`[data-cell="${id}"]`);
  const visiblePart=(line,script,part)=>work.locator(`[data-line="${line}"] [data-script="${script}"] [data-part="${part}"]:visible`).first();
  const outputs=work.locator('[data-verdict]');
  const truth=()=>outputs.allTextContents();
  const notation=work.locator('[data-view]');
  const search=work.locator('[data-search]');
  const plate=work.locator('.qn-field');
  const limit=work.locator('[data-limit]');
  const reset=work.locator('[data-reset]');
  const reason=work.locator('[data-reason]');
  const count=work.locator('[data-count]');
  const inside=()=>work.locator('[data-cell]:not([data-mark=outside])').count();
  const setWidth=()=>page.setViewportSize({width,height:960});
  const pageTop=selector=>page.locator(selector).evaluate(node=>node.getBoundingClientRect().top+scrollY);

  assert.deepEqual(await truth(),['偽','真','真','真']);
  assert.equal(await cell(14).getAttribute('data-mark'),'counter');
  const top=await pageTop('.work-interpretation');
  await cell(14).click();
  assert.deepEqual(await truth(),['真','真','偽','偽']);
  assert.equal(await pageTop('.work-interpretation'),top);
  await cell(14).press('Enter');
  await work.locator('[data-mirror]').click();
  assert.deepEqual(await truth(),['偽','真','真','真']);
  await cell(14).press('Enter');
  assert.deepEqual(await truth(),['偽','偽','真','真']);
  await reset.click();

  const plateTop=await pageTop('.qn-field');
  await notation.selectOption('both');
  await settle();
  assert.equal(await pageTop('.qn-field'),plateTop);
  assert.equal(await work.locator('.qn-math:visible [data-formula]').count(),4);
  await visiblePart(0,'math','property').click();
  assert.deepEqual(await truth(),['偽','真','真','真']);
  assert.match(await reason.textContent(),/全体・1枚目の性質：真/);
  assert.equal(await visiblePart(0,'words','property').getAttribute('aria-pressed'),'true');
  await notation.selectOption('math');
  assert.deepEqual(await truth(),['偽','真','真','真']);
  await visiblePart(3,'math','scope').click();
  assert.equal(await cell(14).getAttribute('data-mark'),'witness');
  assert.match(await reason.textContent(),/証人/);
  await notation.selectOption('words');
  assert.equal(await cell(14).getAttribute('data-mark'),'witness');

  await page.emulateMedia({reducedMotion:'no-preference'});
  await visiblePart(0,'words','scope').click();
  await search.scrollIntoViewIfNeeded();
  await settle();
  await work.evaluate(root=>{
    const selectors=['.qn-field','[data-search]','[data-reason]','[data-count]','.qn-reading','.qn-verdict'];
    const nodes=selectors.map(selector=>root.querySelector(selector)).concat(document.querySelector('.work-interpretation'));
    const box=node=>{
      const {x,y,width,height}=node.getBoundingClientRect();
      return [x+scrollX,y+scrollY,width,height];
    };
    const before=nodes.map(box);
    const observed={differences:0,reasonChanges:0,frames:0,first:null};
    const node=root.querySelector('[data-reason]');
    const observer=new MutationObserver(records=>observed.reasonChanges+=records.length);
    observer.observe(node,{subtree:true,childList:true,characterData:true});
    let id;
    const sample=()=>{
      observed.frames++;
      const after=nodes.map(box);
      if(after.some((rect,i)=>rect.some((n,j)=>Math.abs(n-before[i][j])>1))){
        observed.differences++;
        observed.first??={before,after};
      }
      id=requestAnimationFrame(sample);
    };
    id=requestAnimationFrame(sample);
    window.measureQuantifiers=()=>{
      cancelAnimationFrame(id);
      observer.disconnect();
      return observed;
    };
  });
  await search.click();
  await page.waitForFunction(()=>document.querySelector('[data-mark=cursor]')?.dataset.cell==='2');
  assert.deepEqual(await truth(),['偽','真','真','真']);
  await page.waitForFunction(()=>document.querySelector('[data-search]').getAttribute('aria-pressed')==='false');
  assert.equal(await count.textContent(),'15 / 24');
  assert.equal(await cell(14).getAttribute('data-mark'),'counter');
  const observed=await page.evaluate(()=>window.measureQuantifiers());
  assert.equal(observed.differences,0,JSON.stringify(observed.first));
  assert(observed.frames>=10);
  assert(observed.reasonChanges<=2,'only phase start and completion can rewrite the explanation');

  await search.press('Enter');
  await cell(14).click();
  await page.waitForTimeout(160);
  assert.equal(await search.getAttribute('aria-pressed'),'false');
  assert.equal(await work.locator('[data-mark=cursor]').count(),0);
  await page.emulateMedia({reducedMotion:'reduce'});
  await search.click();
  assert.equal(await count.textContent(),'24 / 24');
  assert.equal(await work.locator('[data-mark=checked]').count(),24);
  assert.equal(await search.getAttribute('aria-pressed'),'false');

  await reset.click();
  await limit.selectOption('boundary');
  assert.match(await page.locator('.work-action').textContent(),/枠の角をドラッグ/);
  await work.locator('[data-empty]').click();
  assert.deepEqual(await truth(),['真','偽','偽','偽']);
  assert.equal(await inside(),0);
  const start=work.locator('[data-corner=start]');
  const end=work.locator('[data-corner=end]');
  const useKeys=async (locator,key,n)=>{
    for(let i=0;i<n;i++)await locator.press(key);
  };
  await end.press('ArrowRight');
  await end.press('ArrowDown');
  assert.deepEqual(await truth(),['真','真','偽','偽']);
  assert.equal(await inside(),1);
  await useKeys(end,'ArrowRight',2);
  await useKeys(end,'ArrowDown',2);
  await useKeys(start,'ArrowRight',2);
  await useKeys(start,'ArrowDown',2);
  assert.deepEqual(await truth(),['偽','偽','真','真']);
  assert.equal(await inside(),1);
  assert.notEqual(await cell(14).getAttribute('data-mark'),'outside');
  assert.match(await cell(14).getAttribute('aria-label'),/範囲内/);
  assert.match(await cell(13).getAttribute('aria-label'),/範囲外/);

  if (width===1360) {
    await reset.click();
    await end.scrollIntoViewIfNeeded();
    const from=await end.boundingBox();
    const board=await plate.boundingBox();
    const x=from.x+from.width/2, y=from.y+from.height/2;
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x-board.width/2,y-board.height/2,{steps:9});
    assert.equal(await inside(),6);
    assert.deepEqual(await truth(),['真','真','偽','偽']);
    await page.mouse.up();
    assert.equal(await inside(),6);
  }
  await limit.selectOption('subset');
  await work.locator('[data-empty]').click();
  assert.equal(await inside(),0);
  await cell(14).press('Enter');
  assert.deepEqual(await truth(),['偽','偽','真','真']);
  await notation.selectOption('both');
  await settle();
  const fitting=()=>work.evaluate(root=>[
    document.documentElement.scrollWidth<=innerWidth+1,
    ...[...root.querySelectorAll('.qn-math:not([hidden])')].map(node=>{
      const formula=node.querySelector('svg').getBoundingClientRect(),parent=node.parentElement.getBoundingClientRect();
      return formula.left>=parent.left-1&&formula.right<=parent.right+1;
    }),
  ]);
  assert((await fitting()).every(Boolean),'each complete SiteMath formula stays inside its statement lane');
  await checkBackground();

  if(width===390&&browserName==='chromium'){
    await page.setViewportSize({width:320,height:960});
    assert((await fitting()).every(Boolean));
    await limit.selectOption('boundary');
    await reset.click();
    await end.scrollIntoViewIfNeeded();
    const bounds=await end.boundingBox(),board=await plate.boundingBox();
    const x=bounds.x+bounds.width/2,y=bounds.y+bounds.height/2;
    const session=await page.context().newCDPSession(page);
    try {
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      for(let i=1;i<=4;i++){
        await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-(board.width/2)*i/4,y:y-(board.height/2)*i/4}]});
      }
      await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } finally {
      await session.detach();
    }
    assert.equal(await inside(),6);
    await checkBackground();
    await limit.selectOption('all');
    await notation.selectOption('words');
    await reset.click();
    await page.setViewportSize({width:320,height:568});
    await page.evaluate(()=>scrollTo(0,0));
    const firstLook=await work.evaluate(root=>[root.querySelector('[data-cell="14"]'),...root.querySelectorAll('[data-verdict]')].slice(0,3)
      .map(node=>node.getBoundingClientRect().bottom<=innerHeight+1));
    assert(firstLook.every(Boolean),'the initial exception and first two verdicts fit the 320×568 first view');
    const footprint=()=>page.evaluate(()=>[...document.querySelectorAll(
      '.work-action,.qn-field,.qn-observation,.qn-verdict,.qn-settings,.qn-setting-mode,.qn-mode-action,[data-reset],.qn-notation,.work-interpretation',
    )].map(node=>{
      const {x,y,width,height}=node.getBoundingClientRect();
      return {label:node.className,box:[x+scrollX,y+scrollY,width,height]};
    }));
    const assertStableFootprint=async()=>{
      for(const view of ['words','both','math']){
        await notation.selectOption(view);
        await limit.selectOption('all');
        await page.evaluate(()=>SiteMath.render());
        const base=await footprint();
        for(const mode of ['boundary','subset']){
          await limit.selectOption(mode);
          await page.evaluate(()=>SiteMath.render());
          assert.equal(await work.getByRole('button',{name:'赤と青を入れ替える'}).count(),0);
          assert.equal(await work.getByRole('button',{name:'範囲を空に'}).isVisible(),true);
          const current=await footprint();
          const shifts=current.flatMap(({label,box},i)=>box.some((n,j)=>Math.abs(n-base[i].box[j])>1)
            ? [{label,before:base[i].box,after:box}] : []);
          assert.deepEqual(shifts,[],`fixed 320px footprint: ${view} / ${mode}`);
        }
      }
    };
    await assertStableFootprint();
    // Wider glyphs reproduce CJK fallback wrapping in the statements and mode actions.
    const wideText=await page.addStyleTag({content:`
      .qn .qn-phrase { font-family: "Noto Sans Mono CJK JP", monospace; letter-spacing: .035em; }
      .qn .qn-mode-action button { font-family: "Noto Sans Mono CJK JP", monospace; letter-spacing: .17em; }
    `});
    await assertStableFootprint();
    await wideText.evaluate(node=>node.remove());
    await setWidth();
  }
}
