export default async function ({ page, work, assert }) {
  const small = work.locator('[data-disk="0"]');
  const middle = work.locator('[data-disk="1"]');
  const target = work.locator('[data-peg="1"]');
  await small.scrollIntoViewIfNeeded();
  const from = await small.boundingBox();
  const to = await target.boundingBox();
  await page.mouse.move(from.x+from.width/2,from.y+from.height/2);
  await page.mouse.down();
  await page.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:8});
  await page.mouse.up();
  await page.waitForSelector('[data-example][data-state="100"]');
  assert.equal(await work.getAttribute('data-moves'),'1');
  await middle.press('Enter');
  assert.equal(await target.getAttribute('data-legal'),'false');
  await target.press('Enter');
  assert.equal(await work.getAttribute('data-state'),'100');
  assert.match(await work.getByRole('status').textContent(),/小さい円盤/);
  await work.locator('[data-node="222"]').press('Enter');
  assert.equal(await work.getAttribute('data-goal'),'222');
  await work.locator('[data-play]').click();
  await page.waitForSelector('[data-example][data-state="222"]');
  assert.match(await work.getByRole('status').textContent(),/最短/);
}
