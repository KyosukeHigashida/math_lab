// 膜宇宙の試験。実行: node tests/brane.test.cjs [撮影先のディレクトリ]
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const file=path.resolve(__dirname,'../dist/index.html'),shots=process.argv[2];
const sizes=[['desktop',1360,800,false],['phone',390,844,true],['small',320,640,true]];
// 内部の量を調べるため、読み込むときだけ窓口を足す。
const html=(()=>{const h=fs.readFileSync(file,'utf8'),i=h.lastIndexOf('})();');return h.slice(0,i)+';window.Q={W,get s(){return s},helm,GAP,evolve,trackPoint,rideBasis,sheets,makeArch,makeThroat,pitNear,open,callString,wildAdvance,wildCamera,wildDraw,launchRide,crossOver,stop(){play=false},touch(){dirty=true},gl:()=>gl,seat,sit,seatCamera,begin,get ride(){return ride}};'+h.slice(i)})();
async function math(p){
 const r=await p.evaluate(()=>{
  const {sheets,makeArch,makeThroat,pitNear,trackPoint,s,W}=Q,gap=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),out={jet:0,seam:0,places:[]};Q.stop();
  // 微分は差分と、枠は向きと合う。
  for(const [o,us] of [[sheets[0],[-2.3,.4]],[sheets[1],[-1,.2]],[makeThroat(4,1),[.3,1.2,2]],[makeArch(1,1,1,.6,2.6),[.5,1.5,3,4.9]],[pitNear(1,3.9),[.6,5,11,15.3]]])for(const u of us)for(const v of [2,.7,-2.5]){
   const e=1e-4,c=o.chart(u,v),d=(a,b,k)=>a[k].map((t,i)=>(t-b[k][i])/2/e),A=o.chart(u+e,v),B=o.chart(u-e,v),C=o.chart(u,v+e),D=o.chart(u,v-e);
   out.jet=Math.max(out.jet,gap(d(A,B,0),c[1]),gap(d(C,D,0),c[2]),gap(d(A,B,1),c[3]),gap(d(C,D,1),c[4]))
  }
  // 自動で走らせ、口の縁で位置・向き・上下が途切れないことを見る。
  const run=(site,q,build,secs)=>{Q.launchRide();W.sites=[];W.next=1e9;Q.helm.v=Q.helm.shown;const c=s.cars[0];c.site=site;c.q=q;c.now=trackPoint(q,site,0);c.tail=[c.now];
   if(build){const o=build();Q.open(o,1,1e9);o.state='open';o.lam=o.g=1}
   const seen=[];let last=null;
   for(let i=0;i<secs*120;i++){Q.wildAdvance(1/120);const n=trackPoint(c.q,c.site,0),k=c.site.kind+(c.site.b??'');if(seen.at(-1)!==k){seen.push(k);if(last)out.seam=Math.max(out.seam,gap(n.p,last.p),gap(n.N,last.N)*.3,gap(n.T,last.T)*.3)}last=n}
   out.places.push(seen.join('>'));return last};
  let f=run(sheets[0],[0,0,.012],()=>makeThroat(3,0),8);out.up=f.N[2];out.z=f.p[2];
  f=run(sheets[0],[-1.5,-.6,Math.PI],()=>makeArch(0,-3,-.6,Math.PI,2.7),9);out.arch=[f.p[0],f.N[2]];
  // 深い穴は、となりの膜へ抜ける。喉の真ん中で座標をつなぎ替えても、向きと轍は途切れない。
  f=run(sheets[0],[1.03,1.2,Math.PI/2],null,23);out.pit=[f.p[2],f.N[2]];const back=s.cars[0];back.q=[back.q[0],back.q[1],back.q[2]+Math.PI];
  out.back=[];let was=null;out.trail=0;out.turn=0;for(let i=0;i<30*120;i++){Q.wildAdvance(1/120);const k=back.site.kind+(back.site.b??''),n=back.now;if(out.back.at(-1)!==k)out.back.push(k);if(was)out.turn=Math.max(out.turn,gap(n.N,was.N),gap(n.T,was.T));was=n;for(let j=1;j<back.tail.length;j++)out.trail=Math.max(out.trail,gap(back.tail[j].p,back.tail[j-1].p),gap(back.tail[j].tires[0],back.tail[j-1].tires[0]));out.trail=Math.max(out.trail,gap(n.p,n.tires[0]))}
  // 使い回す筒の形は、置いた先の面と一致する。
  out.mesh=0;for(const b of [0,1]){const o=makeArch(b,2,-1,.7,2.7),m=makeArch(0,0,0,0,2.7);for(const u of [.5,2,4])for(const v of [1,4]){const [x,y,z]=m.chart(u,v,false),c=Math.cos(.7),d=Math.sin(.7),q=[2+c*x-d*y,-1+d*x+c*y,z];out.mesh=Math.max(out.mesh,gap(o.chart(u,v,false),b?[q[0],-q[1],Q.GAP-q[2]]:q))}}
  // 走っている車のそばや中では、口は閉じない。
  run(sheets[0],[0,0,.012],()=>makeThroat(3,0),3.6);const o=W.sites[0];o.life=0;out.kept=[s.cars[0].site.kind];for(let i=0;i<60;i++)Q.wildAdvance(1/120);out.kept.push(o.state);
  return out
 });
 assert.ok(r.jet<2e-2,'微分 '+r.jet);assert.ok(r.seam<.04,'つなぎ目 '+r.seam);
 assert.ok(r.mesh<1e-9);
 assert.deepEqual(r.places.slice(0,3),['sheet0>throat>sheet1','sheet0>arch0>sheet0','sheet0>pit>sheet1']);
 assert.ok(r.up<-.99&&Math.abs(r.z-2.6)<.7,'となりの膜では逆さ');assert.ok(r.arch[0]<-5.7&&r.arch[1]>.9,'取っ手の先に出る');assert.ok(Math.abs(r.pit[0]-2.6)<.7&&r.pit[1]<-.9,'穴の先はとなりの膜 '+r.pit);assert.deepEqual(r.back,['sheet1','pit','sheet0'],'来た道を戻れる');assert.ok(r.trail<.2,'轍が途切れない '+r.trail);assert.ok(r.turn<.1,'向きが跳ばない '+r.turn);
 assert.deepEqual(r.kept,['throat','open'])
}
async function cost(p){
 const r=await p.evaluate(()=>{Q.launchRide();Q.helm.v=Q.helm.shown;const a=[],b=[],mid=x=>x.sort((m,n)=>m-n)[x.length>>1];for(let i=0;i<900;i++){const t=performance.now();Q.wildAdvance(1/60);Q.wildCamera(1/60);a.push(performance.now()-t)}for(let i=0;i<10;i++){const t=performance.now();Q.wildDraw();b.push(performance.now()-t)}return [mid(a),mid(b)]});
 console.log('JS の時間(中央値, ms) 計算 '+r[0].toFixed(2)+' / 描画命令 '+r[1].toFixed(2));assert.ok(r[0]+r[1]<12)
}
async function suite(browser,[name,width,height,touch]){
 const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch}),p=await context.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>m.type()==='error'&&errors.push(m.text()));
 await p.route('http://brane.test/',r=>r.fulfill({contentType:'text/html',body:html}));await p.goto('http://brane.test/');
 const shot=async(n,fullPage=false)=>shots&&p.screenshot({path:path.join(shots,name+'-'+n+'.jpg'),type:'jpeg',fullPage});
 const at=()=>p.evaluate(()=>({place:land.dataset.place,wide:document.documentElement.scrollWidth-innerWidth,deck:deck.getBoundingClientRect().top+scrollY,task:task.textContent,big:bulk.getBoundingClientRect().height}));
 await p.waitForFunction(()=>land.dataset.place==='sheet0');const start=await at();assert.ok(start.wide<=0,'横にはみ出さない');assert.ok(start.big>150);await shot('top');
 assert.equal(await p.locator('#terrains button').nth(0).textContent().then(t=>t.trim()),'膜宇宙');assert.ok(await p.locator('#drivers').isHidden());
 // 描画は画像処理装置なしでは遅いので、時計だけを先へ進める。
 const reach=async place=>{const ok=await p.evaluate(to=>{Q.stop();for(let i=0;i<1200;i++){Q.wildAdvance(1/60);Q.wildCamera(1/60);const o=Q.s.cars[0].site;if(o.kind+(o.b??'')===to){Q.touch();return true}}return false},place);await p.waitForTimeout(300);return ok};
 // 手を離したままで、となりの膜まで渡る。
 assert.ok(await reach('throat'));await p.waitForFunction(()=>toBrane.disabled);await shot('throat');
 assert.ok(await reach('sheet1'));
 const later=await at();assert.equal(later.deck,start.deck,'走行中に操作盤が動かない');assert.equal(later.task,start.task);
 // 弦を飛ばすと、新しい口ができる。
 await p.waitForFunction(()=>!toSelf.disabled);const count=()=>p.evaluate(()=>Q.W.sites.length);await p.evaluate(()=>{Q.W.next=1e9});const n=await count();
 await p.locator('#toSelf').click();assert.ok(await count()>=n+1||(await p.evaluate(()=>Q.W.sites.at(-1).kind))==='arch');
 for(const i of [1]){await p.locator('#views button').nth(i).click();await p.waitForTimeout(900);assert.equal(await p.evaluate(()=>Q.W.mode),2*i);assert.ok(await p.evaluate(()=>cab.getBoundingClientRect().top)>-61,'押したあと景色が見える');await p.evaluate(()=>Q.stop());await shot('view-'+i)}
 await p.locator('#views button').nth(0).click();
 assert.equal(await p.locator('#whiteOn').getAttribute('aria-pressed'),'false','仮説は最初は消えている');await p.locator('#whiteOn').click();await p.waitForTimeout(200);assert.equal(await p.locator('#whiteOn').getAttribute('aria-pressed'),'true');
 await shot('page',true);
 // 窓の中をなぞると見回せる。
 const pull=async sel=>{await p.locator(sel).scrollIntoViewIfNeeded();const b=await p.locator(sel).boundingBox();await p.mouse.move(b.x+b.width*.3,b.y+b.height*.7);await p.mouse.down();await p.mouse.move(b.x+b.width*.3+70,b.y+b.height*.7,{steps:4})};
 await p.evaluate(()=>Q.stop());await pull('#cab');assert.ok(Math.abs(await p.evaluate(()=>Q.seat.yaw))>.1);await p.mouse.up();
 // ミラーを押すと外へ出て、同じ走行が続く。
 const before=await p.evaluate(()=>Q.s.dist);await p.locator('#mirrorBar').click();await p.waitForTimeout(600);await shot('outside');
 assert.equal(await p.evaluate(()=>document.querySelector('main').dataset.seat),'out');assert.ok(await p.evaluate(()=>Q.s.dist)>=before);
 await p.evaluate(()=>Q.stop());await pull('#land');assert.ok(Math.abs(await p.evaluate(()=>Q.s.orbit))>.1);await p.mouse.up();
 // 外へ出て席へ戻る。動きの途中で測り直しても、ミラーは元の大きさのまま。
 await p.locator('#seatBtn').click();for(let i=0;i<4;i++){await p.waitForTimeout(80);await p.evaluate(()=>window.dispatchEvent(new Event('resize')))}await p.waitForTimeout(900);
 const fit=await p.evaluate(()=>{const a=cab.getBoundingClientRect(),b=land.getBoundingClientRect(),k=bulk.height/a.height,g=Q.gl().mirror();return {off:Math.max(Math.abs(g[0]-(b.left-a.left)*k),Math.abs(g[1]-(a.bottom-b.bottom)*k),Math.abs(g[2]-b.width*k),Math.abs(g[3]-b.height*k)),ratio:land.width/land.height/(b.width/b.height)}});assert.ok(fit.off<3&&Math.abs(fit.ratio-1)<.03,'ミラーが重ならない '+JSON.stringify(fit));await shot('returned');
 await p.locator('#mirrorBar').click();await p.waitForTimeout(500);
 await p.locator('#terrains button').nth(1).click();await p.waitForTimeout(300);assert.ok(await p.locator('#bulk').isHidden());assert.ok(await p.locator('#wild').isHidden());assert.ok(await p.locator('#cosmo').isHidden());assert.ok((await at()).wide<=0);
 await p.locator('#seatBtn').click();await p.waitForTimeout(500);assert.ok(await p.locator('#cab').isVisible());assert.equal(await p.locator('#dial text').first().textContent(),'20');
 // どの地面でも、窓には道が描かれ、前方の点線は車の足元から始まる。
 for(let i=0;i<8;i++){await p.evaluate(i=>{document.querySelectorAll('#terrains button')[i].click();Q.stop();Q.touch()},i);await p.waitForTimeout(60);const n=await p.evaluate(()=>[Q.ride.ahead.length,Math.hypot(...Q.ride.ahead[0].p.map((x,i)=>x-(Q.ride.wild?Q.ride.at[i]:0)))]);assert.ok(n[0]>8&&n[1]<1e-6,'地面 '+i)}
 for(let i=0;i<5;i++){await p.evaluate(i=>{Q.begin(i);Q.stop()},i);await p.waitForTimeout(120);if(name==='phone')await shot('seat-'+i);assert.deepEqual(await p.evaluate(()=>[notes.hidden,cosmo.hidden,document.querySelectorAll('#notes details').length]),[false,true,2],'場面ごとの解説が出る');assert.ok((await at()).wide<=0)}
 // 説明書。選んだ計器が光る。
 await p.locator('#nav button').nth(5).click();await p.locator('#terrains button').nth(0).click();await p.evaluate(()=>Q.stop());assert.ok(await p.locator('#guide').isHidden());await p.locator('#gloveBtn').click();assert.ok(await p.locator('#guide').isVisible());assert.ok(await p.locator('#cosmo .lead').isVisible());assert.ok(await p.locator('#cosmo .shelf').isHidden());await p.locator('#cosmo .more>summary').click();assert.ok(await p.locator('#cosmo .shelf').isVisible());
 await p.locator('#parts button').nth(2).click();assert.ok(await p.evaluate(()=>odos.classList.contains('lit')));assert.match(await p.locator('#meaning').textContent(),/車輪/);await shot('manual',true);await p.locator('#gloveBtn').click();assert.equal(await p.locator('.lit').count(),0);
 assert.equal(await p.locator('#dial text').first().textContent(),'60');assert.ok((await at()).wide<=0);
 if(name==='desktop'){await math(p);await cost(p)}
 assert.deepEqual(errors,[]);await context.close()
}
(async()=>{
 const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const done=await Promise.allSettled(sizes.map(s=>suite(browser,s)));await browser.close();
 done.forEach((r,i)=>console.log(sizes[i][0],r.status==='fulfilled'?'OK':r.reason.stack.split('\n').slice(0,14).join('\n')));
 if(done.some(r=>r.status==='rejected'))process.exit(1)
})();
