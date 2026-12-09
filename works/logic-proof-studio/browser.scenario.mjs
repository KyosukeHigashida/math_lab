export function dragDriver(page, work) {
  return async function drag(source, target, { blank = false, pause, reject, grab = [.5,.5], drop = [.5,.5] } = {}) {
    const before = await work.getAttribute('data-revision');
    const a = work.locator(source);
    const b = work.locator(blank && target === '.ps-bench' ? '.ps-landing' : target);
    await a.scrollIntoViewIfNeeded();
    const first = await a.boundingBox();
    const x = first.x + first.width * grab[0];
    const y = first.y + first.height * grab[1];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 9, y, { steps: 2 });
    await b.scrollIntoViewIfNeeded();
    const second = await b.boundingBox();
    await page.mouse.move(second.x + second.width * drop[0], second.y + second.height * drop[1], { steps: 4 });
    if (pause) await pause(b);
    await page.mouse.up();
    if (reject) {
      await b.locator('xpath=self::*[@data-hover="' + reject + '"]').waitFor();
      return before;
    }
    try {
      await page.waitForFunction(previous =>
        document.querySelector('[data-example="logic-proof-studio"]').dataset.revision !== previous, before, {timeout: 3500});
    } catch (error) {
      throw Error(`Drag ${source} → ${target}: ${await work.locator('[role=status]').textContent()}`, {cause:error});
    }
    return before;
  };
}

export default async function ({ page, work, assert, perform }) {
  const drag = dragDriver(page, work);
  const tex = selector => work.locator(selector).locator('[data-tex]').evaluateAll(nodes => nodes.map(node => node.dataset.tex));
  const room = '.ps-bench';
  const put = (rule, target = room) => drag('[data-shelf=' + rule + '][data-side=out]', target, { blank: target === room });
  assert.equal(await work.locator('[data-port=goal]').count(),1);
  assert.equal(await work.locator('[data-tex^="?"]').count(),0);
  await drag('[data-shelf=andI][data-side=handle]', '.ps-bench', { blank:true, grab:[.78,.5] });
  await drag('[data-ref=given0]', '[data-port="b1:0"]', { grab:[.18,.5], drop:[-.12,.5],
    pause: async target => assert.equal(await target.getAttribute('data-hover'), 'yes') });
  await drag('[data-ref=given1]', '[data-port="b1:1"]');
  assert.deepEqual(await tex('[data-port=b1]'), ['A', '\\land', 'B']);
  await drag('[data-port=b1]', '[data-port=goal]');
  assert.equal(await work.locator(room).getAttribute('data-solved'), 'true');
  assert.equal(await work.locator('.ps-goal').getAttribute('data-complete'),'true');
  assert.equal(await work.locator('[data-port=goal]').count(),1);
  await perform(() => work.locator('[data-action=undo]').click());
  assert.equal(await work.locator('.ps-goal').getAttribute('data-complete'),'false');
  await perform(() => work.locator('[data-action=redo]').click());
  await perform(() => work.locator('select').selectOption('implication'));
  await put('arrowE');
  await drag('[data-ref=given0]', '[data-port="b1:0"]');
  assert.deepEqual(await tex('[data-port="b1:1"]'), ['P']);
  const unchanged = await drag('[data-ref=given2]', '[data-port="b1:1"]', { reject: 'shape' });
  assert.equal(await work.getAttribute('data-revision'), unchanged);
  await drag('[data-port="b1:0"]', room, { blank: true });
  assert.equal(await work.locator('[data-port="b1:1"] .ps-meta').count(),1);
  await put('andI');
  await drag('[data-shelf=andL][data-side=in]', '[data-port=b3]');
  await drag('[data-ref=given1]', '[data-port="b3:0"]');
  assert.deepEqual(await tex('[data-port=b4]'), ['P']);
  await drag('[data-port="b3:0"]', room, { blank: true });
  assert.equal(await work.locator('[data-port=b4] .ps-meta').count(),1);
  const choice = name => perform(() => work.locator('select').selectOption(name));
  const ref = name => '[data-ref="' + name + '"]';
  const port = name => '[data-port="' + name + '"]';
  const solved = () => work.locator(room).getAttribute('data-solved');
  const bounds = () => work.locator(room).evaluate(node => {
    const box = node.getBoundingClientRect();
    return [box.x + scrollX, box.y + scrollY, box.width, box.height];
  });

  await choice('2');
  const before = await bounds();
  await put('arrowI', port('goal'));
  await put('andI', port('b1:0'));
  await put('andR', port('b2:0'));
  await put('andL', port('b2:1'));
  await drag(ref('b1:0'), port('b3:0'));
  await drag(ref('b1:0'), port('b4:0'));
  assert.equal(await solved(), 'true');
  assert.deepEqual(await bounds(), before);

  await choice('3');
  await put('arrowI', port('goal'));
  await put('arrowI', port('b1:0'));
  await drag(ref('b1:0'), port('b2:0'));
  assert.equal(await solved(), 'true');
  await drag('[data-copy=b1]', room, { blank: true });
  assert.equal(await work.locator('[data-piece=b4]').count(), 1);

  await choice('5');
  await put('arrowI', port('goal'));
  await put('orE', port('b1:0'));
  await drag(ref('b1:0'), port('b2:0'));
  await put('orR', port('b2:1'));
  await put('orL', port('b2:2'));
  const scopeReject = await drag(ref('b2:1'), port('b5:0'), { reject: 'scope' });
  assert.equal(await work.getAttribute('data-revision'), scopeReject);
  await drag(ref('b2:1'), port('b4:0'));
  await drag(ref('b2:2'), port('b5:0'));
  assert.equal(await solved(), 'true');
  await perform(() => work.locator('[data-action=undo]').click());
  assert.equal(await solved(), 'false');
  await perform(() => work.locator('[data-action=redo]').click());
  assert.equal(await solved(), 'true');
  await choice('free');
  assert.equal(await work.locator(port('goal')).count(), 0);
  await put('andI');
  await perform(() => work.locator('[data-action=zoom]').click());
  await drag('[data-formula-source="atom:A"]', '[data-port="b1:0"] [data-slot="b1/X"]');
  assert.deepEqual(await tex(port('b1:0')), ['A']);
  await drag('[data-formula-source="atom:A"]', port('b1:0'));
  assert.equal(await work.locator(port('b1:0')).getAttribute('data-filled'), 'false');
  await drag('[data-pin-control="b1/X"]', '[data-formula-target=tray]');
  assert.equal(await work.locator(port('b1:0')).locator('.ps-meta').count(),1);
  await drag('[data-formula-source="frame:and"]', '[data-formula-target=tray]');
  await drag('[data-formula-source="atom:A"]', '[data-formula-target$=":l"]');
  await drag('[data-formula-source="atom:B"]', '[data-formula-target$=":r"]');
  const constructed = await work.locator('[data-formula-source^="scrap:"]:has(> .ps-edit-term)').first().getAttribute('data-formula-source');
  await drag('[data-formula-source="' + constructed + '"]', '[data-formula-target=context]');
  assert.deepEqual(await tex('[data-ref]'), ['A','\\land','B']);
  assert.equal(await work.locator('[data-piece=b1]').getAttribute('data-verified'), 'false');
}
