export default async function ({page,work,width,browserName,assert}) {
  const control=name=>work.locator('[data-'+name+']');
  const handle=id=>work.locator('[data-handle="'+id+'"]');
  const read=key=>work.getAttribute('data-'+key);
  const model=async value=>work.locator('[data-setting=model]').selectOption(value);
  const near=(a,b,t=1e-6)=>assert(Math.abs(a-b)<=t,`${a} != ${b}`);
  async function move(id,dx,dy) {
    const target=handle(id);
    await target.scrollIntoViewIfNeeded();
    const b=await target.boundingBox(),p={x:b.x+b.width/2,y:b.y+b.height/2};
    if(browserName==='chromium'&&width===390){
      const session=await page.context().newCDPSession(page);
      try{
        await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});
        for(let i=1;i<=8;i++)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:p.x+dx*i/8,y:p.y+dy*i/8}]});
        await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }finally{await session.detach();}
    }else{
      await page.mouse.move(p.x,p.y);await page.mouse.down();await page.mouse.move(p.x+dx,p.y+dy,{steps:8});await page.mouse.up();
    }
  }
  const section=await read('section'), action=await read('action');
  await move('vector',25,-12);
  assert.equal(await read('section'),section);
  assert.notEqual(await read('action'),action);
  await work.locator('[data-setting=view]').selectOption('sections');
  const scalar=await read('scalar');
  await handle('section1').press('ArrowRight');assert.notEqual(await read('scalar'),scalar);
  await model('sphere');assert.equal(await read('ric'),'1,1,1,1');
  const sphere=await read('section');
  await model('product');assert.equal(await read('ric'),'1,1,1,1');
  assert.notEqual(await read('section'),sphere);
  await model('weyl');assert.equal(await read('ric'),'0,0,0,0');assert.equal(await read('scalar'),'0');
  await control('reset').click();
  const geometry=async()=>work.locator('.ca-instrument').evaluate(el=>{
    const boxes=[el,el.querySelector('.ca-figure'),el.querySelector('.ca-note'),el.querySelector('.ca-controls')];
    return boxes.map(a=>{const r=a.getBoundingClientRect();return [r.x,r.width,r.height];});
  });
  const before=await geometry();
  const play=control('play'), stop=control('stop');
  await play.click();
  await page.waitForFunction(el=>el.dataset.phase!=='manual',await work.elementHandle());
  await stop.click();
  const stopped=await work.locator('svg').innerHTML();
  await page.waitForTimeout(110);
  assert.equal(await work.locator('svg').innerHTML(),stopped);
  await play.click();
  await page.waitForFunction(el=>el.querySelector('[data-play]').getAttribute('aria-pressed')==='false',await work.elementHandle(),{timeout:10000});
  const after=await geometry();
  for(let i=0;i<before.length;i++) for(let j=0;j<3;j++)near(before[i][j],after[i][j],1);
  assert.equal(await work.locator('svg').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await control('reset').click();
  assert.equal(await read('phase'),'manual');
}
