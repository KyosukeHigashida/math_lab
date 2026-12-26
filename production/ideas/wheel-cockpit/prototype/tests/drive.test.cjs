// ハンドル・アクセル・車庫・各場面の操作試験。運転席に座ったままで行う。実行: node tests/drive.test.cjs [撮影先のディレクトリ]
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const page0='file://'+path.resolve(__dirname,'../dist/index.html'),shots=process.argv[2];
const sizes=[['desktop',1360,800,false],['phone',390,844,true],['small',320,640,true]];
async function suite(browser,[name,width,height,touch]){
 const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:shots?1:.5});
 const p=await context.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>m.type()==='error'&&errors.push(m.text()));
 const shot=n=>shots&&p.screenshot({path:path.join(shots,name+'-'+n+'.jpg'),type:'jpeg'});
 const read=()=>p.evaluate(()=>({x:+helm.getAttribute('aria-valuenow'),l:+v0.textContent.replace(/\D/g,''),r:+v1.textContent.replace(/\D/g,''),gas:+pedal.getAttribute('aria-valuenow'),odo:[0,1].map(i=>[...document.querySelectorAll('#odo'+i+' b')].map(b=>-parseFloat(b.style.transform.slice(11))*.11)),badge:badge.textContent,m:+progress.textContent.replace(/[^\d.]/g,''),deck:deck.getBoundingClientRect().top+scrollY,wide:document.documentElement.scrollWidth-innerWidth}));
 const at=async(sel,dx=0,dy=0)=>{const b=await p.locator(sel).boundingBox();return[b.x+b.width*(.5+dx),b.y+b.height*(.5+dy)]};
 const rest=ms=>p.waitForTimeout(ms*1.3),scene=async i=>{await p.locator('#nav button').nth(i).click();await rest(250)};
 const reveal=()=>p.locator('#deck').scrollIntoViewIfNeeded();
 // 輪の上端をつかみ、中心のまわりに deg 度まわす。
 const turn=async(deg,hold)=>{
  await reveal();const [cx,cy]=await at('#helm'),r=(await p.locator('#helm').boundingBox()).width*.37;
  await p.mouse.move(cx,cy-r);await p.mouse.down();
  for(let i=1;i<=8;i++){const a=deg*i/8*Math.PI/180;await p.mouse.move(cx+r*Math.sin(a),cy-r*Math.cos(a))}
  await rest(700);const during=await read();if(hold)await hold();await p.mouse.up();return during
 };
 await p.goto(page0);await rest(300);await p.locator('#terrains button').nth(1).click();await rest(500);await shot('space');
 const start=await read();assert.equal(start.x,0);assert.equal(start.l,start.r,'手を離しているときは左右が同じ速さ');assert.ok(start.wide<=0,'横にはみ出さない');

 let q=await turn(70);assert.ok(q.x>50&&q.l>q.r,'右に切ると左の輪が速い');assert.equal(q.badge,'右へ旋回');
 await rest(900);q=await read();assert.equal(q.x,0,'手を離すとまっすぐに戻る');assert.equal(q.l,q.r);
 q=await turn(-70,()=>shot('turning'));assert.ok(q.x<-50&&q.r>q.l);
 q=await turn(300);assert.equal(q.x,100,'端で止まる');await rest(900);
 assert.equal((await read()).deck,start.deck,'運転中に操作盤が動かない');

 // アクセルは踏んだ深さで止まる。板を叩くと一段深く、押し下げると停止。
 const tap=async()=>{const b=await p.locator('#plate rect').boundingBox();await p.mouse.move(b.x+b.width/2,b.y+b.height/2);await p.mouse.down();await p.mouse.up()};
 const slide=async dy=>{const b=await p.locator('#plate rect').boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y+dy,{steps:6});await p.mouse.up()};
 await tap();await rest(2200);const fast=await read();assert.ok(fast.l>start.l+6,'叩くと一段速くなる');
 await rest(900);assert.equal((await read()).l,fast.l,'手を離しても同じ速さで走り続ける');await shot('pedal');
 await slide(200);await rest(2600);q=await read();assert.equal(q.gas,0);assert.equal(q.l,0,'戻すと止まる');const halt=q.m;await rest(400);assert.equal((await read()).m,halt);
 await slide(-45);await rest(2200);const c=await read();assert.ok(c.l>15&&c.l===c.r);
 const meters=c.odo.map(o=>o.reduce((a,d,k)=>a+Math.floor(d+1e-3)*10**(3-k),0)).reduce((a,b)=>a+b)/2;assert.ok(Math.abs(meters-c.m)<12,'走行距離計が道のりと合う '+meters+' '+c.m);

 // 車輪を手で固定する操作は無い。
 assert.equal(await p.locator('button#hub').count(),0);

 // 二本の指で同時に操作する。
 if(touch){
  const cdp=await context.newCDPSession(p),[hx,hy]=await at('#helm',0,-.37),[gx,gy]=await at('#plate rect'),send=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y,id])=>({x,y,id}))});
  await send('touchStart',[[hx,hy,1]]);await send('touchStart',[[hx,hy,1],[gx,gy,2]]);
  for(let i=1;i<9;i++){await send('touchMove',[[hx+i*4,hy+i*2,1],[gx,gy-i*3,2]]);await rest(60)}
  const both=await read();await send('touchEnd',[]);
  assert.ok(both.x>10&&both.gas>c.gas,'ハンドルとアクセルを同時に使える');await rest(900);assert.equal((await read()).x,0)
 }else{
  await p.locator('#helm').focus();await p.keyboard.down('ArrowLeft');await rest(400);assert.ok((await read()).x<-20);await p.keyboard.up('ArrowLeft');await rest(900);assert.equal((await read()).x,0);await p.keyboard.down('ArrowUp');await rest(300);await p.keyboard.up('ArrowUp');assert.ok((await read()).gas>c.gas)
 }

 // 車庫。走行を止めずに乗り換える。
 const before=await read();await p.locator('#carBtn').click();await rest(400);await shot('garage');
 assert.equal(await p.locator('.bay button').count(),12);
 const sheet=await p.locator('#garage').boundingBox();assert.ok(sheet.y>=0&&sheet.y+sheet.height<=height+1,'車庫が画面に収まる');
 await p.locator('.bay button').nth(6).click();assert.equal(await p.locator('#chosen').textContent(),'星の秤');
 await p.locator('.bay button').nth(3).click();assert.equal(await p.locator('#genre').textContent(),'原案');
 await p.locator('.bay button').nth(9).click();await rest(300);await shot('garage-other');
 await p.keyboard.press('Escape');assert.ok(await p.locator('#garage').isHidden());
 assert.ok((await read()).m>=before.m,'乗り換えても道のりが続く');
 await p.locator('#nextCar').click();assert.equal(await p.locator('#chosen').textContent(),'逆さの遺跡');

 for(let i=0;i<7;i++){await p.locator('#terrains button').nth(i+1).click();await rest(260);if(i===1||i===4)await shot('land-'+i);assert.ok((await read()).wide<=0)}
 await p.locator('#drivers button').nth(1).click();await rest(300);assert.equal(await p.locator('#helm').getAttribute('aria-disabled'),'true');await shot('two');

 for(let i=0;i<5;i++){await scene(i);await rest(400);await shot('scene-'+i);assert.ok((await read()).wide<=0,'場面 '+i+' の幅')}
 q=await read();assert.equal(q.x,0);
 // 緯線の門に沿う角度は、触れるまで保たれる。
 await scene(2);await p.locator('#roads button').nth(0).click();await rest(1500);q=await read();assert.ok(q.x<-20&&q.r>q.l);
 // 手を離した瞬間から、進む向きの大円に門が並ぶ。切っている間は門の列が決まらない。
 await scene(3);assert.ok((await read()).x<0);assert.ok(await p.locator('#align').isHidden());
 await p.evaluate(()=>next.click());await rest(1500);q=await read();assert.equal(q.x,0);assert.equal(q.l,q.r);assert.ok(await p.locator('#align').isVisible());await shot('released');
 await turn(60,async()=>assert.ok(await p.locator('#align').isHidden()));await rest(1500);assert.ok(await p.locator('#align').isVisible());
 await scene(0);
 await p.locator('#example').click();await rest(4600);await shot('example');
 q=await p.evaluate(()=>feedback.textContent.match(/[\d.]+/g).map(Number));assert.ok(Math.abs(q[0]-q[1])<.11,'左右に同じだけ切ると合計がそろう');
 await scene(5);await p.locator('#carBtn').click();await p.locator('#listAll').click();await rest(400);assert.ok(await p.locator('#hall').isVisible());
 await p.locator('.piece').nth(2).click();await rest(300);assert.equal(await p.locator('#chosen').textContent(),'円の不在');
 assert.deepEqual(errors,[]);await context.close();return name
}
(async()=>{
 const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const done=await Promise.allSettled(sizes.map(s=>suite(browser,s)));await browser.close();
 done.forEach((r,i)=>console.log(sizes[i][0],r.status==='fulfilled'?'OK':r.reason.stack.split('\n').slice(0,14).join('\n')));
 if(done.some(r=>r.status==='rejected'))process.exit(1)
})();
