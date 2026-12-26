// Run with Playwright installed, passing the URL of the served dist directory.
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch();
 try{
  for(const [width,height] of [[375,812],[390,844],[430,932],[812,375],[1280,800]]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',e=>errors.push(e));
   await page.goto(process.argv[2]);
   const next=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   const cv=page.locator('main canvas'),output=page.locator('#amount output');
   for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    await page.locator('nav button').nth(i).tap();await page.locator('#modes button').nth(j).tap();await next();
    let panel=page.locator('#panel'),y=(await panel.boundingBox()).y;
    const seek=page.locator('#progress');
    await seek.press('Home');await seek.press('PageUp');await next();
    assert(Math.abs((await panel.boundingBox()).y-y)<1.1);
    await seek.press('End');await next();
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth&&document.body.scrollHeight<=innerHeight+1));
    const b=await cv.boundingBox(),x=b.x+b.width*.32,cy=b.y+b.height*.5;
    await page.mouse.move(x,cy);await page.mouse.down();
    await page.mouse.move(x+b.width*.25,cy,{steps:12});await page.mouse.up();
    if(i===2)assert.equal(await page.locator('.row.hot').count(),1);
   }
   await cv.press('w');await next();
   assert(await page.locator('#recenter').isEnabled());
   await page.locator('#recenter').tap();await next();
   assert(await page.locator('#recenter').isDisabled());
   await page.locator('#smoothOpen').tap();await next();
   for(const choice of await page.locator('.choose button').all()){
    await choice.tap();
    const radius=page.locator('#distance'),values=page.locator('#study strong');
    const surfaces=page.locator('#study canvas'),left=surfaces.first(),right=surfaces.last();
    await right.press('Home');await next();
    await radius.press('End');await next();
    assert.equal(await values.first().innerText(),await values.last().innerText());
    await radius.press('Home');await next();
    assert.notEqual(await values.first().innerText(),await values.last().innerText());
    const sign=(await choice.innerText()).includes('切')?-1:1;
    const ratio=async()=>parseFloat(await values.last().innerText());
    const atOrigin=await ratio();
    for(const panel of [right,left]){
     await panel.scrollIntoViewIfNeeded();
     const box=await panel.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
     await page.mouse.move(x,y);await page.mouse.down();
     await page.mouse.move(x+box.width*.2,y,{steps:8});await page.mouse.up();await next();
     assert.equal(await values.first().innerText(),'100%');
     assert(((await ratio())-100)*sign>0);
     if(sign<0)assert.equal(await ratio(),atOrigin);
     await panel.press('Home');await next();
     assert.notEqual(await values.first().innerText(),'100%');
     assert.equal(await ratio(),atOrigin);
    }
    await page.locator('#shift').tap();await next();
    assert.equal(await values.first().innerText(),'100%');
    await page.locator('#shift').tap();await next();
    assert.notEqual(await values.first().innerText(),'100%')
   }
   await page.locator('#study .close').tap();await next();
   const before=await output.innerText();await page.locator('#less').tap();assert.notEqual(before,await output.innerText());
   await page.locator('#reset').tap();await next();assert.equal(await output.innerText(),'75°');
   assert.deepEqual(errors,[]);await page.close()
  }
 }finally{await browser.close()}
})()
