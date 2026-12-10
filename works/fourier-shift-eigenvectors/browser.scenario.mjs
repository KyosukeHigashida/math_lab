async function drag(page,control,dx,dy) {
  await control.scrollIntoViewIfNeeded();
  const box=await control.boundingBox(), x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+dx,y+dy,{steps:7});
  await page.mouse.up();
}

export default async function ({page,work,assert}) {
  const hit=id=>work.locator(`[data-handle="${id}"]`);
  const choose=(id,value)=>work.locator(id).selectOption(value);
  const match=expected=>work.getAttribute('data-match').then(actual=>assert.equal(actual,String(expected)));
  const stage=work.locator('.f-canvas');
  const before=await stage.boundingBox();
  await work.locator('[data-shift]').click();
  await choose('[data-fit]','2');
  await match(false);
  assert.equal(await work.locator('[data-difference]').count(),7);
  for(const size of ['6','8','12']){
    await choose('[data-size]',size);
    await choose('[data-example-choice]','-1');
    const seed=work.locator('[data-value="0"]');
    const previous=await seed.getAttribute('data-im');
    await drag(page,hit('amplitude'),-3,-10);
    assert.notEqual(await seed.getAttribute('data-im'),previous);
    await match(true);
    await drag(page,hit('value:3'),5,-12);
    await match(false);
    await choose('[data-example-choice]','1');
    await match(true);
  }
  await work.locator('[data-mode=seam]').click();
  await choose('[data-size]','8');
  const snapshot=()=>work.locator('[data-sample]').evaluateAll(nodes=>nodes.map(e=>[e.dataset.sample,e.dataset.re,e.dataset.im]));
  const start=await snapshot();
  await work.locator('[data-bend]').click();
  await match(false);
  assert.equal(await work.locator('[data-seam-difference]').count(),1);
  assert.deepEqual(await snapshot(),start);
  await choose('[data-root]','1');
  await match(true);
  assert.equal(await work.locator('[data-sample]').count(),8);
  await drag(page,hit('r'),0,-9);
  await match(false);
  await choose('[data-root]','1');
  await work.locator('[data-bend]').click();
  assert.equal(await work.getAttribute('data-closed'),'false');
  assert.equal(await work.locator('[data-sample]').count(),9);
  await work.locator('[data-reset]').click();
  await stage.press('ArrowUp');
  await match(false);
  const after=await stage.boundingBox();
  assert.equal(after.height,before.height);
  assert.equal(after.width,before.width);
}
