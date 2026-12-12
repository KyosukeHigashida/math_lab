export default async function ({ page, work, assert, width }) {
  const board = work.locator('.radix-board');
  const count = work.locator('[data-count]');
  const play = work.locator('[data-command=play]');
  const phase = (name, level) => page.waitForFunction(({ name, level }) => {
    const root = document.querySelector('[data-example=radix-crystallization]');
    return root.dataset.phase === name && (!level || Number(root.dataset.level) === level);
  }, { name, level });
  const choose = async base => {
    await work.locator('summary').click();
    await work.locator('[data-base="' + base + '"]').click();
  };
  const changeCount = async number => {
    await count.fill(String(number));
    await count.press('Tab');
  };
  const particles = () => board.locator('[data-particle]').evaluateAll(items =>
    items.map(el => el.dataset.particle).sort());
  const digits = () => board.locator('[data-column]').evaluateAll(items =>
    items.map(el => el.dataset.digit).join(''));
  const stableRects = () => work.evaluate(root => {
    return [root, root.querySelector('.radix-controls'), root.querySelector('.radix-board'),
      document.querySelector('.work-introduction'), document.querySelector('.work-interpretation')].map(el => {
      const r = el.getBoundingClientRect();
      return [r.x + scrollX, r.y + scrollY, r.width, r.height];
    });
  });

  await board.scrollIntoViewIfNeeded();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const opening = await stableRects();
  assert.equal(await work.getAttribute('data-phase'), 'scattered');
  assert.equal(await board.locator('[data-particle]').count(), 123);
  assert.equal(await board.locator('[data-group],[data-column]').count(), 0);
  await changeCount(23);
  await phase('scattered');
  const before = await particles();
  assert.equal(before.length, 23);

  await choose(3);
  await phase('gather', 1);
  await play.press('Space');
  const locations = () => board.locator('[data-particle]').evaluateAll(items =>
    items.map(el => [el.getAttribute('cx'), el.getAttribute('cy')]));
  const held = await locations();
  await page.waitForTimeout(150);
  assert.deepEqual(await locations(), held);
  await play.press('Enter');

  await phase('settled', 1);
  assert.equal(await work.getAttribute('data-remainder'), '2');
  assert.equal(await board.locator('[data-level="1"][data-formed="true"]').count(), 7);
  assert.equal(await digits(), '');
  await phase('settled', 2);
  assert.equal(await board.locator('[data-level="2"][data-formed="true"]').count(), 2);
  assert.equal(await board.locator('[data-level="1"][data-formed="true"]').count(), 7);
  const nested = await board.evaluate(svg => {
    const high = [...svg.querySelectorAll('[data-level="2"]')];
    const low = [...svg.querySelectorAll('[data-level="1"]')];
    const each = high.map(parent => low.filter(child => {
      const a = parent.getBBox(), b = child.getBBox();
      return b.x > a.x && b.y > a.y && b.x + b.width < a.x + a.width && b.y + b.height < a.y + a.height;
    }).length);
    return each;
  });
  assert.deepEqual(nested, [3,3]);
  await phase('align');
  assert.equal(await digits(), '');
  assert.deepEqual(await stableRects(), opening);
  await phase('read');
  assert.equal(await digits(), '212');
  assert.deepEqual(await particles(), before);
  assert.deepEqual(await stableRects(), opening);

  await choose(2);
  await phase('unfold');
  assert.deepEqual(await particles(), before);
  await choose(10);
  await phase('unfold');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await phase('read');
  assert.equal(await digits(), '23');
  assert.deepEqual(await particles(), before);
  await choose(2);
  await phase('read');
  assert.equal(await digits(), '10111');

  await choose(10);
  await changeCount(1000);
  await phase('read');
  assert.equal(await digits(), '1000');
  assert.equal(await board.locator('[data-particle]').count(), 1000);
  assert.equal(await board.locator('[data-level="3"]').count(), 1);
  assert.equal(await board.locator('[data-column][data-digit="0"]').count(), 3);
  assert.deepEqual((await particles()).filter(id => before.includes(id)), before);
  const zoom = work.locator('[data-command=zoom]');
  await zoom.press('Enter');
  assert.equal(await board.getAttribute('data-zoom'), 'true');
  await zoom.press('Enter');
  await changeCount(0);
  await phase('read');
  assert.equal(await digits(), '0');
  assert.equal(await board.locator('[data-particle]').count(), 0);
  await work.locator('[data-command=reset]').press('Enter');
  assert.equal(await digits(), '0');
  assert.deepEqual(await stableRects(), opening);

  if (width === 390) {
    const touch = await page.context().browser().newPage({
      viewport: { width: 320, height: 900 }, hasTouch: true, reducedMotion: 'reduce'
    });
    try {
      await touch.goto(page.url());
      const gallery = touch.locator('[data-example=radix-crystallization]');
      await gallery.locator('summary').tap();
      await gallery.locator('[data-base="10"]').tap();
      assert.equal(await gallery.getAttribute('data-phase'), 'read');
      assert.equal(await gallery.locator('[data-column]').count(), 3);
      assert(await gallery.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      await gallery.locator('[data-count]').fill('1200');
      await gallery.locator('[data-count]').press('Tab');
      await gallery.locator('summary').tap();
      await gallery.locator('[data-base="2"]').tap();
      assert.equal(await gallery.locator('[data-particle]').count(), 1200);
      assert.equal(await gallery.locator('[data-column]').count(), 11);
      const weightGap = await gallery.locator('.radix-weight').evaluateAll(items => {
        const boxes = items.map(e => e.getBoundingClientRect());
        return Math.min(...boxes.slice(1).map((box, i) => box.left - boxes[i].right));
      });
      assert(weightGap > 1.8, `weight labels have only ${weightGap}px of separation`);
      const stroke = await gallery.locator('.radix-boundary[data-level="1"]').first()
        .evaluate(el => parseFloat(getComputedStyle(el).strokeWidth));
      assert(stroke < .5, `dense first-level outlines use ${stroke}px`);
      await touch.reload();
      await gallery.locator('[data-command=step]').press('Enter');
      assert.equal(await gallery.getAttribute('data-phase'), 'settled');
      assert.equal(await gallery.locator('[data-column]').count(), 0);
    } finally { await touch.close(); }
  }
}
