async function drag(page,control,dx,dy) {
  await control.scrollIntoViewIfNeeded();
  const box=await control.boundingBox(), x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+dx,y+dy,{steps:7});
  await page.mouse.up();
}

export default async function ({page,work,assert}) {
  const e=s=>work.locator(s),h=id=>e(`[data-handle="${id}"]`);
  const end=()=>e('.f-readout').textContent();
  const width=await work.getAttribute('data-width');
  const initial=await end();
  const interval=+(await work.getAttribute('data-spacing'));
  await e('[data-period]').selectOption('2');
  assert.equal(+(await work.getAttribute('data-spacing')),interval/4);
  assert.equal(await work.getAttribute('data-width'),width);
  await e('[data-spectrum]').click();
  assert.equal(await work.getAttribute('data-density'),'false');
  await e('[data-spectrum]').click();
  for(const kind of ['box','tent','modulated','gaussian']){
    await e('[data-shape]').selectOption(kind);
    assert.equal(await work.getAttribute('data-kind'),kind);
    assert.notEqual(await end(),initial);
  }
  await drag(page,h('width'),12,0);
  assert.notEqual(await work.getAttribute('data-width'),width);
  await drag(page,h('center'),-13,0);
  await drag(page,h('modulation'),-4,-12);
  await e('[data-direction=inverse]').click();
  await e('[data-period]').selectOption('5');
  await e('[data-play]').click();
  assert.equal(await work.getAttribute('data-spacing'),'0');
  assert.equal(await work.getAttribute('data-direction'),'inverse');
  assert.equal(await e('[data-result]').count(),1);
  await e('[data-reset]').click();
  assert.equal(await work.getAttribute('data-period'),'12');
  await e('.f-canvas').press('ArrowLeft');
  assert.notEqual(await end(),initial);
}
