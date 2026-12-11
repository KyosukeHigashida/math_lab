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
  await tick(10200);
  assert.equal(await attr('tour-stage'),'alignment');
  assert.equal(await e('[data-component="1"]').count(),8);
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
  await e('.f-canvas').scrollIntoViewIfNeeded();
  const liveHandle=await e('[data-handle="a:1"]').evaluate(node=>node.getBoundingClientRect().toJSON());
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
