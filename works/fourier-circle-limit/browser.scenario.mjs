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
  await tick(12100);
  assert.equal(await attr('tour-stage'),'full-field');
  assert.equal(await e('[data-sample]').count(),1024);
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
  const liveHandle=await e('[data-handle="density"]').evaluate(node=>node.getBoundingClientRect().toJSON());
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
