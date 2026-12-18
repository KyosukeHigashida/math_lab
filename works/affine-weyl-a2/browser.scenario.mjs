import { observePlayback, checkPlayback } from '../../tests/playback-observation.mjs';
import { createModel, key, seededRandom } from './model.js';

export default async function ({ page, work, assert, width, browserName, checkBackground }) {
  const q = name => work.locator(`[data-${name}]`);
  const mirror = i => q(`mirror="${i}"`);
  const read = attr => work.getAttribute(`data-${attr}`);
  const waitForGrowth = () => page.waitForFunction(()=>Number(document.querySelector('.weyl-studio').dataset.visited)>=2);
  const wait = (attr,val) => page.waitForSelector(`.weyl-studio[data-${attr}="${val}"]`);
  const play = q('play'), board=work.locator('.weyl-board');
  const mode = value => work.locator(`button[data-mode="${value}"]`).click();
  const control = ['[data-play]','[data-stop]','[data-reset]'];
  const layout = ['.weyl-board','.weyl-heading','.weyl-readout','.weyl-transport','.weyl-tools','.weyl-art-tools','.weyl-settings'];
  const observe = () => observePlayback(work,control,layout,['[data-status]']);
  const moves = async (word)=>{
    const next=Number(await read('steps'))+word.length;
    for(const side of word) await mirror(side).press('Enter');
    await wait('steps',next);
  };
  const edges = i => mirror(i).locator('.plate-hit');
  const edgeMid = i => edges(i).evaluate(path => {
    const {x,y}=path.getPointAtLength(path.getTotalLength()/2).matrixTransform(path.getScreenCTM());
    return {x,y};
  });
  await board.waitFor();
  await page.emulateMedia({reducedMotion:'reduce'});
  await board.scrollIntoViewIfNeeded();
  const initial=await read('tile');
  assert.equal(await edges(0).evaluate(path=>getComputedStyle(path).strokeWidth),'44px');
  if (browserName==='chromium' && width===390) {
    const point=await edgeMid(0), cdp=await page.context().newCDPSession(page);
    try {
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:point.x,y:point.y}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } finally { await cdp.detach(); }
  } else {
    const point=await edgeMid(0);
    await page.mouse.click(point.x,point.y);
  }
  await wait('steps',1);
  assert.equal(await read('word'),'0');
  await mirror(0).press('Space');
  await wait('steps',2);
  assert.equal(await read('tile'),initial);
  assert.equal(await read('visited'),'2');
  await q('reset').click();
  await work.locator('summary').click();

  for (const [type,a,b,m] of [['A2',0,1,3],['B2',0,2,4],['G2',0,2,6]]) {
    await q('type').selectOption(type);
    await q('reset').click();
    const word=Array.from({length:m},(_,i)=>i%2 ? b : a);
    const other=Array.from({length:m},(_,i)=>i%2 ? a : b);
    await moves(word);
    const endpoint=await read('tile');
    await q('save').click();
    assert.equal(await read('steps'),'0');
    await moves(other);
    assert.equal(await read('tile'),endpoint);
    assert.equal(await read('joined'),'true');
    assert.equal(await board.locator('.plate-joined').count(),1);
    await moves([a,a]);
    assert.equal(await read('remaining'),String(m));
    assert.equal(await read('steps'),String(m+2));
    await q('witness').click();
    assert.equal(await board.locator('.plate-wall').count(),m);
    await q('undo').click();
    assert.equal(await read('steps'),String(m+1));
    await q('restart').click();
    assert.equal(await read('steps'),'0');
    assert.equal(await board.locator('.plate-route-a').count(),1);
    await q('reset').click();
  }
  await q('seed').fill('173');
  await mode('goal');
  await q('speed').selectOption('2');
  for (const type of ['A2','B2','G2']) {
    const model=createModel(type);
    await q('type').selectOption(type);
    await q('new-target').click();
    const target=model.chooseTarget(model.origin,[4,6],seededRandom(173));
    assert.equal(await read('target'),key(target));
    assert.equal(await board.locator('.plate-wall').count(),0);
    await moves([0,0]);
    await play.click();
    await wait('remaining',0);
    await wait('playback','idle');
    assert.equal(await read('tile'),key(target));
    assert.equal(await q('count-c').textContent(),'2');
    if (type==='A2') {
      await q('auto-compare').click();
      await wait('playback','idle');
      assert.equal(await read('joined'),'true');
      assert.equal(await q('count-c').textContent(),'0');
      assert.equal(await board.locator('.plate-route-a').count(),1);
    }
    await q('reset').click();
    assert.equal(await read('target'),key(target));
  }
  await q('type').selectOption('A2');
  await q('reset').click();
  await work.locator('summary').click();
  await page.emulateMedia({reducedMotion:'no-preference'});
  await q('speed').selectOption('1');
  await board.scrollIntoViewIfNeeded();
  await observe();
  await play.press('Enter');
  await wait('motion','fold');
  await page.waitForFunction(()=>Number(document.querySelector('.weyl-studio').dataset.progress)>.1);
  assert.equal(await read('steps'),'0');
  assert.equal(await board.locator('.plate-fixed').count(),1);
  await play.press('Enter');
  await wait('playback','paused');
  const held = await read('progress');
  await page.waitForTimeout(90);
  assert.equal(await read('progress'),held);
  assert(await play.evaluate(node=>node===document.activeElement));
  await play.press('Enter');
  await q('stop').click();
  const before=await read('tile');
  await page.waitForTimeout(120);
  assert.equal(await read('tile'),before);
  const solve=await checkPlayback(page,assert);
  assert.deepEqual(solve.labels.map(x=>x.label),['一時停止','再開','一時停止','自動ソルブ']);
  assert.deepEqual(solve.text,[]);

  await q('reset').click();
  await q('speed').selectOption('2');
  await observe();
  await play.press('Enter');
  await wait('motion','fold');
  await wait('remaining',0);
  await wait('playback','idle');
  const finished=await checkPlayback(page,assert);
  assert.deepEqual(finished.labels.map(x=>x.label),['一時停止','自動ソルブ']);
  assert.deepEqual(finished.text,['目的地に到着']);

  await mode('growth');
  await q('speed').selectOption('1');
  await board.scrollIntoViewIfNeeded();
  await observe();
  await play.press('Enter');
  await wait('motion','fold');
  await play.press('Enter');
  await wait('playback','paused');
  const snapshot = async () => Promise.all(['tile','target','word','run-seed','camera','visited','progress'].map(read));
  const frozen = await snapshot();
  for (const art of ['ground','bauhaus','abstract','construct','inlay','playful']) {
    await q('artwork').selectOption(art);
    assert.equal(await read('artwork'),art);
    assert.deepEqual(await snapshot(),frozen);
  }
  assert.equal(await read('visited'),'1');
  await play.press('Enter');
  await waitForGrowth();
  await q('reset').click();
  assert.equal(await read('visited'),'1');
  await q('stop').click();
  const growing=await checkPlayback(page,assert);
  assert.deepEqual(growing.text,[]);
  assert.deepEqual(growing.labels.map(x=>x.label),['一時停止','再開','一時停止','成長を見る']);

  await page.emulateMedia({reducedMotion:'reduce'});
  await q('speed').selectOption('2');
  const fullGrowth = width===390?'G2':browserName==='firefox'?'B2':'A2';
  const longRange = width===390 ? 100 : 60;
  await q('limit').selectOption(String(longRange));
  for(const [type,pattern] of [['A2','frontier'],['B2','ripple'],['G2','branch']]) {
    await q('type').selectOption(type);
    await work.locator('summary').click();
    await q('method').selectOption(pattern);
    await work.locator('summary').click();
    await board.scrollIntoViewIfNeeded();
    await play.click();
    if (type === fullGrowth) {
      await wait('growth','done');
      const model=createModel(type);
      const size=model.shells(model.origin,longRange).flat().length;
      assert.equal(Number(await read('visited')),size);
      assert.equal(await board.locator('[data-inlay] use').count(),0);
      assert(await work.locator('canvas').isVisible());
      const whole=await read('camera');
      await q('growth-zoom').press('Enter');
      assert.notEqual(await read('camera'),whole);
      assert.equal(await read('visited'),String(size));
      await q('growth-zoom').press('Enter');
      assert.equal(await read('camera'),whole);
      await checkBackground();
    } else {
      await waitForGrowth();
      await q('stop').click();
    }
  }

  await page.emulateMedia({reducedMotion:'no-preference'});
  await q('speed').selectOption('1');
  await play.click();
  await wait('motion','fold');
  await q('type').selectOption('B2');
  assert.equal(await read('growth'),'ready');
  assert.equal(await read('visited'),'1');
  await mode('explore');
  await page.emulateMedia({reducedMotion:'reduce'});
  await q('reset').click();
  const originalViewport=page.viewportSize();
  await page.setViewportSize({width:320,height:originalViewport.height});
  await board.scrollIntoViewIfNeeded();
  await mirror(1).press('Enter');
  await wait('steps',1);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await checkBackground();
  await page.setViewportSize(originalViewport);

  // Cancellation on disposal is tested in an independently mounted instance.
  const disposed = await page.evaluate(async ()=>{
    const { mount }=await import('./view.js');
    const host=document.createElement('div');
    document.querySelector('main').prepend(host);
    const unmount=await mount(host);
    host.querySelector('button[data-mode="growth"]').click();
    host.querySelector('[data-play]').click();
    unmount.destroy();
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const empty=host.childElementCount===0 && !host.dataset.ready;
    const next=await mount(host);
    unmount();
    const intact=host.dataset.ready==='true' && host.childElementCount>0;
    next();
    host.remove();
    return empty && intact && host.childElementCount===0;
  });
  assert(disposed);
}
