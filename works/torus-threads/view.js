import { playbackControl } from "../../assets/playback-control.js";
import { winding, segments, project, point, flatThread, threadSeams, torusSurface, visibleOnTorus, TAU } from './model.js';

const colors = ['#176b63', '#a4492d', '#6f5094', '#8c6317', '#2b648f', '#9f426c', '#547230', '#626778'];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  const { signal } = events;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  root.innerHTML = `<div class="tt-figure">
    <figure class="tt-shape"><canvas data-work-surface="トーラスまたは展開図の描画面" data-torus width="1200" height="880" tabindex="0" aria-label="トーラス。ドラッグ、または矢印で角度を変えます。糸を押すか Enter で追う糸を選びます"></canvas><figcaption>トーラス上の糸 <small>立体をドラッグして裏側へ</small></figcaption></figure>
    <div class="tt-plan"><figure><canvas data-work-surface="トーラスまたは展開図の描画面" data-flat width="320" height="320" tabindex="0" aria-label="貼り合わせる正方形。糸をなぞる。矢印で位置を動かし、Enterで次の継ぎ目へ進みます"></canvas><figcaption>正方形の糸をなぞる</figcaption></figure>
    <figure><canvas data-work-surface="トーラスまたは展開図の描画面" data-cover width="320" height="320" tabindex="0" aria-label="糸の終点をドラッグ、または矢印で一目盛ずつ動かします"></canvas><figcaption>終点を動かして巻き数を変える</figcaption></figure></div>
  </div>
  <p class="tt-hint">正方形の糸をなぞると、同じ点が立体の糸を進みます。立体では表の糸を選べます。橙の印は継ぎ目です。正方形の二つの印が、立体では一つに重なります。</p>
  <p data-status role="status"></p>
  <p data-seam-note role="status"></p>
  <div class="tt-conditions"><button data-play>描き直す</button><button data-next-seam>次の継ぎ目</button><label>描画速度 <select data-speed><option value="1">標準</option><option value="0.5">ゆっくり</option><option value="0">動きなし</option></select></label><button data-reset>リセット</button></div>
  `;
  const presentation = getComputedStyle(root);
  const threadWidth = Number(presentation.getPropertyValue('--tt-thread-active-width')) || 4.2;
  const shade = Number(presentation.getPropertyValue('--tt-surface-light-range')) || 31;
  const surfaceTone = presentation.getPropertyValue('--tt-surface-shadow').trim();
  const shadow = surfaceTone ? surfaceTone.split(/\s+/).map(Number) : [207, 222, 211];
  const torus = root.querySelector('[data-torus]'), cover = root.querySelector('[data-cover]'), flat = root.querySelector('[data-flat]');
  const status = root.querySelector('[data-status]'), seamNote = root.querySelector('[data-seam-note]'), play = root.querySelector('[data-play]'), speed = root.querySelector('[data-speed]');
  const cameras = { tilt: .62, yaw: .35 };
  let p = 2, q = 3, selected = -1, phase = 1, raf = 0, running = false;
  let coverPointer = null, cameraDrag = null, geometry = [], layers = [], seams = [], disposed = false;
  let inspection = null, flatDrag = null, surface = null, surfaceCamera = null;
  const backdrop = document.createElement("canvas");
  const flatAt = ([x,y]) => [18+x*124,142-y*124];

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
  function seamMark(ctx, x, y, filled, radius) {
    ctx.beginPath();
    ctx.moveTo(x, y-radius); ctx.lineTo(x+radius, y);
    ctx.lineTo(x, y+radius); ctx.lineTo(x-radius, y); ctx.closePath();
    ctx.save();
    ctx.setLineDash(filled ? [] : [3, 2]);
    ctx.fillStyle=filled?'#d88b35':'#fffefa';
    ctx.fill();
    ctx.strokeStyle='#94461e';ctx.lineWidth=2.4;ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle='#bf8036';ctx.lineWidth=1.6;
    ctx.setLineDash([3,2]);
    ctx.beginPath();ctx.arc(x,y,radius+4,0,TAU);ctx.stroke();
    ctx.restore();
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
    const ctx = base(flat), at = flatAt;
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

      }
    });
    ctx.globalAlpha=1;
    if (inspection!==null || (phase>0&&phase<1)) {
      const k=selected>=0?selected:0,t=inspection??phase;
      const piece=layers[k].find(part=>t<part.end-1e-10) ?? layers[k].at(-1);
      const fraction=clamp((t-piece.start)/(piece.end-piece.start),0,1);
      const position=piece.a.map((begin,i)=>begin+(piece.b[i]-begin)*fraction);
      dot(ctx,...at(position),'#fffefa',5);
      dot(ctx,...at(position),colors[k],3);
      const seam=shownSeam(k,t);
      if (seam) {
        for (const axis of [0,1]) {
          if (Math.abs(seam.from[axis]-seam.to[axis])<.5) continue;
          const [x,y]=at(seam.from), [u,v]=at(seam.to);
          const d=axis===0?[0,12]:[12,0];
          for (const [px,py] of [[x,y],[u,v]]) {
            line(ctx,[px-d[0],py-d[1]],[px+d[0],py+d[1]],'#bd6a27',3);
          }
        }
        seamMark(ctx,...at(seam.from),true,6.5);
        seamMark(ctx,...at(seam.to),false,6.5);
      }
    }
  }
  function shownSeam(k,t) {
    return seams[k].findLast(seam=>seam.phase<=t+1e-8);
  }
  function renderTorus() {
    const ctx=base(torus), { tilt, yaw }=cameras;
    ctx.translate(300,220);ctx.scale(.82,.82);ctx.translate(-300,-250);
    ctx.drawImage(backdrop,0,surface.top,surface.width*surface.pitch,surface.height*surface.pitch);
    for(const {a,b,k,phase:t,visible} of geometry){
      if(!visible)continue;
      const active=selected<0||selected===k;
      const ink=active?colors[k]:'#a6b3aa';
      if(t>phase){ line(ctx,[a.x,a.y],[b.x,b.y],'#d7dcd0',1);continue; }
      line(ctx,[a.x,a.y],[b.x,b.y],'#f7f6ec',active?threadWidth + 2.8:4.5);
      line(ctx,[a.x,a.y],[b.x,b.y],ink,active?threadWidth:2.2);
    }
    if(inspection!==null || (phase>0&&phase<1)){
      const t=inspection??phase, k=selected>=0?selected:0;
      const seam=shownSeam(k,t);
      const tips=layers.map((_,k)=>({k,...project(point(p,q,k,TAU*t),tilt,yaw)})).sort((a,b)=>a.depth-b.depth);
      for(const tip of tips) {
        if((selected<0||selected===tip.k) && visibleOnTorus(surface,tip)){
          dot(ctx,tip.x,tip.y,'#fffdf2',7);dot(ctx,tip.x,tip.y,colors[tip.k],4.8);
        }
      }
      if (seam) {
        const marker=project(point(p,q,k,TAU*seam.phase),tilt,yaw);
        dot(ctx,marker.x,marker.y,'#fffefa',12);
        seamMark(ctx,marker.x,marker.y,visibleOnTorus(surface,marker),9);
      }
    }
  }
  function draw(){
    if (disposed) return;
    renderCover();renderFlat();renderTorus();
    root.dataset.phase=phase.toFixed(4);
    const k=selected>=0?selected:0, t=inspection??phase;
    root.dataset.inspection=inspection===null?'':inspection.toFixed(6);
    const observing=inspection!==null || (phase>0&&phase<1);
    const seam=observing?shownSeam(k,t):null;
    root.dataset.seam=seam?.axes.join('・')??'';
    let message='糸をなぞるか「次の継ぎ目」を押すと、貼り合わせを追えます。';
    if (seam) {
      const marker=project(point(p,q,k,TAU*seam.phase),cameras.tilt,cameras.yaw);
      const visible=visibleOnTorus(surface,marker);
      root.dataset.seamSide=visible?'front':'back';
      message=`糸 ${k+1} · 直近は ${seam.axes.join('・')}の辺。${visible
        ? '正方形の二つの印が、立体の一つの印になります。'
        : '白抜きの印は裏側です。'}`;
    } else {
      delete root.dataset.seamSide;
      if (observing) message=`糸 ${k+1} · 正方形と立体の点が、同じ位置を示します。`;
    }
    if (!running && cameraDrag === null && flatDrag === null && seamNote.textContent !== message) seamNote.textContent = message;
  }
  function paused(updateButton = true){
    running=false;cancelAnimationFrame(raf);
    if(updateButton)playbackControl(play,phase>=1?'描き直す':'続きを描く',true);
    root.dataset.playing='false';
  }
  function start(reset=false){
    paused(false);
    inspection=null;
    if(motion.matches||Number(speed.value)===0){phase=1;paused();draw();return;}
    if(reset||phase>=1)phase=0;
    running=true;playbackControl(play,'一時停止',true);root.dataset.playing='true';
    let previous = null;
    function tick(now){
      if(!running||disposed)return;
      if(previous!==null)phase=Math.min(1,phase+Math.min(now-previous,50)*Number(speed.value)/1900);
      previous=now;draw();
      if(phase<1)raf=requestAnimationFrame(tick);else paused();
    }
    draw();raf=requestAnimationFrame(tick);
  }
  function camera(){
    const {tilt,yaw}=cameras;
    // Rotation about the symmetry axis moves the thread, but leaves the
    // unmarked torus surface fixed in camera coordinates.
    if(surfaceCamera!==tilt){
      surfaceCamera=tilt;
      surface=torusSurface(tilt,0);
      backdrop.width=surface.width;backdrop.height=surface.height;
      const context=backdrop.getContext('2d');
      const image=context.createImageData(backdrop.width,backdrop.height);
      for(let i=0;i<surface.depth.length;i++){
        if(!Number.isFinite(surface.depth[i]))continue;
        const glow=surface.light[i]*shade;
        image.data[i*4]=shadow[0]+glow;
        image.data[i*4+1]=shadow[1]+glow;
        image.data[i*4+2]=shadow[2]+glow;
        image.data[i*4+3]=255;
      }
      context.putImageData(image,0,0);
    }
    geometry=segments(p,q,tilt,selected,yaw);
    for(const segment of geometry){
      const {a,b,depth}=segment;
      segment.visible=visibleOnTorus(surface,{x:(a.x+b.x)/2,y:(a.y+b.y)/2,depth});
    }
    root.dataset.visibleSegments=String(geometry.filter(segment=>segment.visible).length);
    root.dataset.totalSegments=String(geometry.length);
    draw();
  }
  function setWindings(nextP,nextQ,replay=true){
    p=nextP;q=nextQ;selected=-1;inspection=null;
    const w=winding(p,q);
    layers=Array.from({length:w.count},(_,k)=>flatThread(p,q,k));
    seams=layers.map(threadSeams);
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
  function inspect(t,k){
    paused();
    phase=1;
    inspection=clamp(t,0,1);
    if(selected!==k) select(k);
    else draw();
  }
  function inspectFlat(event){
    const box=flat.getBoundingClientRect();
    const x=(event.clientX-box.left)*160/box.width,y=(event.clientY-box.top)*160/box.height;
    let closest={distance:14,k:-1,t:0};
    layers.forEach((pieces,k)=>{
      for(const piece of pieces){
        const [ax,ay]=flatAt(piece.a), [bx,by]=flatAt(piece.b);
        const dx=bx-ax,dy=by-ay;
        const u=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy),0,1);
        const distance=Math.hypot(x-ax-u*dx,y-ay-u*dy);
        if(distance<closest.distance) closest={distance,k,t:piece.start+u*(piece.end-piece.start)};
      }
    });
    if(closest.k>=0) inspect(closest.t,closest.k);
  }
  function nextSeam(){
    const k=selected>=0?selected:0;
    const next=seams[k].find(seam=>seam.phase>(inspection??0)+1e-6) ?? seams[k][0];
    if(next) inspect(next.phase,k);
  }
  flat.addEventListener('pointerdown',event=>{
    if(event.button!==0||flatDrag!==null)return;
    flatDrag=event.pointerId;
    flat.setPointerCapture(flatDrag);
    inspectFlat(event);
  },{signal});
  flat.addEventListener('pointermove',event=>{
    if(event.pointerId===flatDrag) inspectFlat(event);
  },{signal});
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    flat.addEventListener(type,event=>{if(event.pointerId===flatDrag){flatDrag=null;draw();}},{signal});
  }
  flat.addEventListener('keydown',event=>{
    const k=selected>=0?selected:0;
    if(event.key==='Enter'||event.key===' '){nextSeam();}
    else if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
      const t=(inspection??0)+(event.key==='ArrowLeft'?-.025:.025);
      inspect(t<0?t+1:t>1?t-1:t,k);
    }else if(event.key==='ArrowUp'||event.key==='ArrowDown'){
      const offset=event.key==='ArrowUp'?1:layers.length-1;
      inspect(inspection??0,(k+offset)%layers.length);
    }else return;
    event.preventDefault();
  },{signal});
  root.querySelector('[data-next-seam]').addEventListener('click',nextSeam,{signal});
  function select(k){
    selected=k;
    root.dataset.selected=String(selected);
    draw();
  }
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
    const moved=cameraDrag.moved;cameraDrag=null;if(moved){draw();return;}
    const box=torus.getBoundingClientRect(),x=((event.clientX-box.left)*600/box.width-300)/.82+300,y=((event.clientY-box.top)*440/box.height-220)/.82+250;
    const {longitude,meridian}=winding(p,q);
    const step=1/(240*Math.max(longitude,meridian));
    const nearest=geometry.reduceRight((best, segment)=>{
      if(!segment.visible || segment.phase>phase) return best;
      const dx=segment.b.x-segment.a.x,dy=segment.b.y-segment.a.y;
      const squareLength=dx*dx+dy*dy;
      const a=squareLength>0?clamp(((x-segment.a.x)*dx+(y-segment.a.y)*dy)/squareLength,0,1):.5;
      const distance=Math.hypot(x-segment.a.x-a*dx,y-segment.a.y-a*dy);
      return distance<best.distance-.3
        ? {distance,k:segment.k,t:segment.phase+(a-.5)*step} : best;
    },{distance:10,k:-1});
    if(nearest.k>=0)inspect(nearest.t,nearest.k);
    else {inspection=null;select(-1);}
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
