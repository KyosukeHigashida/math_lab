const terminal = id => '[data-terminal="'+id+'"]';
const entry = id => '[data-enter="'+id+'"]';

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
  const choose=value=>perform(()=>work.locator('select').selectOption(value));
  const rule=(name,index='')=>perform(()=>work.locator('[data-add="'+name+'"][data-index="'+index+'"]').click());
  const extend=async(id,name,index='')=>{await click(id);await rule(name,index);};
  const link=async(a,b)=>{await click(a);await perform(()=>click(b));};
  const drag=(a,b)=>perform(()=>dragWire(page,work,a,b));
  const room=id=>perform(()=>work.locator(entry(id)).click());
  const done=async expected=>assert.equal(await board.getAttribute('data-solved'),String(expected));
  const cmd=name=>work.locator('[data-command="'+name+'"]');

  await perform(()=>dragWire(page,work,'h/given0','n1:0',{offset:13,onSnap:async port=>assert.equal(await port.getAttribute('data-snap'),'yes')}));
  await perform(()=>dragWire(page,work,'n1:1','h/given1'));
  await link('n1>','goal');
  await done(true);
  await perform(()=>cmd('undo').click());
  await done(false);
  await perform(()=>cmd('redo').click());
  await done(true);

  await click('goal');
  await perform(()=>cmd('cut').click());
  await done(false);
  await perform(()=>cmd('undo').click());
  await done(true);

  await choose('2');
  await extend('goal','arrowI');
  await room('n1:0');
  await extend('n1:0','andI');
  await extend('h/n1:0','andR','0');
  await extend('h/n1:0','andL','0');
  await drag('n3>','n2:0');
  await link('n4>','n2:1');
  await done(true);
  assert.equal(await board.locator('.sd-branch').count(),1);

  await choose('3');
  await extend('goal','arrowI');
  await room('n1:0');
  await extend('n1:0','arrowI');
  await room('n2:0');
  await drag('n2:0|h/n1:0','n2:0');
  await done(true);
  assert.equal(await board.locator('.sd-stop').count(),1);

  await choose('4');
  await extend('goal','arrowI');
  await room('n1:0');
  await extend('n1:0','arrowI');
  await room('n2:0');
  await extend('n2:0','arrowI');
  await room('n3:0');
  await extend('n3:0|h/n1:0','arrowE','0');
  await extend('n3:0','arrowE');
  await link('h/n3:0','n4:1');
  await link('n3:0|h/n2:0','n5:0');
  await drag('n4>','n5:1');
  await done(true);

  await choose('5');
  await extend('goal','arrowI');
  await room('n1:0');
  await extend('n1:0','orE');
  await link('h/n1:0','n2:0');
  await room('n2:1');
  await extend('n2:1','orR');
  await link('h/n2:1','n3:0');
  await done(false);
  await room('n1:0');
  await room('n2:2');
  await extend('n2:2','orL');
  await drag('h/n2:2','n4:0');
  await done(true);

  await choose('0');
  await work.locator(terminal('goal')).press('Enter');
  await rule('arrowI');
  await room('n1:0');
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
  await room('n1:0');
  await extend('h/n1:0','andR','0');
  await extend('h/n1:0','andL','0');
  await extend('n1:0','orE');
  await link('n2>','n4:0');
  for (const [branch,injection,projected] of [[1,'orL','n3>'],[2,'orR','n3>']]) {
    await room('n4:'+branch);
    await extend('n4:'+branch,injection);
    const injectionId=branch===1?'n5':'n7';
    const conjunction=branch===1?'n6':'n8';
    await extend(injectionId+':0','andI');
    await link('n4:'+branch+'|'+projected,conjunction+':0');
    await link('h/n4:'+branch,conjunction+':1');
    await room('n1:0');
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
  const freeBox=await board.locator('[data-enter]').getAttribute('data-enter');
  await room(freeBox);
  await drag('h/'+freeBox,freeBox);
  await done(true);

  if(width===390) {
    const viewport=page.viewportSize();
    try {
      await page.setViewportSize({...viewport,width:320});
      await choose('intro');
      await perform(()=>dragWire(page,work,'h/given0','n1:0',{offset:12}));
      assert.equal(await work.locator(terminal('n1:0')).getAttribute('data-proven'),'true');
    } finally {
      await page.setViewportSize(viewport);
    }
  }
}
