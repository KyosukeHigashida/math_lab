export default async function ({ page, work, assert }) {
  const room=work.locator('[data-room]'), map=work.locator('[data-map]');
  const body=work.locator('[data-body]'), center=work.locator('[data-center]');
  await body.scrollIntoViewIfNeeded();
  const from=await body.boundingBox(), bounds=await room.boundingBox();
  await page.mouse.move(from.x+from.width/2,from.y+from.height/2);
  await page.mouse.down();
  await page.mouse.move(bounds.x+bounds.width*.45,bounds.y+bounds.height*.6,{steps:8});
  await page.mouse.up();
  assert.equal(await work.getAttribute('data-allowed'),'false');
  assert.equal(await body.getAttribute('cx'),await center.getAttribute('cx'));
  await work.locator('[data-reset]').click();
  const wall=work.locator('[data-block="1"]');
  const old=await wall.getAttribute('x');
  await wall.press('ArrowLeft');
  assert.notEqual(await wall.getAttribute('x'),old);
  await work.locator('[data-reset]').click();
  await map.scrollIntoViewIfNeeded();
  const target=await map.boundingBox();
  await map.click({position:{x:target.width*5.35/6,y:target.height*.8}});
  await page.waitForSelector('[data-example][data-route="found"]');
  await page.getByText('到着。',{exact:false}).waitFor();
  assert.equal(await work.getAttribute('data-allowed'),'true');
  await work.locator('[data-reset]').click();
  await work.locator('[name=radius]').fill('0.55');
  await map.press('Enter');
  await page.waitForSelector('[data-example][data-route="not-found"]');
}
