// Real pointer moves around a fixed output, returning to identical coordinates.
export async function orbitFixture(page, url, {delay=0,capture=()=>{}}={}) {
  await page.addInitScript(() => {
    const atom = {op:'A'};
    const board = {task:'free', classical:false, next:1, goal:atom,
      context:[{id:'given0',type:atom}], blocks:{}, edges:{goal:'h/given0'}, pins:{}, scraps:[]};
    const places = {'h/given0':{x:300,y:230},goal:{x:430,y:330}};
    localStorage.setItem('quivarium:proof-studio:editor:v1',
      JSON.stringify({version:2,active:'free/0',workspaces:{'free/0':{version:2,board,places}}}));
  });
  await page.goto(url);
  const wire=page.locator('[data-edge=goal]');
  const label=page.locator('[data-port-label=goal]');
  await wire.waitFor({state:'attached'});
  await label.scrollIntoViewIfNeeded();
  const initial=await wire.getAttribute('d');
  await capture('initial');
  const start=await label.boundingBox();
  const x=start.x+start.width/2,y=start.y+start.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  let previous=[0,0];
  for(const [index,[dx,dy]] of [[0,-210],[-260,-210],[-260,0],[0,0]].entries()) {
    for(let step=1;step<=28;step++) {
      const t=step/28;
      await page.mouse.move(x+previous[0]*(1-t)+dx*t,y+previous[1]*(1-t)+dy*t);
      if(delay) await page.waitForTimeout(delay);
    }
    await capture('side-'+index);
    previous=[dx,dy];
  }
  const held=await wire.getAttribute('d');
  await page.mouse.up();
  await wire.waitFor({state:'attached'});
  const after=await wire.getAttribute('d');
  const labelLeft=await label.evaluate(el=>el.style.left);
  return {initial,held,after,labelLeft};
}
