async function drag(page,control,dx,dy) {
  await control.scrollIntoViewIfNeeded();
  const box=await control.boundingBox(), x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+dx,y+dy,{steps:7});
  await page.mouse.up();
}

export default async function ({page,work,assert,width}) {
  const e=s=>work.locator(s),h=id=>e(`[data-handle="${id}"]`);
  const spectrum=()=>e('.f-readout').textContent();
  assert.equal(await e('[data-k]').count(),8);
  assert.equal(await e('[data-basis]').count(),8);
  const start=await spectrum();
  await drag(page,h('a:1'),width===390?5:12,12);
  assert.notEqual(await spectrum(),start);
  assert.equal(await e('[data-sum]').count(),8);
  await drag(page,h('f:1'),4,-12);
  await e('[data-mode=analysis]').click();
  await e('[data-play]').click();
  assert.equal(await work.getAttribute('data-step'),'3');
  assert.equal(await e('[data-average]').count(),1);
  await e('[data-mode=orth]').click();
  await e('[data-other]').selectOption('1');
  assert.match(await spectrum(),/平均 \(1\.000, 0\.000\)/);
  await e('[data-other]').selectOption('2');
  assert.match(await spectrum(),/平均 \(-?0\.000, -?0\.000\)/);
  await e('[data-shift="1"]').click();
  await e('[data-circle]').click();
  assert.equal(await e('[data-circle]').getAttribute('aria-pressed'),'true');
  await e('[data-reset]').click();
  await e('.f-canvas').press('ArrowUp');
  assert.notEqual(await spectrum(),start);
  await e('[data-size]').selectOption('12');
  assert.equal(await e('[data-k]').count(),12);
  assert.equal(await e('[data-coefficient]').count(),12);
}
