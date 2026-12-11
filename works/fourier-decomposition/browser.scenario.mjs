async function drag(page,control,dx,dy) {
  await control.scrollIntoViewIfNeeded();
  const box=await control.boundingBox(), x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+dx,y+dy,{steps:7});
  await page.mouse.up();
}

export default async function ({page,work,assert}) {
  const e=s=>work.locator(s), h=id=>e(`[data-handle="${id}"]`);
  const measure=()=>e('.f-measure').textContent();
  assert.equal(await e('[data-shelf=first] [data-k]').count(),8);
  assert.equal(await e('[data-shelf=first] [data-mini]').count(),64);
  assert.equal(await e('[data-basis]').count(),8);
  const before=await measure();
  await drag(page,h('a:1'),7,9);
  assert.notEqual(await measure(),before);
  await drag(page,h('f:2'),-4,10);
  await e('[data-mode=analysis]').click();
  await e('[data-play]').click();
  assert.equal(await e('[data-average]').count(),1);
  assert.equal(await e('[data-component="1"]').count(),8);
  await e('[data-mode=orth]').click();
  await e('[data-shelf=second] [data-k="1"]').click();
  assert.match(await measure(),/平均 \(1\.000, 0\.000\)/);
  await e('[data-shelf=second] [data-k="2"]').click();
  assert.match(await measure(),/平均 \(-?0\.000, -?0\.000\)/);
  await e('[data-mode=mix]').click();
  const d=await measure();
  await e('[data-shift="1"]').click();assert.notEqual(await measure(),d);
  await e('[data-shift="-1"]').click();assert.equal(await measure(),d);
  await e('[data-circle]').click();assert.equal(await work.getAttribute('data-curve'),'1');
  await e('[data-circle]').click();assert.equal(await work.getAttribute('data-curve'),'0');
  await e('[data-reset]').click();
  await e('.f-secondary summary').click();
  await e('[data-size]').selectOption('12');
  assert.equal(await e('[data-shelf=first] [data-mini]').count(),144);
  assert.equal(await e('[data-coefficient]').count(),12);

  await page.emulateMedia({reducedMotion:'no-preference'});
  const initial=await e('[data-value="0"]').getAttribute('data-re');
  await e('[data-shift="1"]').click();
  await page.waitForFunction(()=>{const d=document.querySelector('[data-example]').dataset;return +d.motion>.15&&+d.motion<1.45;});
  assert.equal(await e('[data-value="0"]').getAttribute('data-re'),initial);
  await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.motion==='3');
  await page.emulateMedia({reducedMotion:'reduce'});
}
