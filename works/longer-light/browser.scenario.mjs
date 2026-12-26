export default async function ({ page, work, assert, settle, checkBackground }) {
  const el = id => work.locator('#' + id);
  const read = text => page.waitForFunction(t => document.querySelector('[data-example] > div').shadowRoot
    .getElementById('read').textContent.includes(t), text);
  const press = name => work.getByRole('button', { name, exact: true }).click();
  const finish = () => el('tune').fill('1000');

  // Nobody runs until a light is chosen.
  assert.match(await el('hint').textContent(), /先に着くと思うほう/);
  await press('青が先');
  await finish();
  await read('白が先着');
  assert.equal(await work.getAttribute('data-prediction'), 'surprised');
  assert.match(await el('hint').textContent(), /先に着いたのは、遠回りした白/);
  await el('reset').click();
  assert.equal(await work.getAttribute('data-prediction'), null);
  await press('白が先');
  await finish();
  await read('白が先着');
  assert.equal(await work.getAttribute('data-prediction'), 'right');

  // Every control stays inside the plate, at its longest labels.
  assert(await work.evaluate(root => {
    const stage = root.firstElementChild.shadowRoot, edge = root.getBoundingClientRect().right;
    return [...stage.querySelectorAll('.tools button')].every(button => button.getBoundingClientRect().right <= edge);
  }), 'a control leaves the plate');

  // Moving the goal changes both paths.
  await el('art').scrollIntoViewIfNeeded();
  const art = await el('art').boundingBox();
  assert(art.width >= 240 && art.height >= 180);
  const before = await el('read').textContent();
  await page.mouse.click(art.x + art.width * .3, art.y + art.height * .85);
  await finish();
  await page.waitForFunction(t => document.querySelector('[data-example] > div').shadowRoot
    .getElementById('read').textContent !== t, before);

  await press('解説');
  for (const title of ['いちばん短い道は、直線', 'オレンジの側では、遅くなる', '遅い側を、短く抜ける', '曲がりすぎると、損', '谷の底で、光は折れる']) {
    assert.equal(await el('noteTitle').textContent(), title);
    await page.waitForTimeout(120);
    await el('noteNext').click();
  }
  assert.equal(await el('notes').isVisible(), false);
  assert.match(await el('hint').textContent(), /先に着くと思うほう/);
  await work.locator('#chapters button').nth(1).click();
  // Near: straight wins. Far: the detour wins. Between them, a tie.
  for (const [name, result, reason] of [
    ['近く', 'まっすぐが先着', /手間を取り返せません/],
    ['同着', '同時に到着', /分かれ目/],
    ['遠く', '寄り道が先着', /長く走れます/],
  ]) {
    await press(name);
    await read(result);
    await page.waitForFunction(source => new RegExp(source).test(document.querySelector('[data-example] > div')
      .shadowRoot.getElementById('hint').textContent), reason.source);
  }
  await el('tune').fill('0');
  await read('まっすぐが先着');
  // The notes step through the picture, then hand the controls back.
  const walk = async titles => {
    await press('解説');
    for (const [i, title] of titles.entries()) {
      assert.equal(await el('noteTitle').textContent(), title);
      assert.equal(await el('actions').isVisible(), false);
      assert.equal(await el('actions').locator('[aria-expanded]').getAttribute('aria-expanded'), 'true');
      await page.waitForTimeout(150);
      await press(i === titles.length - 1 ? '閉じる' : '次へ');
    }
    assert.equal(await el('notes').isVisible(), false);
    assert.equal(await el('actions').isVisible(), true);
    assert.equal(await el('actions').locator('[aria-expanded]').getAttribute('aria-expanded'), 'false');
  };
  await walk(['光は、円く広がる', '速い側で、先へ伸びる', '斜めの直線は、円の集まり', 'ゴールに届く、一本']);
  await work.locator('#chapters button').nth(2).click();
  await read('長い波');
  await el('tune').fill('1000');
  await read('短い波');
  await press('全経路');
  await read('全経路');
  await press('干渉');
  // Scrubbing the wavelength costs a fixed, small number of strokes at every setting.
  const strokes = await page.evaluate(async () => {
    const rail = document.querySelector('[data-example] > div').shadowRoot.getElementById('tune');
    const own = CanvasRenderingContext2D.prototype.stroke, counts = [];
    let n = 0;
    CanvasRenderingContext2D.prototype.stroke = function (...args) { n++; return own.apply(this, args); };
    for (let i = 0; i < 90; i++) {
      rail.value = (i * 377) % 1001;
      rail.dispatchEvent(new Event('input'));
      n = 0;
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      counts.push(n);
    }
    CanvasRenderingContext2D.prototype.stroke = own;
    return Math.max(...counts);
  });
  assert(strokes > 0 && strokes < 400, `${strokes} strokes in two frames`);
  await press('解説');
  await press('次へ');
  assert.equal(await el('noteTitle').textContent(), '波長は、波ひとつ分の長さ');
  assert.equal(await el('noteInk').isVisible(), true);
  await press('次へ');
  await press('次へ');
  await page.waitForFunction(() => document.querySelector('[data-example] > div').shadowRoot
    .getElementById('probeText').textContent.includes('強め合う'));
  await press('次へ');
  await page.waitForFunction(() => document.querySelector('[data-example] > div').shadowRoot
    .getElementById('probeText').textContent.includes('打ち消し合う'));
  await el('noteClose').click();
  assert.equal(await el('notes').isVisible(), false);
  await work.locator('#chapters button').first().click();
  assert.match(await el('hint').textContent(), /先に着くと思うほう/);
  // Double-clicking and dragging over labels selects nothing; the page's prose stays selectable.
  for (const id of ['hint', 'read', 'from']) await el(id).dblclick();
  const label = await el('hint').boundingBox();
  await page.mouse.move(label.x + 5, label.y + 5);
  await page.mouse.down();
  await page.mouse.move(label.x + label.width - 5, label.y + label.height - 5, { steps: 5 });
  await page.mouse.up();
  assert.equal(await page.evaluate(() => getSelection().toString()), '');
  assert.notEqual(await page.evaluate(() => {
    const prose = [...document.querySelectorAll('p')].find(p => p.textContent.includes('先に着くのは'));
    return getComputedStyle(prose).userSelect;
  }), 'none');
  await settle();
  await checkBackground();
}
