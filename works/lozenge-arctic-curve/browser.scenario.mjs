import { checkWorkBackground } from '../../tests/work-background.mjs';

export default async function ({ page, work, assert }) {
  const canvas = work.locator('canvas');
  const seed = name => work.getAttribute(`data-${name}`);
  const pixels = () => canvas.evaluate(element => element.toDataURL());
  const status = work.locator('[data-status]');
  const palette = work.getByRole('combobox', { name: '配色' });
  const sample = work.getByRole('button', { name: '別の標本' });
  const reset = work.getByRole('button', { name: 'リセット' });
  const bounds = () => work.evaluate(element => {
    const rect = node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return [x + scrollX, y + scrollY, width, height];
    };
    return [element, ...element.querySelectorAll('canvas,.arctic-controls,.arctic-controls > *'), document.querySelector('.work-interpretation')].map(rect);
  });
  const assertStable = async expected => {
    const actual = await bounds();
    assert.equal(actual.length,expected.length);
    actual.forEach((rect,index) => rect.forEach((value,dimension) => {
      assert(Math.abs(value - expected[index][dimension]) < .25, `layout changed for item ${index}, dimension ${dimension}`);
    }));
  };
  const waitForSize = n => page.waitForSelector(`[data-example="lozenge-arctic-curve"][data-size="${n}"]:not([aria-busy])`);
  const local = work.locator('[data-local]');

  assert.equal(await seed('size'), '32');
  assert.equal(await seed('tiles'), '3072');
  assert.match(await status.textContent(), /合流/);
  const original = await pixels();
  await checkWorkBackground(work);
  await canvas.scrollIntoViewIfNeeded();
  const initialBounds = await bounds();

  await palette.selectOption('Obsidian');
  assert.equal(await seed('seed'), '4029');
  assert.notEqual(await pixels(), original);
  await palette.selectOption('Mineral');
  assert.equal(await pixels(), original);

  await canvas.focus();
  await canvas.press('Enter');
  await page.waitForSelector('.arctic [data-local] i');
  const middle = await local.textContent();
  const box = await canvas.boundingBox();
  await page.mouse.move(box.x+box.width/2, box.y+box.height/2);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.948, box.y+box.height/2, {steps: 6});
  await page.waitForFunction(previous => document.querySelector('.arctic [data-local]').textContent !== previous, middle);
  await page.mouse.up();
  await canvas.press('Escape');
  assert.equal(await pixels(), original);
  await assertStable(initialBounds);

  const size = work.getByRole('combobox', { name: '一辺の菱形の枚数' });
  await size.evaluate(select => { select.value = '44'; select.dispatchEvent(new Event('change')); });
  await page.waitForSelector('[data-example="lozenge-arctic-curve"][aria-busy="true"]');
  assert.equal(await pixels(), original, 'keep the previous tiled surface visible while computing');
  await assertStable(initialBounds);
  await reset.click();
  assert.equal(await pixels(), original);
  assert.equal(await work.getAttribute('aria-busy'), null);

  await size.selectOption('12');
  await waitForSize(12);
  assert.equal(await seed('tiles'), '432');
  const twelve = await pixels();
  await sample.focus();
  await sample.press('Space');
  await page.waitForSelector('[data-example="lozenge-arctic-curve"][data-seed="4030"]');
  assert(await sample.evaluate(button => document.activeElement === button));
  assert.notEqual(await pixels(), twelve);

  await work.locator('summary').click();
  await work.locator('[data-seed]').fill('4029');
  await work.getByRole('button', { name: 'この種で生成' }).click();
  await page.waitForSelector('[data-example="lozenge-arctic-curve"][data-seed="4029"]');
  assert.equal(await pixels(), twelve);
  await work.locator('summary').click();
  await reset.click();
  await assertStable(initialBounds);
  assert.equal(await pixels(), original);

  await page.setViewportSize({ width: 375, height: 812 });
  await canvas.scrollIntoViewIfNeeded();
  const mobile = await canvas.boundingBox();
  assert(mobile.width >= 270 && mobile.width <= 375 && mobile.height >= 220);
  assert(await page.evaluate(() => document.documentElement.scrollWidth === window.innerWidth));
  const touch = await page.context().browser().newContext({ viewport: { width: 375, height: 812 }, hasTouch: true });
  try {
    const phone = await touch.newPage();
    await phone.goto(page.url());
    const board = phone.locator('.arctic-image');
    await board.scrollIntoViewIfNeeded();
    const touchBox = await board.boundingBox();
    await board.tap({position: {x: touchBox.width / 2, y: touchBox.height / 2}});
    await phone.waitForSelector('.arctic [data-local] i');
  } finally {
    await touch.close();
  }
  await checkWorkBackground(work);
}
