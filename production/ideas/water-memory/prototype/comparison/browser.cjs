const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
const {observeInteraction}=await import(process.env.SAMPLER||'../../../../../tests/interaction-quality.mjs');
const browser=await chromium.launch({executablePath:process.env.CHROME});
try{
for(const [width,height] of [[375,812],[390,844],[1280,900],[812,375],[430,932]]){
 const mobile=width<1000;
 const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.argv[2]);
 const shot=async name=>{if(process.env.SHOTS)await page.screenshot({path:'/tmp/'+width+name+'.png'})};
 const rect=async s=>page.locator(s).boundingBox();
 const tap=async s=>page.locator(s)[mobile?'tap':'click']({timeout:2000});
 const start='[data-act=start] .hit',reset='[data-act=reset] .hit';
 const pos=await rect(start);assert(pos.width>=44);
 const state=()=>page.evaluate(()=>[m.start,m.reset,m.pressure,out.out,fb.out,prime.out,scrollY,document.documentElement.scrollWidth,scene.stageTime]);
 await shot('before');
 assert((await state())[7]<=width);
 const foot=await rect('footer');console.log(width,foot.y+foot.height,pos.width);
 const initial=await observeInteraction(page,async()=>{
 await tap(start);assert((await state())[0]>0);
 await page.waitForTimeout(330);await tap('#base');await tap('#follow');
 },{marker:'#art'});console.log('start',JSON.stringify(initial));
 await shot('during');
 await page.waitForFunction(()=>fb.out&&!prime.out&&m.start===0,null,{timeout:7500});
 await shot('after');
 await tap('#pause');const a=await state();await tap('#base');await tap('#follow');assert.deepEqual(await state(),a);
 await tap('#pause');
 const stress=await observeInteraction(page,async()=>{
 for(let i=0;i<8;i++)await tap(i%2?'#follow':'#base');
 await page.mouse.move(pos.x+pos.width/2,pos.y+pos.height/2);await page.mouse.down();
 await page.mouse.move(width-2,5,{steps:14});await page.mouse.up();
 await page.locator(start).dispatchEvent('pointercancel',{pointerId:1});
 },{marker:'[data-act=start]'});
 console.log('stress',JSON.stringify(stress));
 assert.deepEqual((await state()).slice(2,5),[1,true,true]);
 assert.equal((await state())[6],0);
 assert(Math.abs((await rect('footer')).y-foot.y)<1);
 await tap(reset);await tap(start);assert.equal((await state())[0],0);
 await page.waitForFunction(()=>!m.reset&&!m.pressure&&!out.out,null,{timeout:6500});
 await page.locator('[data-act=start]').press('Enter');assert((await state())[0]>0);
 await tap('#control button:last-child');assert((await state())[1]>0);
 await page.emulateMedia({reducedMotion:'reduce'});await page.reload();assert(await page.evaluate(()=>paused));
 await tap('#control button:first-child');assert((await state())[0]>0);
 assert.deepEqual(errors,[]);await page.close();console.log(width,'OK');
}
}finally{await browser.close()}
})()
