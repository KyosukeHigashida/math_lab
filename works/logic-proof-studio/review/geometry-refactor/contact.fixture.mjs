// The outside box's own output is already in the path of the expanding frame.
export async function contactFixture(page,url,fixture,{capture=()=>{},fit=false,touch,delay=0}={}) {
  await page.addInitScript(({board,positions})=>{
    localStorage.setItem('quivarium:proof-studio:editor:v1',
      JSON.stringify({version:2,active:'free/0',workspaces:{'free/0':{version:2,board,places:positions}}}));
  },fixture);
  await page.goto(url);
  const label=page.locator('[data-port-label="h/n1:0"]');
  await label.scrollIntoViewIfNeeded();
  if(fit) await page.locator('[data-command=fit]').click();
  const scale=await label.evaluate(el=>+el.closest('.sd-board').style.getPropertyValue('--sd-zoom'));
  const snapshot=()=>page.locator('.sd-board').evaluate(board=>{
    const point=id=>{
      const e=board.querySelector('[data-terminal="'+id+'"]');
      return [parseFloat(e.style.left),parseFloat(e.style.top)];
    };
    const frame=id=>{
      const e=board.querySelector('[data-move-box="'+id+'"]');
      return ['x','y','width','height'].map(key=>+e.getAttribute(key));
    };
    const view=board.closest('.sd-viewport');
    return {inside:point('h/n1:0'),external:point('n3>'),child:point('h/n3:0'),
      n1:frame('n1'),n3:frame('n3'),camera:[view.scrollLeft,view.scrollTop]};
  });
  const initial=await snapshot();
  await capture('initial');
  const start=await label.boundingBox();
  const x=start.x+start.width/2,y=start.y+start.height/2;
  const finger=(type,px)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:px===undefined?[]:[{x:px,y}]});
  if(touch) await finger('touchStart',x);
  else {
    await page.mouse.move(x,y);
    await page.mouse.down();
  }
  for(let i=1;i<=21;i++) {
    const next=x+205*scale*i/21;
    if(touch) await finger('touchMove',next);
    else await page.mouse.move(next,y);
    if(delay) await page.waitForTimeout(delay);
  }
  const held=await snapshot();
  await capture('held');
  if(touch) await finger('touchEnd');
  else await page.mouse.up();
  await page.waitForTimeout(120);
  return {initial,held,after:await snapshot()};
}
