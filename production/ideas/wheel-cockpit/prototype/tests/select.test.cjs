// 操作で文字が選ばれず、解説文は選べることの試験。実行: node tests/select.test.cjs
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto('file://'+path.resolve(__dirname,'../dist/index.html'));await p.waitForTimeout(600);
 const picked=()=>p.evaluate(()=>getSelection().toString().trim()),drag=async(a,b)=>{await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...b,{steps:6});await p.mouse.up()};
 await p.locator('#gloveBtn').click();
 const terrains=await p.locator('#terrains button').count();
 for(const i of [0,terrains-1]){
  await p.locator('#terrains button').nth(i).click();await p.waitForTimeout(300);
  // 見出しから操作盤の下まで、表示中の文字をすべて二度押しする。
  for(const sel of ['#terrains button','#progress','#label','#badge','#task','#feedback','#deck','#parts','#meaning','#cab']){const el=p.locator(sel).first();if(!await el.isVisible()||!(await el.boundingBox())?.height)continue;await el.scrollIntoViewIfNeeded();const b=await el.boundingBox();await p.mouse.dblclick(b.x+b.width/2,b.y+b.height/2);assert.equal(await picked(),'',sel)}
  await p.evaluate(()=>scrollTo(0,0));await drag([20,20],[370,800]);assert.equal(await picked(),'','画面を縦になぞる');
  const id=await p.locator('#cosmo').isVisible().catch(()=>false)?'#cosmo p':'#notes p',text=p.locator(id).first();await text.scrollIntoViewIfNeeded();const b=await text.boundingBox();
  await drag([b.x+4,b.y+12],[b.x+b.width-20,b.y+b.height-8]);assert.ok((await picked()).length>10,'解説文は選べる');
  await p.locator('#task').scrollIntoViewIfNeeded();const t=await p.locator('#task').boundingBox();await p.mouse.click(t.x+20,t.y+8);assert.equal(await picked(),'','ほかに触れると解除される')
 }
 const css=await p.evaluate(()=>[...document.styleSheets[0].cssRules].some(r=>r.selectorText==='html'&&r.style.userSelect==='none'));assert.ok(css);
 assert.deepEqual(errors,[]);await browser.close();console.log('OK')
})().catch(e=>{console.error(e);process.exit(1)});
