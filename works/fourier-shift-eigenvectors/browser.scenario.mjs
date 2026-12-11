async function drag(page,control,dx,dy) {
  await control.scrollIntoViewIfNeeded();
  const box=await control.boundingBox(), x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+dx,y+dy,{steps:7});
  await page.mouse.up();
}

export default async function ({page,work,assert}) {
  const e=s=>work.locator(s), hit=id=>e(`[data-handle="${id}"]`);
  const match=async v=>assert.equal(await work.getAttribute('data-match'),String(v));
  await match(false);
  await hit('fit:2').click();
  assert.equal(await e('[data-difference]').count(),7);
  await e('[data-reset]').click();
  await e('[data-specimen="1"]').click();
  await match(false);
  const lambda=await hit('lambda').boundingBox();
  const width=await e('.f-canvas').evaluate(s=>s.clientWidth);
  const z=width<530?26:39;
  await drag(page,hit('lambda'),(Math.SQRT1_2-.39)*z,(.68+Math.SQRT1_2)*z);
  assert(parseFloat(await e('.f-measure').textContent().then(s=>s.split(' ').at(-1)))<.12);
  await hit('lambda-root:7').click();
  await match(true);
  await e('.f-secondary summary').click();
  for(const n of [6,8,12]){
    await e('[data-size]').selectOption(String(n));
    await e('[data-specimen="-1"]').click();
    await e('[data-solution]').click();
    await match(true);
    const before=await e('[data-value="0"]').getAttribute('data-im');
    await drag(page,hit('amplitude'),-3,-9);
    assert.notEqual(await e('[data-value="0"]').getAttribute('data-im'),before);
    await match(true);
    await drag(page,hit('value:3'),3,-10);
    await match(false);
    await e('[data-specimen="-1"]').click();
    await match(true);
  }
  await e('[data-mode=seam]').click();
  await e('[data-size]').selectOption('8');
  const content=()=>e('[data-sample]').evaluateAll(nodes=>nodes.map(v=>[v.dataset.sample,v.dataset.re,v.dataset.im]));
  const initial=await content();
  await e('[data-bend]').click();
  await match(false);
  assert.deepEqual(await content(),initial);
  assert.equal(await e('[data-seam-difference]').count(),1);
  await hit('root:1').click();
  await match(true);
  assert.equal(await e('[data-sample]').count(),8);
  await e('[data-bend]').click();
  assert.equal(await e('[data-sample]').count(),9);
  await e('[data-reset]').click();
  await e('.f-canvas').press('ArrowUp');
  await match(false);
  assert(lambda.width>10);

  await page.emulateMedia({reducedMotion:'no-preference'});
  const size=await e('.f-canvas').boundingBox();
  const length=()=>e('.f-canvas').evaluate(svg=>{
    const pairs=svg.querySelector('polyline').getAttribute('points').split(' ').map(p=>p.split(',').map(Number));
    return pairs.slice(1).reduce((sum,p,j)=>sum+Math.hypot(p[0]-pairs[j][0],p[1]-pairs[j][1]),0);
  });
  const lineLength=await length();
  const values=()=>e('[data-value]').evaluateAll(nodes=>nodes.map(v=>[v.dataset.re,v.dataset.im]));
  const fixed=await values();
  await e('[data-bend]').click();
  await page.waitForFunction(()=>{const d=document.querySelector('[data-example]').dataset;return Number(d.curve)>.18&&Number(d.curve)<.96&&Number(d.camera)===0;});
  assert.deepEqual(await values(),fixed);
  assert(Math.abs(await length()-lineLength)<.15);
  assert.equal((await e('.f-canvas').boundingBox()).height,size.height);
  await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.camera==='1');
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
  await tick(11000);
  assert.equal(await attr('tour-stage'),'local-match');
  assert.equal(await e('[data-difference]').count(),7);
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
  const liveHandle=await e('[data-handle="lambda"]').evaluate(node=>node.getBoundingClientRect().toJSON());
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
