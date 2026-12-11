async function drag(page,control,dx,dy) {
  await control.scrollIntoViewIfNeeded();
  const box=await control.boundingBox(), x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+dx,y+dy,{steps:7});
  await page.mouse.up();
}

export default async function ({page,work,assert}) {
  const e=s=>work.locator(s);
  const vectors=()=>e('[data-sample]').evaluateAll(nodes=>nodes.map(v=>[v.dataset.sample,v.dataset.re,v.dataset.im,v.firstElementChild?.getAttribute('x1'),v.firstElementChild?.getAttribute('y1')]));
  const initial=await vectors();
  await e('[data-more]').click();
  assert.deepEqual((await vectors()).filter((_,i)=>i%2===0),initial);
  for(let i=0;i<4;i++)await e('[data-more]').click();
  assert.equal(await e('[data-sample]').count(),256);
  await e('[data-more]').click();assert.equal(await e('[data-sample]').count(),512);
  await e('[data-more]').click();assert.equal(await e('[data-sample]').count(),1024);
  await e('[data-mode=seam]').click();
  assert.equal(await e('[data-seam-difference]').count(),1);
  await e('.f-secondary summary').click();
  await e('[data-k]').selectOption('-2');
  assert.equal(await e('[data-seam-difference]').count(),0);
  await e('[data-bend]').click();await e('[data-bend]').click();
  await e('[data-mode=integral]').click();await e('[data-k]').selectOption('2');
  await e('[data-play]').click();
  assert.equal(await e('[data-coefficient]').count(),1);
  assert.match(await e('.f-measure').textContent(),/0\.5200, 0\.0800/);
  await drag(page,e('[data-handle=components]'),36,0);
  await e('[data-mode=shift]').click();
  assert.equal(await e('[data-difference-limit]').count(),0);
  await drag(page,e('[data-handle=angle]'),9,0);
  assert.notEqual(await work.getAttribute('data-angle'),'0.48');
  await e('[data-mode=difference]').click();
  assert.equal(await work.getAttribute('data-angle'),'0');
  assert.equal(await e('[data-finite-rotation]').count(),0);
  assert.equal(await e('[data-difference-limit]').count(),1);
  await e('[data-mode=spectrum]').click();
  assert.equal(await e('[data-mu]').count(),9);assert.equal(await e('[data-lambda]').count(),9);
  await e('[data-reset]').click();assert.equal(await work.getAttribute('data-mode'),'density');

  await page.emulateMedia({reducedMotion:'no-preference'});
  const old=await vectors();
  await e('[data-more]').click();
  await page.waitForFunction(()=>document.querySelectorAll('[data-sample]').length===16);
  assert.deepEqual((await vectors()).filter((_,j)=>j%2===0),old);
  await page.emulateMedia({reducedMotion:'reduce'});
}
