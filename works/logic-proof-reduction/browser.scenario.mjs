export async function gesture(page, source, target) {
  await source.scrollIntoViewIfNeeded();
  const first=await source.boundingBox();
  const x=first.x+first.width*.56,y=first.y+first.height*.55;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+9,y,{steps:2});
  if (target) {
    await target.scrollIntoViewIfNeeded();
    const box=await target.boundingBox();
    await page.mouse.move(box.x+box.width*.56,box.y+box.height*.48,{steps:5});
  } else await page.mouse.move(x+35,y-23,{steps:5});
  await page.mouse.up();
}

export const internalLayout = stage => stage.evaluate(element => {
  const nodes=[...element.querySelectorAll('[data-node]')].map(node=>node.getBoundingClientRect());
  const lines=[...element.querySelectorAll('[data-rule-line]')].map(node=>node.getBoundingClientRect());
  const plane=element.querySelector('.pr-plane').getBoundingClientRect();
  const cross=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&
    Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
  const collisions=nodes.some((node,i)=>nodes.slice(i+1).some(other=>cross(node,other)));
  const lineCross=lines.some(line=>nodes.some(node=>line.y>node.top+1 && line.y<node.bottom-1 &&
    Math.min(line.right,node.right)-Math.max(line.left,node.left)>2));
  const clipped=nodes.some(node=>node.left<plane.left-1 || node.right>plane.right+1 ||
    node.top<plane.top-1 || node.bottom>plane.bottom+1);
  return {collisions,lineCross,clipped};
});

export default async function ({page,work,assert,perform}) {
  const stage=work.locator('.pr-stage');
  const math=()=>stage.locator('[data-tex]').evaluateAll(nodes=>nodes.map(node=>node.dataset.tex));
  const action=id=>perform(()=>work.locator('[data-action='+id+']').click());
  const select=i=>perform(()=>work.locator('[data-example-choice="'+i+'"]').click());
  const redex=path=>stage.locator('[data-path="'+path+'"]');
  const settle=phase=>stage.locator('xpath=self::*[@data-phase="'+phase+'"]').waitFor();
  async function conclude() {
    while (await stage.getAttribute('data-phase')!=='idle') await action('step');
  }
  const geometry=await stage.boundingBox();
  assert.deepEqual(await internalLayout(stage),{collisions:false,lineCross:false,clipped:false});
  assert.equal(await stage.locator('[data-inference]').count(),4);
  const positions = () => stage.locator('[data-node]').evaluateAll(nodes => nodes.map(node => {
    const {x,y,width,height} = node.getBoundingClientRect();
    return [x + scrollX, y + scrollY, width, height];
  }));
  const shapes = await positions();
  assert.equal(await stage.locator('[data-shape=B]').count(), 2);
  await perform(()=>work.locator('[data-reading-choice=formulas]').click());
  assert.equal(await stage.locator('.pr-pieces').first().evaluate(node => getComputedStyle(node).opacity), '0');
  assert.deepEqual(await positions(), shapes);
  await perform(()=>work.locator('[data-reading-choice=shapes]').click());
  assert(! (await math()).some(tex=>/\\lambda|\\pi|\\cdot(?: |$)/.test(tex)));
  await gesture(page,redex(''));
  await settle('0');
  assert.equal(await stage.locator('[data-node][data-mark=keep]').count(),1);
  await work.locator('[data-action=play]').click();
  assert.equal(await work.locator('[data-action=play]').getAttribute('aria-pressed'),'true');
  await work.locator('[data-action=play]').click();
  assert.equal(await work.locator('[data-action=play]').getAttribute('aria-pressed'),'false');
  if (await stage.getAttribute('data-phase')==='0') await action('step');
  assert.equal(await stage.locator('[data-node][data-mark=remove]').count(),1);
  await action('back');
  await conclude();
  assert.equal(await stage.getAttribute('data-normal'),'true');
  assert.equal(await stage.locator('[data-node]').count(),1);
  assert(await stage.locator('.pr-result').isVisible());
  const later=await stage.boundingBox();
  // Firefox returns small floating-point differences after scrolling the page.
  assert.ok(Math.abs(later.width-geometry.width) < .001 && Math.abs(later.height-geometry.height) < .001);
  await action('undo');
  assert.equal(await stage.getAttribute('data-normal'),'false');
  await action('redo');
  assert.equal(await stage.getAttribute('data-normal'),'true');

  await select(6);
  await perform(()=>redex('').press('Enter'));
  await conclude();
  assert.equal(await stage.locator('[data-node]').count(),3);
  assert.equal(await stage.locator('[data-tex="B"]').count(),1);
  assert.deepEqual(await internalLayout(stage),{collisions:false,lineCross:false,clipped:false});

  await select(9);
  assert.deepEqual(await internalLayout(stage),{collisions:false,lineCross:false,clipped:false});
  const destination=stage.locator('.pr-scope').first();
  const argument=stage.locator('[data-carry=""]');
  await argument.scrollIntoViewIfNeeded();
  const argumentBox=await argument.boundingBox();
  const originX=argumentBox.x+argumentBox.width*.7;
  const originY=argumentBox.y+argumentBox.height*.6;
  await page.mouse.move(originX,originY);
  await page.mouse.down();
  await page.mouse.move(originX+26,originY+20,{steps:4});
  await page.mouse.up();
  assert.equal(await stage.getAttribute('data-phase'),'idle');
  assert.equal(await stage.locator('[data-carry=""]').count(),1);
  await gesture(page,stage.locator('[data-carry=""]'),destination);
  await settle('0');
  await action('step');
  await action('step');
  assert.equal(await stage.locator('.pr-motion [data-copy]').count(),2);
  assert.equal(await stage.locator('.pr-motion .pr-inference').count(),2);
  await action('cancel');
  assert.equal(await stage.locator('[data-carry=""]').count(),1);
  await gesture(page,stage.locator('[data-carry=""]'),destination);
  await settle('0');
  await conclude();
  assert.equal(await stage.getAttribute('data-normal'),'true');
  assert.deepEqual(await internalLayout(stage),{collisions:false,lineCross:false,clipped:false});

  for (const [example,uses] of [[7,0],[10,3]]) {
    await select(example);
    await perform(()=>redex('').click());
    await action('step');
    await action('step');
    assert.equal(await stage.locator('.pr-motion [data-copy]').count(),uses);
    await conclude();
    assert.equal(await stage.getAttribute('data-normal'),'true');
    assert.deepEqual(await internalLayout(stage),{collisions:false,lineCross:false,clipped:false});
  }

  await select(11);
  await perform(()=>redex('').click());
  await conclude();
  assert.equal(await stage.locator('[data-reference="g:y"]').count(),1);
  assert.equal(await stage.locator('[data-reference^="b:"]').count(),1);
  await select(12);
  assert.equal(await work.locator('[data-vertex]').count(),6);
  await perform(()=>redex('').click());
  await conclude();
  const larger=await stage.locator('[data-node]').count();
  assert(larger>5);
  await perform(()=>work.locator('[data-vertex="0"]').click());
  await perform(()=>redex('1').click());
  await conclude();
  await perform(()=>redex('').click());
  await conclude();
  assert.equal(await stage.getAttribute('data-normal'),'true');
  const end=await work.locator('[data-vertex][aria-current=true]').getAttribute('data-vertex');
  assert(await work.locator('[data-to="'+end+'"]').count()>1);
  await perform(()=>work.locator('[data-vertex="0"]').click());
  await perform(()=>redex('').click());
  await conclude();
  while (await stage.getAttribute('data-normal')!=='true') {
    await perform(()=>stage.locator('[data-path]').first().click());
    await conclude();
  }
  assert.equal(await work.locator('[data-vertex][aria-current=true]').getAttribute('data-vertex'),end);
  assert.equal(await work.locator('[data-edge][data-traversed=true]').count(),5);
  await action('reset');
  await perform(()=>work.locator('[data-action=auto]').click());
  await stage.locator('xpath=self::*[@data-normal="true"]').waitFor({timeout:4000});
  assert.equal(await work.locator('[data-edge][data-traversed=true]').count(),2);
}
