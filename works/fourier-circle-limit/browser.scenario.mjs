async function drag(page,control,dx,dy) {
  await control.scrollIntoViewIfNeeded();
  const box=await control.boundingBox(), x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+dx,y+dy,{steps:7});
  await page.mouse.up();
}

export default async function ({page,work,assert}) {
  const e=s=>work.locator(s),v=()=>e('[data-sample]').evaluateAll(nodes=>nodes.map(e=>[e.dataset.sample,e.dataset.re,e.dataset.im]));
  const initial=await v();
  await e('[data-more]').click();
  assert.equal(await work.getAttribute('data-size'),'16');
  assert.deepEqual((await v()).filter((_,j)=>j%2===0),initial);
  await drag(page,e('[data-handle=density]'),30,0);
  await e('[data-fewer]').click();
  await e('[data-mode=seam]').click();
  assert.equal(await e('[data-seam-difference]').count(),1);
  await e('[data-k]').selectOption('-2');
  assert.equal(await e('[data-seam-difference]').count(),0);
  await e('[data-bend]').click();
  await e('[data-bend]').click();
  await e('[data-mode=integral]').click();
  await e('[data-k]').selectOption('2');
  await e('[data-cut]').selectOption('4');
  await e('[data-play]').click();
  assert.equal(await e('[data-coefficient]').count(),1);
  assert.match(await e('.f-readout').textContent(),/0\.5200, 0\.0800/);
  await e('[data-mode=shift]').click();
  for(let i=0;i<6;i++)await e('[data-more]').click();
  assert.equal(await work.getAttribute('data-size'),'Infinity');
  await e('[data-play]').click();
  assert.equal(await e('[data-difference-limit]').count(),1);
  await e('[data-reset]').click();
  await e('.f-canvas').press('ArrowRight');
  assert.equal(await work.getAttribute('data-mode'),'density');
}
