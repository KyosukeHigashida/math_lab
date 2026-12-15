import { observePlayback, checkPlayback } from '../../tests/playback-observation.mjs';
import { roadGeometry,timeGeometry } from './media/plate.js';

const controls=['[data-play]','[data-step]','[data-reset]','[data-speed]','[data-brake]','[data-release]'];
const layout=['.traffic-ring','[data-road]','.traffic-controls','.traffic-intervene','.traffic-status',
  '.traffic-legend','[data-history]','.traffic-history-tools','.traffic-observations','.traffic-experiments'];

export default async function ({page,work,assert,width,browserName,checkBackground}) {
  const q=name=>work.locator(`[data-${name}]`);
  const road=q('road'), history=q('history'), settings=work.locator('summary');
  const read=name=>work.getAttribute(`data-${name}`);
  const tick=()=>read('tick');
  const runSteps=count=>q('step').evaluate((button,n)=>{for(let i=0;i<n;i++)button.click();},count);
  const waitTick=n=>page.waitForSelector(`.traffic-studio[data-tick="${n}"]`);
  const changeRange=async(name,value,commit=true)=>{
    await q(name).evaluate((input,{value,commit})=>{
      input.value=value;
      input.dispatchEvent(new Event('input',{bubbles:true}));
      if(commit)input.dispatchEvent(new Event('change',{bubbles:true}));
    },{value,commit});
  };
  async function roadPoint(cell) {
    const b=await road.boundingBox(),g=roadGeometry(b.width,b.height),theta=cell*Math.PI/30-Math.PI/2;
    return { x:b.x+g.x+g.radius*Math.cos(theta),y:b.y+g.y+g.radius*Math.sin(theta) };
  }
  async function tapCell(cell) {
    await road.scrollIntoViewIfNeeded();
    const {x,y}=await roadPoint(cell);
    if (browserName==='chromium'&&width===390) {
      const cdp=await page.context().newCDPSession(page);
      try {
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } finally { await cdp.detach(); }
    } else await page.mouse.click(x,y);
  }
  async function alphaCorners() {
    for(const canvas of [road,history]) {
      const alpha=await canvas.evaluate(el=>{
        const ctx=el.getContext('2d');
        return [[0,0],[el.width-1,0],[0,el.height-1],[el.width-1,el.height-1]]
          .map(([x,y])=>ctx.getImageData(x,y,1,1).data[3]);
      });
      assert.deepEqual(alpha,[0,0,0,0]);
    }
    await checkBackground();
  }
  const observe=()=>observePlayback(work,controls,layout,['[data-announce]']);

  assert.equal(await tick(),'0');
  assert.equal(await read('cars'),'12');
  assert.equal(await read('playing'),'false');
  assert.equal(await read('jam-cars'),'0');
  assert.equal(await q('mean').textContent(),'3.0');
  assert.equal(await q('phase').textContent(),'自由走行');
  await alphaCorners();
  await tapCell(0);
  assert.equal(await read('tracked-car'),'1');
  await q('brake').press('Enter');
  assert.equal(await tick(),'0');
  await q('step').press('Enter');
  assert.equal(await read('event'),'brake');
  assert.equal(await read('jam-cars'),'0');
  await q('step').click();
  assert.equal(await read('jam-tails'),'59');
  assert.equal(await q('stopped').textContent(),'1');
  assert.equal(await q('jams').textContent(),'1');
  assert.equal(await q('phase').textContent(),'混雑あり');
  assert.equal(await q('trend').textContent(),'観察中');
  await runSteps(3);
  assert.equal(await read('jam-tails'),'57');
  assert.equal(await read('track-length'),'6');
  await runSteps(6);
  assert.equal(await read('jam-cars'),'0');
  assert.equal(await read('history-length'),'12');
  assert.equal(await q('jams').textContent(),'0');
  assert.equal(await q('phase').textContent(),'車列なし');
  assert.equal(await q('trend').textContent(),'縮小傾向');

  await history.scrollIntoViewIfNeeded();
  const b=await history.boundingBox(), g=timeGeometry(b.width,b.height,24);
  await page.mouse.click(b.x+g.x+.5*g.dx,b.y+g.y+(24-12+.5)*g.dy);
  assert.equal(await read('probe-tick'),'0');
  assert.equal(await read('tracked-car'),'1');
  assert.equal(await q('clock').textContent(),'0');
  await history.press('ArrowRight');
  assert.equal(await read('probe-cell'),'1');
  await history.press('ArrowDown');
  assert.equal(await read('probe-tick'),'1');
  await history.press('ArrowDown');
  assert.equal(await read('probe-tick'),'2');
  assert.equal(await q('phase').textContent(),'混雑あり');
  assert.equal(await q('trend').textContent(),'観察中');
  await q('live').click();
  assert.equal(await read('probe-tick'),'');
  assert.equal(await tick(),'11');

  await settings.click();
  await q('trial="near"').click();
  await runSteps(17);
  assert.equal(await read('jam-cars'),'2');
  await q('step').click();
  assert.equal(await read('jam-cars'),'0');
  assert.equal(await read('cars'),'15');

  await q('experiment').selectOption('noise');
  assert.equal(await tick(),'18','choosing a preset alone retains the experiment');
  await q('start').click();
  await runSteps(34);
  assert.equal(await read('jam-cars'),'10');
  assert.equal(await q('stopped').textContent(),'6');
  await changeRange('density',10,false);
  assert.equal(await q('density-label').textContent(),'10');
  assert.equal(await read('cars'),'22');
  await changeRange('density',10,true);
  assert.equal(await tick(),'34');
  await q('step').click();
  assert.equal(await read('cars'),'10');
  assert.equal(await read('history-length'),'36');
  assert.equal(await read('event'),'density');
  assert.equal(await read('jam-cars'),'0');
  await changeRange('probability',0);
  await q('step').click();
  assert.equal(await read('event'),'probability');
  assert.equal(await read('history-length'),'37');
  await changeRange('scrub',2,false);
  assert.equal(await q('clock').textContent(),'2');
  await q('live').click();
  assert.equal(await q('clock').textContent(),'36');
  await q('experiment').selectOption('legacy');
  await q('start').click();
  assert.equal(await read('model'),'rule184');
  assert.equal(await read('cars'),'19');
  assert.equal(await read('jam-cars'),'14');
  await q('step').press('Enter');
  assert.equal(await read('jam-tails'),'12');
  assert((await q('flow').locator('.flow-theory').getAttribute('d')).length>0);

  await q('experiment').selectOption('free');
  await q('start').click();
  await runSteps(2);
  await q('edit').click();
  await road.scrollIntoViewIfNeeded();
  const from=await roadPoint(6), to=await roadPoint(8);
  await observe();
  await page.mouse.move(from.x,from.y);
  await page.mouse.down();
  await page.mouse.move(to.x,to.y,{steps:9});
  await page.mouse.up();
  assert.equal(await read('tracked-car'),'1');
  assert.equal(await tick(),'2','editing does not advance the dynamics');
  assert.equal(await read('event'),'edit');
  const editing=await checkPlayback(page,assert);
  assert.deepEqual(editing.text,[]);
  await q('remove').click();
  assert.equal(await read('cars'),'11');
  assert.equal(await read('history-length'),'3');
  assert.equal(await read('track-length'),'2');
  await q('add').click();
  assert.equal(await read('cars'),'12');
  assert.notEqual(await read('tracked-car'),'1');
  await q('edit').click();
  await settings.click();
  await q('reset').click();

  await q('density').scrollIntoViewIfNeeded();
  const sliderBox=await q('density').boundingBox();
  await observe();
  await page.mouse.move(sliderBox.x+sliderBox.width*.21,sliderBox.y+sliderBox.height/2);
  await page.mouse.down();
  await page.mouse.move(sliderBox.x+sliderBox.width*.8,sliderBox.y+sliderBox.height/2,{steps:8});
  assert.equal(await read('cars'),'12');
  assert.notEqual(await q('density-label').textContent(),'12');
  await page.mouse.up();
  assert.equal(await tick(),'0');
  const sliding=await checkPlayback(page,assert);
  assert(sliding.text.length<=1);
  await changeRange('density',60);
  await q('step').click();
  assert.equal(await read('cars'),'60');
  assert.equal(await read('jam-tails'),'');
  await changeRange('density',0);
  await q('step').click();
  assert.equal(await read('cars'),'0');
  assert.equal(await q('mean').textContent(),'–');
  assert.equal(await read('history-length'),'3');
  await q('reset').click();

  await page.emulateMedia({reducedMotion:'no-preference'});
  await q('speed').selectOption('480');
  await observe();
  await q('play').press('Enter');
  await page.waitForFunction(()=>Number(document.querySelector('.traffic-studio').dataset.beatProgress)>.24);
  await alphaCorners();
  await q('play').press('Enter');
  const held=await read('beat-progress');
  const stopped=await tick();
  assert(await q('play').evaluate(node=>document.activeElement===node));
  await page.waitForTimeout(135);
  assert.equal(await read('beat-progress'),held);
  assert.equal(await tick(),stopped);
  await q('speed').selectOption('225');
  assert.equal(await read('beat-progress'),held);
  await q('play').press('Enter');
  await waitTick(Number(stopped)+1);
  await q('reset').press('Enter');
  assert.equal(await tick(),'0');
  const playback=await checkPlayback(page,assert);
  assert.deepEqual(playback.labels.map(item=>item.label),['停止','再生','停止','再生']);
  assert.deepEqual(playback.text,[]);

  await page.emulateMedia({reducedMotion:'reduce'});
  await q('play').click();
  await waitTick(1);
  assert.equal(await read('beat-progress'),'0.000');
  await q('play').click();
  await q('reset').click();
  const viewport=page.viewportSize();
  await page.setViewportSize({width:320,height:viewport.height});
  const playBox=await q('play').boundingBox(), speedBox=await q('speed').boundingBox();
  assert(Math.abs(playBox.y-speedBox.y)<=1,'transport fits in one row at 320px');
  await tapCell(0);
  assert.equal(await read('tracked-car'),'1');
  await q('brake').press('Enter');
  await road.press('Space');
  await q('release').press('Enter');
  await road.press('Space');
  assert.equal(await read('event'),'release');
  await alphaCorners();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.setViewportSize(viewport);
}
