// Cross a large obstruction with a fixed wire. Sample the two strokes
// during the side change, then wait for the one final route.
export async function obstacleSwapFixture(page,url) {
  await page.addInitScript(()=>{
    const a={op:'A'};
    const board={task:'free',classical:false,next:2,goal:a,context:[{id:'given0',type:a}],
      blocks:{n1:{id:'n1',scope:'board',rule:'arrowI'}},edges:{goal:'h/given0'},pins:{},scraps:[]};
    const places={'h/given0':{x:300,y:230},goal:{x:700,y:260},
      n1:{x:470,y:395,frame:{x:410,y:370,width:180,height:242}},
      'n1>':{x:500,y:622},'h/n1:0':{x:500,y:446},'n1:0':{x:500,y:549}};
    localStorage.setItem('quivarium:proof-studio:editor:v1',JSON.stringify({version:2,board,places}));
  });
  await page.goto(url);
  const path=page.locator('[data-edge=goal]');
  await path.waitFor({state:'attached'});
  await page.locator('[data-command=fullscreen]').click();
  const bounds=await page.locator('[data-move-box=n1]').boundingBox();
  const x=bounds.x+1,y=bounds.y+bounds.height*.43;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x,y-244);
  const samples=[];
  for(let dy=248;dy<=284;dy+=4) {
    await page.mouse.move(x,y-dy);
    samples.push(await path.evaluate(ink=>{
      const prior=ink.parentNode.querySelector('[data-route-trail]');
      const opacity=node=>node?Number(getComputedStyle(node).opacity):0;
      const keys=node=>node?.getAnimations().flatMap(a=>a.effect.getKeyframes().map(k=>Number(k.opacity)))??[];
      return {current:opacity(ink),prior:opacity(prior),currentKeys:keys(ink),priorKeys:keys(prior)};
    }));
  }
  const held=await path.getAttribute('d');
  await page.mouse.up();
  await page.locator('[data-route-trail]').first().waitFor({state:'detached'});
  return {samples,held,after:await path.getAttribute('d')};
}
