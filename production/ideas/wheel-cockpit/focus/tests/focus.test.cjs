// 膜宇宙だけに絞った版の試験。実行: node tests/focus.test.cjs [撮影先のディレクトリ]
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const h=fs.readFileSync(path.resolve(__dirname,'../dist/index.html'),'utf8'),end=h.lastIndexOf('})();'),shots=process.argv[2];
// 内部の量を調べるため、読み込むときだけ窓口を足す。
const html=h.slice(0,end)+';window.Q={W,get s(){return s},helm,steer,wildAdvance,wildCamera,get play(){return play},stop(){play=false},touch(){dirty=true}};'+h.slice(end);
const sizes=[['desktop',1360,800,false],['phone',390,844,true],['small',320,640,true]];
async function suite(browser,[name,width,height,touch]){
 const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch}),p=await context.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>m.type()==='error'&&errors.push(m.text()));
 const shot=n=>shots&&p.screenshot({path:path.join(shots,name+'-'+n+'.jpg'),type:'jpeg'});
 await p.route('http://focus.test/**',r=>r.fulfill({contentType:'text/html',body:html}));
 // 前の版の場面の番地で開いても、膜宇宙から始まる。
 await p.goto('http://focus.test/#torus-02A');await p.waitForFunction(()=>land.dataset.place==='sheet0');
 const wide=()=>p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
 assert.ok(await wide()<=0,'横にはみ出さない');
 const inside=await p.evaluate(()=>[...document.querySelectorAll('#run button')].filter(b=>b.offsetParent&&b.closest('#gloveBody,#garage,#sheet')===null).map(b=>{const r=b.getBoundingClientRect();return [b.id,r.left>=0&&r.right<=innerWidth&&r.height>=40&&b.scrollWidth<=b.clientWidth+1]}));
 assert.deepEqual(inside.map(b=>b[0]).sort(),['carBtn','gloveBtn','look','mirrorBar','nextCar','play','prevCar','toBrane'].sort());assert.ok(inside.every(b=>b[1]),JSON.stringify(inside));
 assert.ok(await p.evaluate(()=>play.getBoundingClientRect().bottom<=innerHeight),'スクロールせずに運転できる');
 // 見どころを開くと車は止まり、はしごを曲げられ、閉じると走り出す。
 await p.locator('#look').click();const d0=await p.evaluate(()=>Q.s.dist);await p.waitForTimeout(250);assert.equal(await p.evaluate(()=>Q.s.dist),d0);
 await p.locator('#tryBend').evaluate(e=>{e.value=60;e.dispatchEvent(new Event('input'))});assert.match(await p.locator('#bendWord').textContent(),/右へ/);await shot('look');
 await p.keyboard.press('Escape');assert.ok(await p.locator('#sheet').isHidden());await p.waitForFunction(d=>Q.s.dist>d,d0);
 // 手を離したまま、となりの宇宙へ。途中で曲がったときは、そう言わない。
 const cross=turnAt=>p.evaluate(turnAt=>{Q.stop();const seen=[];for(let i=0;i<900;i++){if(i===turnAt)Q.steer(.02);if(i===turnAt+4)Q.steer(0);Q.wildAdvance(1/60);const c=Q.s.cars[0].site;if(c.kind==='sheet'&&c.b===1&&Q.s.home===1)break}Q.wildCamera(1/60);Q.touch();return [passed.textContent,Q.s.cars[0].tail.filter(f=>f.free===false).length]},turnAt);
 let r=await cross(-9);assert.equal(r[0],'一度も曲がらずに、となりの宇宙へ');assert.equal(r[1],0);await p.waitForTimeout(400);await shot('crossed');assert.ok(await p.evaluate(()=>Math.abs(again.getBoundingClientRect().top-document.getElementById('play').getBoundingClientRect().top)<4||innerWidth>900));
 // 止めると「やり直す」が同じ場所に出る。
 const spot=await p.evaluate(()=>[toBrane,again].map(e=>e.offsetParent!==null));assert.deepEqual(spot,[false,true]);
 await p.locator('#again').click();await p.waitForFunction(()=>land.dataset.place==='sheet0'&&Q.s.dist<1);
 await p.evaluate(()=>{passed.textContent='';Q.stop();for(let i=0;i<500;i++){if(Q.s.cars[0].site.kind==='throat'&&!Q.t){Q.t=i;Q.steer(.02)}else if(Q.t&&i===Q.t+4)Q.steer(0);Q.wildAdvance(1/60);if(Q.t&&Q.s.cars[0].site.kind==='sheet')break}});
 assert.equal(await p.evaluate(()=>passed.textContent),'','途中で曲がった');
 // 車は十二通り。どちらの見え方でも選べる。
 await p.locator('#play').click();const first=await p.locator('#chosen').textContent();await p.locator('#nextCar').click();assert.notEqual(await p.locator('#chosen').textContent(),first);
 await p.locator('#carBtn').click();assert.equal(await p.locator('#bays button').count(),12);await p.locator('#bays button').nth(9).click();await p.waitForTimeout(200);await shot('garage');await p.locator('#shut').click();
 await p.locator('#mirrorBar').click();await p.waitForTimeout(600);assert.ok(await wide()<=0);assert.ok(await p.locator('#carBtn').isVisible()&&await p.locator('#views').isVisible());await shot('outside');
 await p.locator('#seatBtn').click();
 // 指の上下は景色を動かさず、ページの移動に譲る。
 assert.deepEqual(await p.evaluate(()=>[getComputedStyle(cab).touchAction,getComputedStyle(land).touchAction]),['pan-y','pan-y']);
 await p.locator('#gloveBtn').click();assert.ok(await p.locator('#cosmo').isVisible());await p.locator('#cosmo summary').first().click();await p.locator('#whiteOn').click();assert.ok(await p.evaluate(()=>Q.W.white));assert.ok(await wide()<=0);
 assert.deepEqual(errors,[]);await context.close();console.log(name+' 合格')
}
(async()=>{const b=await chromium.launch(),r=await Promise.allSettled(sizes.map(s=>suite(b,s)));await b.close();for(const x of r)if(x.reason){console.error(x.reason);process.exitCode=1}})();
