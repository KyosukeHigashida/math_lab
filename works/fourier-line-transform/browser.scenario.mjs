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
  const w=await work.getAttribute('data-width'),s=await work.getAttribute('data-spectrum-scale');
  const value=()=>e('[data-frequency][data-k="2"]').getAttribute('data-re').then(Number);
  const v=await value();
  await e('[data-spectrum]').click();assert(Math.abs(await value()-v/12)<1e-12);
  assert.equal(await work.getAttribute('data-spectrum-scale'),s);
  await e('[data-spectrum]').click();
  await e('[data-expand]').click();await e('[data-expand]').click();
  assert.equal(await work.getAttribute('data-period'),'48');assert.equal(await work.getAttribute('data-width'),w);
  const xi=+(await e('[data-frequency][data-k="2"]').getAttribute('data-frequency'));
  assert(Math.abs(xi-Math.PI/12)<1e-12);
  for(const kind of ['box','tent','modulated','gaussian']){
    await e('[data-kind="'+kind+'"]').click();
    assert.equal(await work.getAttribute('data-kind'),kind);
  }
  await drag(page,h('width'),10,0);
  assert.notEqual(await work.getAttribute('data-width'),w);
  await drag(page,h('center'),-16,0);await drag(page,h('modulation'),-4,-12);
  await e('[data-scene=inverse]').click();
  await e('.f-secondary summary').click();await e('[data-period]').selectOption('5');
  assert.equal(await work.getAttribute('data-spacing'),'0');
  await e('[data-play]').click();
  assert.equal(await e('[data-result]').count(),1);
  assert.equal(await work.getAttribute('data-direction'),'inverse');
  await e('[data-reset]').click();
  assert.equal(await e('[data-seam]').count(),1);
  assert.equal(await work.getAttribute('data-period'),'12');

  await page.emulateMedia({reducedMotion:'no-preference'});
  await e('[data-expand]').click();
  await page.waitForFunction(()=>{const v=Number(document.querySelector('[data-example]').dataset.displayPeriod);return v>13&&v<23;});
  const actual=await work.evaluate(root=>{
    const frequency=root.querySelector('[data-frequency][data-k="2"]');
    return {xi:+frequency.dataset.frequency,L:+root.dataset.displayPeriod};
  });
  assert(Math.abs(actual.xi-4*Math.PI/actual.L)<1e-12);
  assert.equal(await work.getAttribute('data-width'),w);
  await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.displayPeriod==='24');
  await page.emulateMedia({reducedMotion:'reduce'});
}
