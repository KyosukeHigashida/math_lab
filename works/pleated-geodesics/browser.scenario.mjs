export default async function({work,page,assert}){
 const wheel=work.locator('[aria-label="ハンドル"]'),pedal=work.locator('[aria-label="アクセル"]');
 const shot=q=>()=>work.locator(q).evaluate(c=>c.toDataURL());
 const solid=shot('.p-shell canvas'),ride=shot('.p-in canvas'),chart=shot('.p-disc canvas');
 const needles=()=>work.locator('.d-needle').evaluateAll(a=>a.map(e=>!!e.getAttribute('d')));
 const says=()=>work.locator('.d-now span').last().textContent();
 const ask=name=>work.locator('.d-guide button',{hasText:name}).evaluate(e=>e.click());
 // Metres on the trip meters, read back from how far the drums have turned.
 const trip=()=>work.locator('.d-drums').evaluateAll(a=>a.map(d=>[...d.querySelectorAll('b')].reverse().reduce((sum,b,i)=>{
  const t=-parseFloat(b.style.transform.slice(11))*11/100;return sum+(i?Math.floor(t+.02):t)*10**i},0)));
 const boxes=()=>work.locator('.p-shell,.p-in>canvas,.p-disc>canvas,.p-dash,.d-wheel,.d-dial,.d-gas').evaluateAll(a=>a.map(e=>{const r=e.getBoundingClientRect();return [r.x,r.width,r.height]}).flat());
 const depth=async()=>Number(await pedal.getAttribute('aria-valuenow'));
 const before=await boxes();
 // The explanations stay folded away until they are asked for.
 const more=work.locator('.d-more');
 assert.equal(await work.locator('.d-guide').isVisible(),false);assert.equal(await work.locator('[data-topic]').first().isVisible(),false);
 await more.click();assert.equal(await more.getAttribute('aria-expanded'),'true');assert.ok(await work.locator('.d-guide').isVisible());
 // Lift the foot: the car comes to rest.
 await pedal.focus();await page.keyboard.down('ArrowDown');
 await page.waitForFunction(e=>e.getAttribute('aria-valuenow')==='0',await pedal.elementHandle());await page.keyboard.up('ArrowDown');
 for(let i=0,was='';i<30;i++){const now=await chart();if(now===was)break;was=now;await page.waitForTimeout(250)}
 // Turning the sculpture leaves the other two views alone.
 const still=[await solid(),await ride(),await chart()];
 await work.locator('.p-shell canvas').press('ArrowRight');await page.waitForTimeout(150);
 assert.ok(await solid()!==still[0],'立体が回らない');
 assert.ok(await ride()===still[1],'本人の景色が視点の回転で変わった');assert.ok(await chart()===still[2],'円盤が視点の回転で変わった');
 // A tap on the pedal starts the car, and it keeps going with the finger away.
 await pedal.scrollIntoViewIfNeeded();
 const p=await pedal.boundingBox();
 await page.mouse.click(p.x+p.width/2,p.y+p.height*.3);await page.waitForTimeout(500);
 assert.ok(await depth()>40);assert.ok(await chart()!==still[2],'円盤の道が進まない');
 assert.deepEqual(await needles(),[false,false,true]);assert.match(await says(),/^左右とも \d+ m$/);
 // Turn the wheel to the left and hold it: the right wheel runs faster and farther.
 const w=await wheel.boundingBox(),cx=w.x+w.width/2,cy=w.y+w.height/2,r=w.width*.375;
 await page.mouse.move(cx,cy-r);await page.mouse.down();
 for(let a=10;a<=80;a+=10)await page.mouse.move(cx-r*Math.sin(a*Math.PI/180),cy-r*Math.cos(a*Math.PI/180));
 await page.waitForTimeout(1000);
 assert.ok(Number(await wheel.getAttribute('aria-valuenow'))<-50);
 let [left,right]=await trip();assert.ok(right>left+.3,`左 ${left} 右 ${right}`);assert.deepEqual(await needles(),[true,true,false]);
 assert.match(await says(),/^右の車輪が \d+\.\d m 長い$/);
 // Let go: the wheel returns to straight, the needles meet and the two distances agree.
 await page.mouse.up();
 await page.waitForFunction(e=>e.getAttribute('aria-valuenow')==='0',await wheel.elementHandle());await page.waitForTimeout(800);
 assert.ok(await depth()>40,'手を離すとアクセルが戻った');
 [left,right]=await trip();assert.ok(left>1&&Math.abs(left-right)<.02,`左 ${left} 右 ${right}`);
 assert.deepEqual(await needles(),[false,false,true]);assert.match(await says(),/^左右とも \d+ m$/);
 // The screen explains the part that is asked about, and the part that is touched.
 await ask('光る縁');assert.match(await says(),/^次の縁まで \d+ m$/);
 for(const name of ['針','破線','円盤']){await ask(name);assert.ok(await says())}
 await work.locator('.d-trip').click();assert.equal(await work.locator('.d-guide [aria-pressed=true]').textContent(),'数字');
 await more.evaluate(e=>e.click());assert.equal(await work.locator('.d-guide').isVisible(),false);
 const after=await boxes();before.forEach((v,i)=>assert.ok(Math.abs(v-after[i])<1));
 await work.locator('[data-reset]').click();
 await pedal.focus();await page.keyboard.down('ArrowDown');await page.waitForFunction(e=>e.getAttribute('aria-valuenow')==='0',await pedal.elementHandle());await page.keyboard.up('ArrowDown');
 // Handling the work marks no text and lets go of any marked before; the commentary can still be copied.
 const marked=()=>page.evaluate(()=>getSelection().toString().trim());
 const words=page.locator('.work-interpretation p').first();
 await words.click({clickCount:3});assert.ok(await marked(),'解題を選択できない');
 for(const q of ['.p-out figcaption','.d-gas span','.d-trip','.d-more','.p-shell canvas']){
  await work.locator(q).click({clickCount:3});assert.equal(await marked(),'',`${q} で文字が選択された`);
 }
 await work.locator('.p-in figcaption').hover();await page.mouse.down();await work.locator('.d-dial').hover();await page.mouse.up();
 assert.equal(await marked(),'','なぞると文字が選択された');
 // The car waits while the work is out of sight, and drives on when it is back.
 await pedal.scrollIntoViewIfNeeded();
 const g=await pedal.boundingBox();await page.mouse.click(g.x+g.width/2,g.y+g.height*.3);await page.waitForTimeout(300);
 const away=await page.evaluate(()=>{const d=document.createElement('div');d.style.height='3000px';d.id='far';document.body.append(d);scrollTo(0,document.documentElement.scrollHeight);return scrollY});
 assert.ok(away>1000);await page.waitForTimeout(400);
 const rest=await trip();await page.waitForTimeout(600);assert.deepEqual(await trip(),rest,'見えない間も車が走っている');
 await page.evaluate(()=>{document.querySelector('#far').remove();scrollTo(0,0)});await page.waitForTimeout(800);
 assert.ok((await trip())[0]>rest[0],'戻っても車が走らない');
}
