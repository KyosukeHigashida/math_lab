// The outside box's own output is already in the path of the expanding frame.
export async function contactFixture(page,url,fixture,{capture=()=>{}}={}) {
  await page.addInitScript(({board,positions})=>{
    localStorage.setItem('math-lab:proof-studio:editor:v1',
      JSON.stringify({version:2,active:'free/0',workspaces:{'free/0':{version:2,board,places:positions}}}));
  },fixture);
  await page.goto(url);
  const label=page.locator('[data-port-label="h/n1:0"]');
  await label.scrollIntoViewIfNeeded();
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
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+205,y,{steps:21});
  const held=await snapshot();
  await capture('held');
  await page.mouse.up();
  await page.waitForTimeout(120);
  return {initial,held,after:await snapshot()};
}
