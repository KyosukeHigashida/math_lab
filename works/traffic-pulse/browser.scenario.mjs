export default async function ({ page, work, assert }) {
  const road = work.locator('[data-road]');
  const bounds = await road.boundingBox();
  const x = (cell) => bounds.x + (cell + 0.5) * bounds.width / 36;
  const y = bounds.y + 40 * bounds.height / 368;
  await page.mouse.move(x(7), y);
  await page.mouse.down();
  await page.mouse.move(x(5), y, { steps: 5 });
  await page.mouse.up();
  assert.equal(await work.getAttribute('data-cars'), '19');
  assert.match(await work.locator('[data-observation]').textContent(), /車の場所を移しました/);
  await page.mouse.click(x(7), y);
  assert.equal(await work.getAttribute('data-cars'), '20');
  await road.press('Enter');
  assert.equal(await work.getAttribute('data-cars'), '19');
  const state = await work.getAttribute('data-jam-tails');
  assert.ok(state.length);
  await road.press('Space');
  assert.equal(await work.getAttribute('data-tick'), '1');
  assert.equal(await work.getAttribute('data-tracked-car'), '21');
  assert.equal(await work.getAttribute('data-track-length'), '2');
  await work.getByRole('combobox', { name: '速さ' }).selectOption('210');
  await work.evaluate(async root => {
    await document.fonts.ready;
    const nodes = [root.querySelector('canvas'), root.querySelector('[data-play]'),
      root.querySelector('[data-reset]'), document.querySelector('.work-interpretation')];
    const measure = () => nodes.flatMap(node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return [x + scrollX, y + scrollY, width, height];
    });
    const baseline = measure();
    let frame;
    let maximum = 0;
    const sample = () => {
      maximum = Math.max(maximum, ...measure().map((value, index) => Math.abs(value - baseline[index])));
      frame = requestAnimationFrame(sample);
    };
    sample();
    window.endRoadStability = () => {
      cancelAnimationFrame(frame);
      return maximum;
    };
  });
  await work.getByRole('button', { name: '走らせる' }).click();
  await page.waitForFunction(previous => {
    const data = document.querySelector('[data-example]').dataset;
    return Number(data.tick) >= 3 && data.jamTails !== previous;
  }, state);
  await work.getByRole('button', { name: '停止' }).click();
  const stopped = await work.getAttribute('data-tick');
  await page.waitForTimeout(260);
  assert.equal(await work.getAttribute('data-tick'), stopped);
  assert.equal(await work.getAttribute('data-cars'), '19');
  await work.getByRole('button', { name: '初期配置' }).click();
  assert.equal(await work.getAttribute('data-tick'), '0');
  await road.press('KeyT');
  assert.equal(await work.getAttribute('data-tracked-car'), '12');
  assert.equal(await work.getAttribute('data-track-length'), '1');
  await page.evaluate(() => new Promise(requestAnimationFrame));
  const maximum = await page.evaluate(() => window.endRoadStability());
  assert(maximum <= 1, `road, controls and interpretation moved by ${maximum} CSS px`);
  await road.press('Space');
  await road.press('Space');
  await road.scrollIntoViewIfNeeded();
  const history = await road.boundingBox();
  await page.mouse.click(history.x + (7.5 / 36) * history.width, history.y + (123 / 368) * history.height);
  assert.equal(await work.getAttribute('data-probe-age'), '2');
  assert.equal(await work.getAttribute('data-probe-cell'), '7');
  assert.equal(await work.getAttribute('data-probe-kind'), 'tail');
  assert(await work.getAttribute('data-tracked-car'));
  await road.press('ArrowLeft');
  assert.equal(await work.getAttribute('data-probe-cell'), '6');
  assert.equal(await work.getAttribute('data-probe-kind'), 'empty');
  await road.press('ArrowUp');
  assert.equal(await work.getAttribute('data-probe-age'), '1');
  await road.press('ArrowUp');
  await road.press('ArrowUp');
  assert.equal(await work.getAttribute('data-probe-age'), '');
}
