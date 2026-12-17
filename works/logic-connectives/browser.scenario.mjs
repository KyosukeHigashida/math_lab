export default async function ({ page,work,width,assert,settle,checkBackground }) {
  await page.emulateMedia({reducedMotion:'reduce'});
  const board = work.locator('.cx-board');
  const first = work.locator('[data-statement="0"]');
  const second = work.locator('[data-statement="1"]');
  const words = first.locator('[data-script=words]');
  const formula = first.locator('[data-script=math]');
  const notation = work.locator('[data-notation]');
  const total = first.locator('[data-total]');
  const part = work.locator('[data-part-value]');
  const matchCount = () => work.locator('[data-object][data-match=true]').count();
  const matchingIds = () => board.locator('[data-match=true]').evaluateAll(nodes => nodes.map(node => node.dataset.object));
  const assignment = id => work.locator(`[data-object="${id}"]`);
  const exp = mode => work.locator(`[data-mode="${mode}"]`).click();
  const edit = (scope,language=words) => language.locator(`[data-edit="${scope}"]`);
  const operator = words.locator('[data-operator]');
  const inspect = (scope,statement=first) => statement.locator(`[data-form-part="${scope}"]`);
  const rects = () => page.evaluate(() => ['.cx-board','.cx-toolbar','.cx-statement','.cx-truth',
    '.cx-inspection','.cx-key','.work-interpretation'].map(selector => {
    const {x,y,width,height}=document.querySelector(selector).getBoundingClientRect();
    return [x+scrollX,y+scrollY,width,height];
  }));
  function stable(before, after) {
    for (const [index,values] of before.entries()) {
      for (const [coordinate,number] of values.entries()) {
        assert(Math.abs(number-after[index][coordinate]) <= 1, `stable geometry at ${index}:${coordinate}`);
      }
    }
  }

  assert.equal(await words.isVisible(),true);
  assert.equal(await formula.isVisible(),false);
  assert.equal(await matchCount(),3);
  const viewport = await page.viewportSize();
  const boardInitial = (await rects())[0];

  // The editable words themselves carry the two negations and the connective.
  const initialRects = await rects();
  await edit('left').press('Enter');
  assert.equal(await edit('left').getAttribute('aria-pressed'),'true');
  assert.equal(await total.textContent(),'違う');
  await edit('right').click();
  assert.equal(await edit('right').getAttribute('aria-pressed'),'true');
  await edit('whole').press('Space');
  assert.equal(await edit('whole').getAttribute('aria-pressed'),'true');
  assert.equal(await total.textContent(),'合う');
  stable(initialRects,await rects());
  await work.locator('[data-reset]').click();
  await operator.press('ArrowDown');
  assert.equal(await operator.inputValue(),'or');
  assert.equal(await matchCount(),9);

  // Each independent truth table is exercised on all four specimens.
  const ids = [1,3,2,0];
  const tables = {and:'0001',or:'0111',implies:'1101',iff:'1001'};
  for (const [key,table] of Object.entries(tables)) {
    await operator.selectOption(key);
    for (const [i,id] of ids.entries()) {
      await assignment(id).click();
      assert.equal(await total.textContent(),table[i]==='1'?'合う':'違う');
    }
  }

  await exp('implication');
  assert.equal(await matchCount(),9);
  await assignment(1).press('Enter');
  assert.equal(await total.textContent(),'合う');
  assert.match(await work.locator('[data-part-context]').textContent(),/赤くない図形です/);
  await work.locator('[data-probe=left]').click();
  assert.equal(await part.textContent(),'違う');
  assert.equal(await total.textContent(),'合う');
  assert.equal(await matchCount(),9);

  await notation.selectOption('both');
  await settle();
  assert.equal(await words.isVisible(),true);
  assert.equal(await formula.isVisible(),true);
  assert.equal(await first.locator('.cx-line:visible').count(),2);
  assert.equal(await inspect('left').getAttribute('aria-pressed'),'true');
  stable([boardInitial],[(await rects())[0]]);
  assert.equal(await total.textContent(),'合う');

  // Record intermediate normal-motion frames. The shape emphasis may animate,
  // but the sentence, truth rail, surrounding text and board do not move.
  await page.emulateMedia({reducedMotion:'no-preference'});
  const before = await rects();
  await assignment(2).click();
  assert.equal(await total.textContent(),'違う');
  assert.equal(await part.textContent(),'合う');
  for (let frame=0;frame<4;frame++) {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
    stable(before,await rects());
  }
  assert.equal(await matchCount(),9);

  assert.equal(await notation.locator('option').count(),2);
  assert.equal(await inspect('left').getAttribute('data-pair'),await edit('left').getAttribute('data-pair'));
  await notation.selectOption('words');
  assert.equal(await words.isVisible(),true);
  assert.equal(await formula.isVisible(),false);
  assert.equal(await total.textContent(),'違う');
  await edit('whole').press('Enter');
  await settle();
  assert.equal(await total.textContent(),'合う');
  assert.equal(await formula.locator('[data-tex-part=opening]').getAttribute('data-tex'),String.raw`\neg (`);
  assert.equal(await matchCount(),3);
  stable([boardInitial],[(await rects())[0]]);

  await notation.selectOption('both');
  await exp('morgan');
  await settle();
  assert.match(await work.locator('[data-equivalence]').textContent(),/どの図形でも/);
  const full = await matchingIds();
  assert.equal(full.length,9);
  assert.equal(await work.locator('[data-object][data-compare=true]').count(),9);
  await assignment(1).click();
  for (const testWidth of width === 390 ? [390,320] : [width]) {
    if (testWidth !== width) await page.setViewportSize({...viewport,width:testWidth});
    const before = await rects();
    await inspect('left',second).click();
    assert.equal(await part.textContent(),'合う');
    assert.equal(await total.textContent(),'合う');
    assert.equal(await second.locator('[data-total]').textContent(),'合う');
    assert.deepEqual(await matchingIds(),full);
    stable(before,await rects());
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),false);
    await inspect('left',second).click();
    stable(before,await rects());
  }
  if (width === 390) await page.setViewportSize(viewport);
  await notation.selectOption('words');
  assert.equal(await work.locator('[data-object][data-compare=true]').count(),9);
  await work.locator('[data-reset]').press('Enter');
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await matchCount(),3);
  assert.equal(await second.isVisible(),false);
  await checkBackground();
}
