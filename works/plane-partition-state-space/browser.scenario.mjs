import { checkPlayback, observePlayback } from '../../tests/playback-observation.mjs';

export default async function ({ page, work, assert, width, browserName, checkBackground }) {
  const sculpture = work.locator('.ps-sculpture');
  const atlas = work.locator('.ps-atlas');
  const node = key => work.locator(`[data-node="${key}"]`);
  const active = () => work.getAttribute('data-current');
  const pin = work.locator('[data-pin]:visible').first();
  const button = selector => work.locator(`button[${selector}]`);
  const reset = button('data-reset');
  const reference = button('data-reference');
  const palette = work.locator('select[data-palette]');
  const traveller = work.locator('[data-traveller]');
  const latest = '2,2,1,0';
  const initial = '2,1,1,0';

  await sculpture.waitFor();
  assert.equal(await atlas.locator('[data-node]').count(), 20);
  assert.equal(await atlas.locator('[data-cover]').count(), 32);
  assert.equal(await active(), initial);
  await checkBackground();

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await observePlayback(work, ['[data-mode]', '[data-reset]', 'button[data-reference]', 'select[data-palette]'],
    ['.ps-layout', '.ps-sculpture', '.ps-atlas', '.ps-comparison']);
  await pin.scrollIntoViewIfNeeded();
  if (width === 390 && browserName === 'chromium') {
    const hit = await pin.boundingBox();
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: hit.x + hit.width / 2, y: hit.y + hit.height / 2 }],
    });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
  } else {
    await pin.click();
  }
  await page.waitForFunction(() => {
    const progress = Number(document.querySelector('.ps-studio').dataset.phase);
    return progress > .1 && progress < .9;
  });
  assert.equal(await active(), latest);
  assert.equal(await node(latest).getAttribute('aria-pressed'), 'true');
  const animatedY = Number(await traveller.getAttribute('cy'));
  assert(animatedY > 174 && animatedY < 221);
  assert.equal(await work.locator('[data-difference] polygon').count(), 3);
  await page.waitForFunction(() => document.querySelector('.ps-studio').dataset.phase === '1');
  assert.equal(await traveller.getAttribute('cy'), '174');
  assert.equal(await work.locator('[data-difference] polygon').count(), 0);
  assert.deepEqual((await checkPlayback(page, assert)).labels, []);

  await reference.press('Space');
  await node('2,1,1,1').click();
  assert.equal(await node(latest).getAttribute('data-relation'), 'same');
  assert.equal(await node('2,1,1,1').getAttribute('data-relation'), 'apart');
  assert.equal(await node(initial).getAttribute('data-relation'), 'below');
  assert.equal(await node('2,2,2,2').getAttribute('data-relation'), 'above');
  assert.equal(await work.locator('[data-comparison]').textContent(), '互いにない箱がある');
  await palette.selectOption('obsidian');
  assert.equal(await active(), '2,1,1,1');
  assert.equal(await work.getAttribute('data-reference'), latest);
  assert.equal(await work.getAttribute('data-palette'), 'obsidian');

  await node('2,1,1,1').press('ArrowDown');
  await page.keyboard.press('Enter');
  assert.equal(await work.getAttribute('data-volume'), '4');
  await button('data-mode="-1"').press('Enter');
  await pin.press('Space');
  await pin.press('Space');
  assert.equal(await work.getAttribute('data-volume'), '2');
  assert(await work.evaluate(root => root.contains(document.activeElement)));
  await reset.press('Enter');
  assert.equal(await active(), initial);
  assert.equal(await work.getAttribute('data-reference'), '');
  assert.equal(await work.getAttribute('data-palette'), 'mineral');
  assert.equal(await work.getAttribute('data-phase'), '1');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await pin.press('Enter');
  assert.equal(await active(), latest);
  assert.equal(await work.getAttribute('data-phase'), '1');
  await reset.press('Space');
  await node('2,2,2,2').click();
  assert.equal(await work.locator('[data-pin]:visible').count(), 0);
  await button('data-mode="-1"').click();
  assert.equal(await work.locator('[data-pin]:visible').count(), 1);
  await reset.press('Space');
  await checkBackground();

  // A stale disposer must not empty a newer mount on the same host.
  assert(await page.evaluate(async () => {
    const { mount } = await import('./view.js');
    const host = document.createElement('div');
    const first = await mount(host);
    host.querySelector('[data-node="2,2,1,0"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    first.destroy();
    if (host.childElementCount || host.dataset.ready) return false;
    const next = await mount(host);
    first();
    const intact = host.dataset.ready === 'true' && host.childElementCount > 0;
    next();
    return intact && !host.childElementCount && !host.dataset.ready;
  }));
}
