import { checkPlayback, observePlayback } from '../../tests/playback-observation.mjs';

export default async function ({ page, work, assert, width, browserName, checkBackground }) {
  const before = work.locator('[data-panel="before"]');
  const after = work.locator('[data-panel="after"]');
  const play = work.locator('[data-play]');
  const reset = work.locator('[data-reset]');
  const result = work.locator('[data-equation]');
  const matching = panel => panel.locator('[data-selected]');
  const terminal = (panel, i) => panel.locator(`[data-terminal="${i}"]`);
  const maskIs = async mask => assert.equal(await work.getAttribute('data-mask'), String(mask));
  const ratioIs = async label => {
    assert.equal(await result.getAttribute('aria-label'), label);
    await page.waitForFunction(() => {
      const data = document.querySelector('.dc-studio [data-equation]').dataset;
      return data.mathState === 'ready' && data.renderedTex === data.tex;
    });
  };

  await maskIs(0);
  await ratioIs('置換前 23、置換後 1、倍率 23');
  assert.equal(await matching(before).count(), 2);
  assert.equal(await matching(after).count(), 4);
  const beforeEdge = before.locator('[data-ring="0"]');
  assert.equal(await beforeEdge.getAttribute('data-selected'), '');
  await before.locator('[data-next]').press('Space');
  assert.equal(await beforeEdge.getAttribute('data-selected'), null);
  assert.equal(await before.locator('[data-choice]').textContent(), '2 / 2');
  await checkBackground();

  const first = terminal(before, 0);
  await first.scrollIntoViewIfNeeded();
  if (width === 390 && browserName === 'chromium') {
    const hit = await first.boundingBox();
    assert(hit.width > 36);
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart', touchPoints: [{ x: hit.x + hit.width / 2, y: hit.y + hit.height / 2 }],
    });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
  } else {
    await first.click();
  }
  await maskIs(1);
  assert.equal(await terminal(after, 0).getAttribute('aria-pressed'), 'true');
  assert.equal(await matching(after).count(), 0);
  await ratioIs('置換前 0、置換後 0、倍率 23');

  await terminal(after, 1).press('Enter');
  await maskIs(3);
  await ratioIs('置換前 5、置換後 5/23、倍率 23');
  assert.equal(await after.locator('[data-ring="0"]').getAttribute('data-selected'), '');
  assert.equal(await after.locator('[data-spoke][data-selected]').count(), 2);
  assert.equal(await before.locator('[data-ring="2"]').getAttribute('data-selected'), '');
  assert.equal(await terminal(before, 1).getAttribute('aria-pressed'), 'true');

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await observePlayback(work, ['[data-play]', '[data-reset]', '[data-next]', 'select'],
    ['.dc-diagrams', '.dc-result', '.dc-options'], ['[data-reading]', '[data-equation]']);
  const step = after.locator('[data-ring="0"]');
  const oldX = await beforeEdge.getAttribute('x1');
  const endX = await step.getAttribute('x1');
  const traveller = after.locator('[data-weight="0"]');
  const endWeight = await traveller.getAttribute('y');
  assert.equal(await traveller.textContent(), '3/23');
  const pinned = await terminal(after, 0).getAttribute('transform');
  await play.press('Enter');
  await page.waitForFunction(() => {
    const t = Number(document.querySelector('.dc-studio').dataset.phase);
    return t > .3 && t < .64;
  });
  const mid = Number(await step.getAttribute('x1'));
  assert(mid > Number(oldX) && mid < Number(endX));
  assert.equal(await beforeEdge.getAttribute('x1'), oldX);
  assert.equal(await terminal(after, 0).getAttribute('transform'), pinned);
  assert.equal(await traveller.textContent(), '3');
  assert.notEqual(await traveller.getAttribute('y'), endWeight);
  await maskIs(3);
  await page.waitForFunction(() => document.querySelector('.dc-studio').dataset.phase === '1');
  assert.equal(await step.getAttribute('x1'), endX);
  assert.equal(await traveller.getAttribute('y'), endWeight);
  assert.equal(await traveller.textContent(), '3/23');
  const stability = await checkPlayback(page, assert);
  assert.deepEqual(stability.labels, []);
  assert.deepEqual(stability.text, []);
  assert(await play.evaluate(button => button === document.activeElement));

  await play.press('Space');
  await terminal(after, 2).press('Space');
  await terminal(after, 3).press('Space');
  await maskIs(15);
  assert.equal(await matching(before).count(), 0);
  await ratioIs('置換前 1、置換後 1/23、倍率 23');
  await after.locator('[data-next]').press('Enter');
  assert.equal(await after.locator('[data-choice]').textContent(), '2 / 2');
  await work.locator('select[data-palette]').selectOption('botanical');
  assert.equal(await work.getAttribute('data-palette'), 'botanical');
  assert.equal(await after.locator('[data-choice]').textContent(), '2 / 2');
  await work.locator('select[data-preset]').selectOption('1');
  await maskIs(15);
  await ratioIs('置換前 1、置換後 1/2、倍率 2');
  await reset.press('Enter');
  assert.equal(await work.getAttribute('data-palette'), 'mineral');
  assert.equal(await work.getAttribute('data-phase'), '1');
  await maskIs(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await play.press('Enter');
  assert.equal(await work.getAttribute('data-phase'), '1');
  await ratioIs('置換前 23、置換後 1、倍率 23');
  await checkBackground();

  // A stale disposer must not empty a newer mount on the same host.
  assert(await page.evaluate(async () => {
    const { mount } = await import('./view.js');
    const host = document.createElement('div');
    const first = await mount(host);
    host.querySelector('[data-play]').click();
    first.destroy();
    if (host.childElementCount || host.dataset.ready) return false;
    const next = await mount(host);
    first();
    const intact = host.dataset.ready === 'true' && host.childElementCount > 0;
    next();
    return intact && !host.childElementCount && !host.dataset.ready;
  }));
}
