import { winding, segments, project, point, flatThread, TAU } from './model.js';

const colors = ['#176b63', '#a4492d', '#6f5094', '#8c6317', '#2b648f', '#9f426c', '#547230', '#626778'];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  const { signal } = events;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  root.innerHTML = `<div class="tt-figure">
    <figure class="tt-shape"><canvas data-torus width="1200" height="880" tabindex="0" aria-label="トーラス。ドラッグ、または矢印で角度を変えます。糸を押すか Enter で追う糸を選びます"></canvas><figcaption>トーラス上の糸</figcaption></figure>
    <div class="tt-plan"><figure><canvas data-cover width="320" height="320" tabindex="0" aria-label="糸の終点をドラッグ、または矢印で一目盛ずつ動かします"></canvas><figcaption>糸の終点をつかむ</figcaption></figure>
    <figure><canvas data-flat width="320" height="320" aria-label="向かい合う辺を貼り合わせる一枚の正方形" role="img"></canvas><figcaption>向かいの辺へ続く糸</figcaption></figure></div>
  </div>
  <p class="tt-hint">小さな格子の丸を動かすと、同じ糸が正方形とトーラスに描かれます。立体をドラッグすると見方だけが変わります。</p>
  <p data-status role="status"></p>
  <div class="tt-conditions"><button data-play>描き直す</button><label>描画速度 <select data-speed><option value="1">標準</option><option value="0.5">ゆっくり</option><option value="0">動きなし</option></select></label><button data-reset>リセット</button></div>
  <details><summary>数学のしくみ</summary><p>格子上の終点は、横と縦に何周する条件を選びます。正方形の右から出た糸は左へ、上から出た糸は下へつながります。二つの図の点は同じ時刻の同じ場所です。</p><p data-tex="d=\\gcd(p,q),\\quad (u,v)=\\left(\\frac p d t,\\frac q d t+\\frac{2\\pi k}{p}\\right)"></p><p>新しい終点を選んだ場合は、別の巻き数で糸を描き直します。結び目を切らずに形を変える操作とは異なります。線の奥行きは描画順に反映します。</p></details>`;
  const torus = root.querySelector('[data-torus]'), cover = root.querySelector('[data-cover]'), flat = root.querySelector('[data-flat]');
  const status = root.querySelector('[data-status]'), play = root.querySelector('[data-play]'), speed = root.querySelector('[data-speed]');
  const cameras = { tilt: .62, yaw: .35 };
  let p = 2, q = 3, selected = -1, phase = 1, raf = 0, running = false;
  let coverPointer = null, cameraDrag = null, geometry = [], layers = [], disposed = false;

  function base(canvas, scale = 2) {
    const ctx = canvas.getContext('2d');
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.fillStyle = '#f7f6ec'; ctx.fillRect(0,0,canvas.width/scale,canvas.height/scale);
    return ctx;
  }
  function line(ctx, a, b, color, width = 1) {
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
  }
  function dot(ctx, x, y, fill, radius) {
    ctx.beginPath(); ctx.arc(x, y, radius, 0, TAU); ctx.fillStyle = fill; ctx.fill();
  }
  function renderCover() {
    const ctx = base(cover), origin = [17,143], space = 15.5;
    for (let i=0; i<=8; i++) {
      const x=origin[0]+i*space, y=origin[1]-i*space;
      line(ctx,[x,origin[1]],[x,origin[1]-8*space],'#d2d8ce');
      line(ctx,[origin[0],y],[origin[0]+8*space,y],'#d2d8ce');
    }
    const end = [origin[0]+space*p, origin[1]-space*q];
    line(ctx,origin,end,'#205e56',2.4);
    dot(ctx,...origin,'#205e56',2.5); dot(ctx,...end,'#e1ac54',6); dot(ctx,...end,'#205e56',2.5);
  }
  function renderFlat() {
    const ctx = base(flat), at = ([x,y]) => [18+x*124,142-y*124];
    ctx.strokeStyle='#9fb1a7'; ctx.lineWidth=1.5; ctx.setLineDash([2,3]); ctx.strokeRect(18,18,124,124); ctx.setLineDash([]);
    line(ctx,[71,18],[89,18],'#508984',3); line(ctx,[71,142],[89,142],'#508984',3);
    line(ctx,[18,71],[18,89],'#a26842',3); line(ctx,[142,71],[142,89],'#a26842',3);
    layers.forEach((pieces,k) => {
      ctx.globalAlpha = selected < 0 || selected === k ? 1 : .22;
      for(const piece of pieces) {
        line(ctx,at(piece.a),at(piece.b),'#dbded4',1.2);
        if(piece.start >= phase) continue;
        const weight = Math.min(1,(phase-piece.start)/(piece.end-piece.start));
        const end = piece.a.map((value,i)=>value+(piece.b[i]-value)*weight);
        line(ctx,at(piece.a),at(end),colors[k],2);
        if(weight<1) dot(ctx,...at(end),colors[k],3.5);
      }
    });
    ctx.globalAlpha=1;
  }
  function renderTorus() {
    const ctx=base(torus), { tilt, yaw }=cameras;
    ctx.translate(300,220);ctx.scale(.82,.82);ctx.translate(-300,-250);
    for(let j=0;j<8;j++){
      const v=TAU*j/8; ctx.beginPath();
      for(let i=0;i<=120;i++){
        const u=TAU*i/120, r=2+.72*Math.cos(v);
        const pos=project({x:r*Math.cos(u),y:r*Math.sin(u),z:.72*Math.sin(v)},tilt,yaw);
        if(i)ctx.lineTo(pos.x,pos.y);else ctx.moveTo(pos.x,pos.y);
      }
      ctx.strokeStyle='#d7dcd0';ctx.lineWidth=.7;ctx.stroke();
    }
    for(const {a,b,k,phase:t} of geometry){
      const ink = selected<0 || selected===k ? colors[k] : '#9aaea3';
      if(t>phase){ line(ctx,[a.x,a.y],[b.x,b.y],'#d7dcd0',1);continue; }
      line(ctx,[a.x,a.y],[b.x,b.y],'#f7f6ec',6);
      line(ctx,[a.x,a.y],[b.x,b.y],ink,3.5);
    }
    if(phase>0&&phase<1){
      const tips=layers.map((_,k)=>({k,...project(point(p,q,k,TAU*phase),tilt,yaw)})).sort((a,b)=>a.depth-b.depth);
      for(const {k,x,y} of tips)if(selected<0||selected===k){dot(ctx,x,y,'#fffdf2',6);dot(ctx,x,y,colors[k],4);}
    }
  }
  function draw(){if(!disposed){renderCover();renderFlat();renderTorus();root.dataset.phase=phase.toFixed(4);}}
  function paused(){running=false;cancelAnimationFrame(raf);play.textContent=phase>=1?'描き直す':'続きを描く';root.dataset.playing='false';}
  function start(reset=false){
    paused();
    if(motion.matches||Number(speed.value)===0){phase=1;draw();return;}
    if(reset||phase>=1)phase=0;
    running=true;play.textContent='一時停止';root.dataset.playing='true';
    let previous = null;
    function tick(now){
      if(!running||disposed)return;
      if(previous!==null)phase=Math.min(1,phase+Math.min(now-previous,50)*Number(speed.value)/1900);
      previous=now;draw();
      if(phase<1)raf=requestAnimationFrame(tick);else paused();
    }
    draw();raf=requestAnimationFrame(tick);
  }
  function camera(){geometry=segments(p,q,cameras.tilt,selected,cameras.yaw);draw();}
  function setWindings(nextP,nextQ,replay=true){
    p=nextP;q=nextQ;selected=-1;
    const w=winding(p,q);
    layers=Array.from({length:w.count},(_,k)=>flatThread(p,q,k));
    root.dataset.selected='-1';root.dataset.components=String(w.count);root.dataset.windings=`${p},${q}`;
    status.textContent=`終点は横 ${p}・縦 ${q}。閉じる糸は ${w.count} 本。一本ずつ横 ${w.longitude} 周、縦 ${w.meridian} 周します。`;
    camera();
    if(replay)start(true);
  }
  function coverPosition(event){
    const box=cover.getBoundingClientRect();
    const x=(event.clientX-box.left)*160/box.width, y=(event.clientY-box.top)*160/box.height;
    const nextP=clamp(Math.round((x-17)/15.5),1,8), nextQ=clamp(Math.round((143-y)/15.5),1,8);
    if(nextP!==p||nextQ!==q)setWindings(nextP,nextQ);
  }
  cover.addEventListener('pointerdown',event=>{if(event.button!==0||coverPointer!==null)return;coverPointer=event.pointerId;cover.setPointerCapture(coverPointer);coverPosition(event);},{signal});
  cover.addEventListener('pointermove',event=>{if(event.pointerId===coverPointer)coverPosition(event);},{signal});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])cover.addEventListener(type,event=>{if(event.pointerId===coverPointer)coverPointer=null;},{signal});
  const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]};
  cover.addEventListener('keydown',event=>{
    const d=directions[event.key];if(!d)return;event.preventDefault();setWindings(clamp(p+d[0],1,8),clamp(q+d[1],1,8));
  },{signal});
  function select(k){selected=k;root.dataset.selected=String(selected);status.textContent=k<0?'すべての糸を表示しています。':`糸 ${k+1} を二つの図で追っています。`;draw();}
  torus.addEventListener('pointerdown',event=>{
    if(event.button!==0||cameraDrag)return;
    torus.setPointerCapture(event.pointerId);cameraDrag={id:event.pointerId,x:event.clientX,y:event.clientY,yaw:cameras.yaw,tilt:cameras.tilt,moved:false};
  },{signal});
  torus.addEventListener('pointermove',event=>{
    if(cameraDrag?.id!==event.pointerId)return;
    const dx=event.clientX-cameraDrag.x,dy=event.clientY-cameraDrag.y;
    cameraDrag.moved ||= Math.hypot(dx,dy)>4;
    if(!cameraDrag.moved)return;
    cameras.yaw=cameraDrag.yaw+dx*.012;cameras.tilt=clamp(cameraDrag.tilt+dy*.008,.15,1.45);camera();
  },{signal});
  torus.addEventListener('pointerup',event=>{
    if(cameraDrag?.id!==event.pointerId)return;
    const moved=cameraDrag.moved;cameraDrag=null;if(moved)return;
    const box=torus.getBoundingClientRect(),x=((event.clientX-box.left)*600/box.width-300)/.82+300,y=((event.clientY-box.top)*440/box.height-220)/.82+250;
    const nearest=geometry.reduceRight((best, segment)=>{
      const distance=Math.hypot(x-segment.a.x,y-segment.a.y);
      return distance<best.distance-.3?{distance,k:segment.k}:best;
    },{distance:10,k:-1});
    select(nearest.k===selected?-1:nearest.k);
  },{signal});
  for(const type of ['pointercancel','lostpointercapture'])torus.addEventListener(type,event=>{if(cameraDrag?.id===event.pointerId)cameraDrag=null;},{signal});
  torus.addEventListener('keydown',event=>{
    const d=directions[event.key];
    if(d){cameras.yaw+=d[0]*.12;cameras.tilt=clamp(cameras.tilt+d[1]*.08,.15,1.45);camera();}
    else if(event.key==='Enter'||event.key===' ')select(selected+1>=layers.length?-1:selected+1);
    else return;event.preventDefault();
  },{signal});
  play.addEventListener('click',()=>running?paused():start(),{signal});
  speed.addEventListener('change',()=>{if(Number(speed.value)===0){paused();phase=1;draw();}},{signal});
  motion.addEventListener('change',()=>{if(motion.matches){paused();phase=1;draw();}},{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)paused();},{signal});
  root.querySelector('[data-reset]').addEventListener('click',()=>{cameras.tilt=.62;cameras.yaw=.35;setWindings(2,3);},{signal});
  setWindings(2,3,false);paused();await math.render(root);root.dataset.ready='true';
  return {destroy(){disposed=true;paused();events.abort();root.replaceChildren();delete root.dataset.ready;}};
}
