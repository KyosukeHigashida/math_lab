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
  await e('.f-secondary summary').click();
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
  await e('[data-period]').selectOption('5');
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
  await e('[data-reset]').click();
  const watch=e('[data-watch]');
  const attr=name=>work.getAttribute('data-'+name);
  assert.equal(await attr('watching'),'false');
  await watch.press('Enter');
  assert.equal(await attr('tour-stage'),'return');
  await watch.press('Enter');
  assert.notEqual(await attr('tour-stage'),'return');
  assert.equal(await attr('watching'),'false');
  await e('[data-reset]').click();
  await page.emulateMedia({reducedMotion:'no-preference'});
  // Drive only this document's rendering clock. The runner reuses the page
  // for other works, so no timer shim persists into later documents.
  await page.evaluate(()=>{
    const request=window.requestAnimationFrame, cancel=window.cancelAnimationFrame;
    const callbacks=new Map();
    let handle=0, timestamp=performance.now();
    window.requestAnimationFrame=callback=>{
      callbacks.set(++handle,callback);
      return handle;
    };
    window.cancelAnimationFrame=id=>callbacks.delete(id);
    window.advanceWorkFrame=ms=>{
      timestamp+=ms;
      const pending=[...callbacks.values()];
      callbacks.clear();
      for(const callback of pending)callback(timestamp);
    };
    window.restoreWorkFrame=()=>{
      window.requestAnimationFrame=request;
      window.cancelAnimationFrame=cancel;
      delete window.advanceWorkFrame;
      delete window.restoreWorkFrame;
    };
  });
  const tick=ms=>page.evaluate(ms=>window.advanceWorkFrame(ms),ms);
  await watch.press('Enter');
  await tick(33);
  const layout=await e('.f-canvas').boundingBox();
  await tick(9600);
  assert.equal(await attr('tour-stage'),'frequency-grid');
  const state=await work.evaluate(root=>{
    const point=root.querySelector('[data-frequency][data-k="2"]');
    return {xi:+point.dataset.frequency,L:+root.dataset.displayPeriod,width:+root.dataset.width};
  });
  assert(Math.abs(state.xi-4*Math.PI/state.L)<1e-12);
  assert.equal(state.width,1.08);
  const paused=await attr('tour-time');
  await watch.press('Enter');
  const stop=await attr('tour-time');
  await tick(1000);
  assert.equal(await attr('tour-time'),stop);
  assert(+stop>=+paused);
  await watch.press('Enter');
  await tick(100);
  const resumed=await work.evaluate(node=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
    return node.dataset.tourTime;
  });
  await tick(1600);
  assert.equal(await attr('tour-time'),resumed);
  await page.evaluate(()=>{
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await tick(33);
  assert(+await attr('tour-time')-resumed<180);
  // Use the sustained view after testing the moving finite grid above. The
  // screen coordinate is stable while Playwright dispatches the actual drag.
  await tick(3300);
  assert.equal(await attr('tour-stage'),'continuous-density');
  await e('.f-canvas').evaluate(svg=>svg.scrollIntoView({block:'center'}));
  const liveHandle=await e('[data-handle="center"]').evaluate(node=>node.getBoundingClientRect().toJSON());
  const px=liveHandle.x+liveHandle.width/2,py=liveHandle.y+liveHandle.height/2;
  await page.mouse.move(px,py);
  await page.mouse.down();
  await page.mouse.move(px+8,py-3);
  await page.mouse.up();
  assert.equal(await attr('watching'),'false');
  assert.equal(await attr('tour-stage'),null);
  await watch.click();
  await tick(33);
  assert.equal(await attr('tour-stage'),'return');
  await tick(53000);
  assert(+await attr('tour-lap')>=1);
  const final=await e('.f-canvas').boundingBox();
  assert(Math.abs(final.width-layout.width)<.01);
  assert(Math.abs(final.height-layout.height)<.01);
  await e('[data-reset]').click();
  await page.evaluate(async url=>{
    const {mount}=await import(new URL('view.js',url));
    const node=document.createElement('div');
    node.id='destruction-fixture';
    document.body.append(node);
    node.instance=await mount(node);
    node.querySelector('[data-watch]').click();
  },page.url());
  await tick(33);
  const fixture=page.locator('#destruction-fixture');
  const destroyedAt=await fixture.evaluate(node=>{
    const time=node.dataset.tourTime;
    node.instance.destroy();
    return time;
  });
  assert.notEqual(destroyedAt,undefined);
  await tick(500);
  assert.equal(await fixture.getAttribute('data-tour-time'),destroyedAt);
  assert.equal(await fixture.locator('*').count(),0);
  await fixture.evaluate(node=>node.remove());
  await page.evaluate(()=>window.restoreWorkFrame());
  await page.emulateMedia({reducedMotion:'reduce'});
}
