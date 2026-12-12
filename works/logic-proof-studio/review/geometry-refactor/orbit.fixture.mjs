// Real pointer moves around a fixed output, returning to identical coordinates.
export async function orbitFixture(page, url) {
  await page.addInitScript(() => {
    const atom = {op:'A'};
    const board = {task:'free', classical:false, next:1, goal:atom,
      context:[{id:'given0',type:atom}], blocks:{}, edges:{goal:'h/given0'}, pins:{}, scraps:[]};
    const places = {'h/given0':{x:300,y:230},goal:{x:430,y:330}};
    localStorage.setItem('math-lab:proof-studio:editor:v1',
      JSON.stringify({version:2,active:'free/0',workspaces:{'free/0':{version:2,board,places}}}));
  });
  await page.goto(url);
  const wire=page.locator('[data-edge=goal]');
  const label=page.locator('[data-port-label=goal]');
  await wire.waitFor({state:'attached'});
  await label.scrollIntoViewIfNeeded();
  const initial=await wire.getAttribute('d');
  const start=await label.boundingBox();
  const x=start.x+start.width/2,y=start.y+start.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  for(const [dx,dy] of [[0,-210],[-260,-210],[-260,0],[0,0]]) {
    await page.mouse.move(x+dx,y+dy,{steps:28});
  }
  const held=await wire.getAttribute('d');
  await page.mouse.up();
  await wire.waitFor({state:'attached'});
  const after=await wire.getAttribute('d');
  const labelLeft=await label.evaluate(el=>el.style.left);
  return {initial,held,after,labelLeft};
}
