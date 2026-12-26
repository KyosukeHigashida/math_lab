import {readFileSync} from 'node:fs';
import {contactFixture} from './review/geometry-refactor/contact.fixture.mjs';
import {obstacleSwapFixture} from './review/geometry-refactor/obstacle.fixture.mjs';
import {orbitFixture} from './review/geometry-refactor/orbit.fixture.mjs';

const terminal = id => '[data-terminal="'+id+'"]';

export async function dragWire(page, work, from, to, { offset = 0, onSnap, onLift } = {}) {
  const source = work.locator(terminal(from));
  const target = work.locator(terminal(to));
  await source.scrollIntoViewIfNeeded();
  const a = await source.boundingBox();
  const x = a.x+a.width*.56, y = a.y+a.height*.56;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+11,y+2,{steps:2});
  if (onLift) await onLift();
  await target.scrollIntoViewIfNeeded();
  const b = await target.boundingBox();
  await page.mouse.move(b.x+b.width/2+offset,b.y+b.height/2,{steps:5});
  if (onSnap) await onSnap(target);
  await page.mouse.up();
}

export default async function ({page,work,assert,perform,width}) {
  const board=work.locator('.sd-board');
  const click=id=>work.locator(terminal(id)).click();
  const started=Date.now();
  const choose=value=>{
    if(['4','6','free'].includes(value)) console.log(`logic-proof-studio ${width}px before ${value}: ${Date.now()-started}ms`);
    return perform(()=>work.locator('select').selectOption(value));
  };
  const rule=(name,index='')=>perform(()=>work.locator('[data-add="'+name+'"][data-index="'+index+'"]').click());
  const extend=async(id,name,index='')=>{await click(id);await rule(name,index);};
  const link=async(a,b)=>{await click(a);await perform(()=>work.locator(terminal(b)).press('Enter'));};
  const drag=(a,b)=>perform(()=>dragWire(page,work,a,b));
  const done=async expected=>assert.equal(await board.getAttribute('data-solved'),String(expected));
  const cmd=name=>work.locator('[data-command="'+name+'"]');

  await click('h/given0');
  assert.equal(await cmd('type').textContent(),'ピース');
  await work.locator(terminal('goal')).press('Enter');
  assert.equal(await work.locator('.sd-refusal').textContent(),'形が合いません');
  assert.equal(await work.locator(terminal('h/given0')).getAttribute('data-selected'),'true');
  await page.keyboard.press('Escape');
  await perform(()=>dragWire(page,work,'h/given0','n1:0',{offset:13,onSnap:async port=>assert.equal(await port.getAttribute('data-snap'),'yes')}));
  await perform(()=>dragWire(page,work,'n1:1','h/given1'));
  await link('n1>','goal');
  await done(true);
  const positions=()=>board.locator('[data-terminal]').evaluateAll(items=>items.map(el=>[el.dataset.terminal,el.style.left,el.style.top]));
  const fixed=await positions();
  for(const [key,value] of [['art','orbit'],['view','logic'],['art','arc'],['view','puzzle']]){
    const button=work.locator('button[data-'+key+'="'+value+'"]');
    await perform(()=>button.click());
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    if(key==='view')assert.equal(await cmd('formula').textContent(),value==='puzzle'?'ピース':'式');
    assert.deepEqual(await positions(),fixed);
    await done(true);
    if(key==='view')assert.equal(await board.locator('.sd-node .sd-art').count(),value==='puzzle'?1:0);
  }
  await perform(()=>cmd('undo').click());
  await done(false);
  await perform(()=>cmd('redo').click());
  await done(true);

  const outside=work.locator('.sd-viewport');
  await outside.evaluate(el=>el.scrollIntoView({block:'center'}));
  const area=await outside.boundingBox();
  const empty={x:area.x+19,y:Math.max(14,area.y+155)};
  const menu=work.locator('.sd-menu');
  await click('goal');
  assert(await menu.isVisible());
  await page.mouse.dblclick(empty.x,empty.y);
  assert.equal(await menu.isVisible(),false);
  await page.mouse.dblclick(empty.x,empty.y);
  await page.waitForTimeout(340);
  assert.equal(await menu.isVisible(),false);
  const midpoint=await board.locator('[data-edge=goal]').evaluate(el=>{
    const p=el.getPointAtLength(el.getTotalLength()/2);
    const client=new DOMPoint(p.x,p.y).matrixTransform(el.getScreenCTM());
    return {x:client.x,y:client.y};
  });
  await perform(()=>page.mouse.dblclick(midpoint.x,midpoint.y));
  await done(false);
  assert.equal(await menu.isVisible(),false);
  await perform(()=>work.locator('.sd-viewport').press('Control+z'));
  await done(true);
  await perform(()=>work.locator('.sd-viewport').press('Control+Shift+z'));
  await done(false);
  await perform(()=>work.locator('.sd-viewport').press('Control+z'));
  await done(true);

  await click('goal');
  await perform(()=>cmd('cut').click());
  await done(false);
  await perform(()=>cmd('undo').click());
  await done(true);

  await choose('2');
  const offset=await board.evaluate(el=>{
    const view=el.closest('.sd-viewport').getBoundingClientRect();
    const goal=el.querySelector('[data-terminal="goal"] i').getBoundingClientRect();
    const label=el.querySelector('[data-port-label="goal"]').getBoundingClientRect();
    return Math.abs(goal.top+label.bottom-view.top-view.bottom)/2;
  });
  assert.ok(offset<6,'The initial goal and its label should be centered');
  await extend('goal','arrowI');
  await extend('n1:0','andI');
  await extend('h/n1:0','andR','0');
  await extend('h/n1:0','andL','0');
  await drag('n3>','n2:0');
  await link('n4>','n2:1');
  await done(true);
  assert.equal(await board.locator('.sd-branch').count(),1);

  if(width===1360) {
    const assumption=board.locator('[data-assumption="h/n1:0"]');
    await assumption.scrollIntoViewIfNeeded();
    const before=await assumption.boundingBox();
    const frame=board.locator('[data-move-box=n1]');
    const frameGeometry=()=>frame.evaluate(el=>['x','y','width','height'].map(key=>Number(el.getAttribute(key))));
    const initialFrame=await frameGeometry();
    const travel=Math.max(127,await assumption.evaluate(el=>parseFloat(el.style.left))-initialFrame[0]+53);
    const fixedScreen=async()=>board.locator(terminal('n1:0')).boundingBox();
    const fixed=await fixedScreen();
    const samePoint=(a,b)=>assert(Math.abs(a.x-b.x)<=1 && Math.abs(a.y-b.y)<=1);
    assert.equal(await assumption.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
    await perform(async()=>{
      const x=before.x+before.width/2,y=before.y+before.height/2;
      await page.mouse.move(x,y);
      await page.mouse.down();
      for(let i=1;i<=7;i++) {
        await page.mouse.move(x-travel*i/7,y);
        samePoint(await fixedScreen(),fixed);
      }
      const held=await frameGeometry();
      const [left,top,w,h]=held;
      assert(left<initialFrame[0]);
      assert.equal(top,initialFrame[1]);
      assert.equal(h,initialFrame[3]);
      assert(Math.abs(left+w-initialFrame[0]-initialFrame[2])<.001);
      await page.mouse.up();
      assert.deepEqual(await frameGeometry(),held);
    });
    assert((await assumption.boundingBox()).x-before.x < -100);
    const expanded=await frameGeometry();
    const current=await assumption.boundingBox();
    await perform(async()=>{
      const x=current.x+current.width/2,y=current.y+current.height/2;
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+travel,y,{steps:7});
      assert.deepEqual(await frameGeometry(),expanded);
      await page.mouse.up();
    });
    assert.deepEqual(await frameGeometry(),expanded);
    samePoint(await fixedScreen(),fixed);
    const conclusion=board.locator('[data-port-label="n1:0"]');
    await conclusion.focus();
    const original=await fixedScreen();
    await perform(()=>conclusion.press('ArrowRight'));
    assert((await fixedScreen()).x>original.x+10);
    assert.equal(await board.locator('[data-room="n1:0"]').getAttribute('data-owned-highlight'),'true');
    await done(true);
    await perform(()=>cmd('undo').click());
    samePoint(await fixedScreen(),original);
    await done(true);
    await board.locator('[data-node=n1]').click();
    const edge=board.locator('[data-for=n1][data-resize=e]');
    const base=Number(await frame.getAttribute('width'));
    await edge.scrollIntoViewIfNeeded();
    const grip=await edge.boundingBox();
    await perform(async()=>{
      const x=grip.x+grip.width/2,y=grip.y+grip.height/2;
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+77,y,{steps:6});
      await page.mouse.up();
    });
    assert(Number(await frame.getAttribute('width'))>base+60);
    await done(true);
    await perform(()=>cmd('undo').click());
    assert.equal(Number(await frame.getAttribute('width')),base);
  }
  await choose('3');
  await extend('goal','arrowI');
  await extend('n1:0','arrowI');
  await drag('h/n1:0','n2:0');
  await done(true);
  assert.equal(await board.locator('.sd-stop').count(),1);

  await choose('4');
  await extend('goal','arrowI');
  await extend('n1:0','arrowI');
  await extend('n2:0','arrowI');
  await extend('n3:0','arrowE');
  await extend('h/n3:0','arrowE','1');
  await drag('h/n1:0','n5:0');
  await link('h/n2:0','n4:0');
  await drag('n5>','n4:1');
  await done(true);
  assert.equal(await board.locator('.sd-enclosure').count(),3);
  assert.equal(await board.locator('[data-rule=arrowE]').count(),2);
  assert.equal(await board.locator('[data-edge="n5:0"]').getAttribute('data-crossings'),'2');
  assert.equal(await board.locator('[data-terminal=goal]').count(),1);
  if(width===1360) {
    await perform(()=>cmd('fit').click());
    const passage=board.locator('[data-crossing-key="gate|n5:0|n2:0"]');
    const passagePosition=()=>passage.evaluate(el=>({x:+el.getAttribute('cx'),y:+el.getAttribute('cy')}));
    const beforePassage=await passagePosition();
    const region=board.locator('.sd-region[data-room="n2:0"]');
    const nearVertical=await region.evaluate((el,p)=>{
      const x=+el.getAttribute('x'),w=+el.getAttribute('width');
      return Math.min(Math.abs(p.x-x),Math.abs(p.x-(x+w)))<1;
    },beforePassage);
    await perform(()=>passage.press(nearVertical?'ArrowDown':'ArrowRight'));
    assert.notDeepEqual(await passagePosition(),beforePassage);
    await done(true);
    await perform(()=>cmd('undo').click());
    const diagram=await board.evaluate(el=>{
      const limits=el.parentElement.getBoundingClientRect();
      const names=[...el.querySelectorAll('.sd-type')].map(n=>n.getBoundingClientRect());
      const overlaps=names.some((a,i)=>names.slice(i+1).some(b=>
        Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&
        Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1));
      const cut=names.some(a=>a.bottom>limits.bottom+1 || a.right>limits.right+1 || a.top<limits.top-1 || a.left<limits.left-1);
      return {overlaps,cut};
    });
    assert.deepEqual(diagram,{overlaps:false,cut:false});
    const outer=board.locator('[data-node=n1]');
    await outer.scrollIntoViewIfNeeded();
    const before=await outer.boundingBox();
    const child=board.locator('[data-node=n4]');
    const inside=await child.boundingBox();
    await perform(async()=>{
      const x=before.x+before.width/2,y=before.y+before.height/2;
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+135,y+10,{steps:6});
      await page.mouse.up();
    });
    assert((await child.boundingBox()).x-inside.x>100);
    await done(true);
    await perform(()=>cmd('undo').click());
    assert.equal(Math.round((await child.boundingBox()).x),Math.round(inside.x));
    const trash=work.locator('.sd-trash');
    assert.equal(await trash.isVisible(),false);
    async function liftToTrash() {
      await outer.scrollIntoViewIfNeeded();
      const handle=await outer.boundingBox();
      const x=handle.x+handle.width/2,y=handle.y+handle.height/2;
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+12,y+2,{steps:3});
      assert.equal(await trash.isVisible(),true);
      assert.equal((await trash.textContent()).trim(),'');
      assert.equal(await trash.getAttribute('aria-label'),'ゴミ箱');
      const target=await trash.boundingBox();
      await page.mouse.move(target.x+target.width*.62,target.y+target.height*.5,{steps:7});
      assert.equal(await trash.getAttribute('data-accept'),'true');
      assert.equal(await child.getAttribute('data-discard'),'true');
    }
    await liftToTrash();
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await done(true);
    assert.equal(await trash.isVisible(),false);
    await liftToTrash();
    await perform(()=>page.mouse.up());
    await done(false);
    assert.equal(await board.locator('[data-node]').count(),0);
    await perform(()=>page.keyboard.press('Control+z'));
    await done(true);
    assert.equal(await board.locator('.sd-enclosure').count(),3);
  }

  await choose('5');
  await extend('goal','arrowI');
  await extend('n1:0','orE');
  await link('h/n1:0','n2:0');
  await extend('n2:1','orR');
  await link('h/n2:1','n3:0');
  await done(false);
  await extend('n2:2','orL');
  await drag('h/n2:2','n4:0');
  await done(true);

  await choose('0');
  await work.locator(terminal('goal')).press('Enter');
  await rule('arrowI');
  await drag('h/n1:0','n1:0');
  await done(true);

  await choose('implication');
  await extend('goal','arrowE');
  await drag('h/given0','n1:0');
  const beforeRejected=await work.getAttribute('data-revision');
  await dragWire(page,work,'h/given0','n1:1',{
    onSnap:async target=>assert.equal(await target.getAttribute('data-snap'),'shape')
  });
  assert.equal(await work.getAttribute('data-revision'),beforeRejected);
  await drag('h/given1','n1:1');
  await done(true);

  await choose('6');
  await extend('goal','arrowI');
  await extend('h/n1:0','andR','0');
  await extend('h/n1:0','andL','0');
  await extend('n1:0','orE');
  await link('n2>','n4:0');
  for (const [branch,injection,projected] of [[1,'orL','n3>'],[2,'orR','n3>']]) {
    await extend('n4:'+branch,injection);
    const injectionId=branch===1?'n5':'n7';
    const conjunction=branch===1?'n6':'n8';
    await extend(injectionId+':0','andI');
    await link(projected,conjunction+':0');
    await link('h/n4:'+branch,conjunction+':1');
  }
  await done(true);

  await choose('free');
  await cmd('formula').click();
  const pick=id=>work.locator('[data-form-source="'+id+'"]').last().click();
  const drop=id=>perform(()=>work.locator('[data-form-target="'+id+'"]').click());
  await pick('frame:arrow');
  await drop('tray');
  await pick('atom:A');
  await drop('f1:l');
  await pick('atom:A');
  await drop('f1:r');
  const grip=work.locator('[data-form-grip="f1:"]');
  const goalDock=work.locator('[data-form-target=goal]');
  await grip.scrollIntoViewIfNeeded();
  const g=await grip.boundingBox(), d=await goalDock.boundingBox();
  await perform(async()=>{
    await page.mouse.move(g.x+g.width/2,g.y+g.height/2);
    await page.mouse.down();
    await page.mouse.move(d.x+d.width/2,d.y+d.height/2,{steps:7});
    await page.mouse.up();
  });
  assert.match(await work.locator(terminal('goal')).getAttribute('aria-label'),/A→A/);
  await done(false);
  await cmd('formula').click();
  await extend('goal','arrowI');
  const freeBox=(await board.locator('[data-rule=arrowI]').getAttribute('data-node'))+':0';
  await drag('h/'+freeBox,freeBox);
  await done(true);

  await choose('8');
  assert.match(await work.locator('.sd-status').textContent(),/否定は含意/);
  await extend('goal','arrowI');
  await board.locator('[data-node=n1]').dblclick();
  assert.match(await work.locator('.sd-expressions').textContent(),/仮定して.*導けば/);

  if(width===1360) {
    await choose('2');
    await perform(()=>cmd('reset').click());
    await extend('goal','arrowI');
    const viewport=work.locator('.sd-viewport');
    const box=board.locator('[data-move-box=n1]');
    const goalLabel=board.locator('[data-port-label=goal]');
    const read=()=>board.evaluate(el=>{
      const frame=el.querySelector('[data-move-box=n1]'),camera=el.closest('.sd-viewport');
      return {
        box:['x','y','width','height'].map(name=>+frame.getAttribute(name)),
        labels:[...el.querySelectorAll('[data-port-label]')].map(e=>[e.dataset.portLabel,parseFloat(e.style.left),parseFloat(e.style.top)]),
        wires:[...el.querySelectorAll('[data-edge]')].map(e=>e.getAttribute('d')),
        camera:[camera.scrollLeft,camera.scrollTop,el.getBoundingClientRect().x,el.getBoundingClientRect().y],
      };
    });
    const point=async locator=>{
      await locator.scrollIntoViewIfNeeded();
      const r=await locator.boundingBox();
      return {x:r.x+r.width/2,y:r.y+r.height/2};
    };
    const move=async(locator,dx,dy)=>{
      const p=await point(locator);
      await perform(async()=>{
        await page.mouse.move(p.x,p.y);
        await page.mouse.down();
        await page.mouse.move(p.x+dx,p.y+dy,{steps:7});
        await page.mouse.up();
      });
    };
    await viewport.evaluate(el=>el.scrollIntoView({block:'center'}));
    const frame=await box.boundingBox(), goal=await goalLabel.boundingBox();
    await move(goalLabel,frame.x+frame.width+goal.width/2+120-(goal.x+goal.width/2),0);
    const outside=await goalLabel.boundingBox();
    await move(goalLabel,0,frame.y+frame.height*.57-(outside.y+outside.height/2));
    await move(goalLabel,-78,0);
    await box.scrollIntoViewIfNeeded();
    const bounds=await box.boundingBox();
    const start={x:bounds.x+1,y:bounds.y+bounds.height*.56};
    const prior=await read();
    const goalX=data=>data.labels.find(([id])=>id==='goal')[1];
    await page.mouse.move(start.x,start.y);
    await page.mouse.down();
    await page.mouse.move(start.x+12,start.y);
    assert.equal(goalX(await read()),goalX(prior));
    await page.mouse.move(start.x+245,start.y);
    const pushed=await read();
    assert(pushed.box[0]>prior.box[0]+200);
    assert(goalX(pushed)>goalX(prior)+80);
    assert(goalX(pushed)>=pushed.box[0]+pushed.box[2]-.001);
    assert.deepEqual(pushed.camera,prior.camera);
    await page.mouse.move(start.x+20,start.y);
    const held=await read();
    assert.equal(goalX(held),goalX(pushed));
    await perform(()=>page.mouse.up());
    assert.deepEqual(await read(),held);
    await perform(()=>cmd('undo').click());
    assert.deepEqual(await read(),prior);
    await perform(()=>cmd('redo').click());
    assert.deepEqual(await read(),held);
  }

  if(width===390) {
    const viewport=page.viewportSize();
    try {
      await page.setViewportSize({...viewport,width:320});
      await choose('intro');
      await perform(()=>cmd('reset').click());
      await perform(()=>dragWire(page,work,'h/given0','n1:0',{offset:12}));
      assert.equal(await work.locator(terminal('n1:0')).getAttribute('data-proven'),'true');
    } finally {
      await page.setViewportSize(viewport);
    }
  }

  if(width===1360) {
    const url=page.url();
    const browser=page.context().browser();
    const viewport=page.viewportSize();
    // Restore a pre-rename draft and prefer subsequent edits under the new name.
    const migration=await browser.newPage({viewport,reducedMotion:'reduce'});
    try {
      const fixture=JSON.parse(readFileSync(new URL('./review/geometry-refactor/contact.fixture.json',import.meta.url)));
      await migration.addInitScript(({board,positions})=>{
        const old='math-lab:proof-studio:';
        localStorage.setItem(old+'editor:v1',JSON.stringify({version:2,active:'free/0',
          workspaces:{'free/0':{version:2,board,places:positions}}}));
        localStorage.setItem(old+'view',JSON.stringify({view:'logic',art:'arc'}));
      },fixture);
      await migration.goto(url);
      await migration.locator('[data-port-label="h/n1:0"]').waitFor({state:'attached'});
      assert.equal(await migration.locator('.sd-board').count(),1);
      const restored=await migration.evaluate(()=>{
        const key='quivarium:proof-studio:';
        const active=JSON.parse(localStorage.getItem(key+'editor:v1')).active;
        const view=JSON.parse(localStorage.getItem(key+'view')).view;
        localStorage.setItem(key+'view',JSON.stringify({view:'puzzle',art:'arc'}));
        return {active,view};
      });
      assert.deepEqual(restored,{active:'free/0',view:'logic'});
      await migration.reload();
      await migration.locator('[data-port-label="h/n1:0"]').waitFor({state:'attached'});
      assert.equal(await migration.evaluate(()=>JSON.parse(localStorage.getItem('quivarium:proof-studio:view')).view),'puzzle');
    } finally {
      await migration.close();
    }
    const contact=await browser.newPage({viewport,reducedMotion:'reduce'});
    try {
      await contact.bringToFront();
      const fixture=JSON.parse(readFileSync(new URL('./review/geometry-refactor/contact.fixture.json',import.meta.url)));
      const motion=await contactFixture(contact,url,fixture);
      assert(Math.abs(motion.held.inside[0]-motion.initial.inside[0]-205)<1,JSON.stringify(motion));
      assert(motion.held.n3[0]>motion.initial.n3[0]+30);
      assert.equal(motion.held.n3[0]-motion.initial.n3[0],motion.held.child[0]-motion.initial.child[0]);
      assert.deepEqual(motion.initial.camera,motion.held.camera);
      assert.deepEqual(motion.held,motion.after);
    } finally {
      await contact.close();
    }
    const orbit=await browser.newPage({viewport,reducedMotion:'reduce'});
    try {
      await orbit.bringToFront();
      const reversal=await orbitFixture(orbit,url);
      assert.equal(reversal.held,reversal.initial);
      assert.equal(reversal.after,reversal.initial);
    } finally {
      await orbit.close();
    }
    const obstacle=await browser.newPage({viewport,reducedMotion:'no-preference'});
    try {
      await obstacle.bringToFront();
      const result=await obstacleSwapFixture(obstacle,url);
      assert(result.samples.some(s=>s.priorKeys[0]>=.93&&s.currentKeys[0]<=.07),JSON.stringify(result.samples));
      assert(result.samples.every(s=>s.current+s.prior>.93));
      assert.equal(result.held,result.after);
    } finally {
      await obstacle.close();
    }


  }

}
