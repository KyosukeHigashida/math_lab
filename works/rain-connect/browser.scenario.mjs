import { threshold, thresholds } from './model.js';

export default async function ({ page, work, assert }) {
  const canvas = work.locator('canvas');
  const size = 96;
  const values = thresholds(size, 71);
  const gate = values.indexOf(threshold(values, size));
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  const inset = await canvas.evaluate(element => ({ top: element.clientTop, height: element.clientHeight }));
  await page.mouse.click(
    box.x + (gate % size + 0.5) * box.width / size,
    box.y + inset.top + (Math.floor(gate / size) + 0.5) * inset.height / size,
  );
  await page.waitForSelector('[data-example=rain-connect][data-result=true]');
  await canvas.press('-');
  await page.waitForSelector('[data-example=rain-connect][data-result=false]');
  await canvas.press('Enter');
  await page.waitForSelector('[data-example=rain-connect][data-result=true]');
  await work.locator('[data-act=next]').click();
  assert.notEqual(Number(await work.getAttribute('data-level')), values[gate]);
  await work.locator('[data-act=reset]').click();
  assert.equal(Number(await work.getAttribute('data-level')), values[gate]);
  assert.equal(await work.getAttribute('data-result'), 'false');
}
