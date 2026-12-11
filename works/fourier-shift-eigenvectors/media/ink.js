// Drawing and pointer coordinates share the CSS-pixel viewBox.
export const mix=(a,b,t)=>a+(b-a)*t;
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const smooth=t=>t*t*(3-2*t);
export const point=(x,y)=>({x,y});
const fmt=x=>Number(x.toFixed(3));
export function line(a,b,kind='axis', extra='') {
  return `<line x1="${fmt(a.x)}" y1="${fmt(a.y)}" x2="${fmt(b.x)}" y2="${fmt(b.y)}" class="${kind}" ${extra}/>`;
}
export function dot(p,r=2,kind='origin',extra='') {
  return `<circle cx="${fmt(p.x)}" cy="${fmt(p.y)}" r="${r}" class="${kind}" ${extra}/>`;
}
export function path(points,kind='axis') {
  return `<polyline points="${points.map(p=>fmt(p.x)+','+fmt(p.y)).join(' ')}" class="${kind}"/>`;
}
export function label(p,s,kind='',anchor='start') {
  return `<text x="${fmt(p.x)}" y="${fmt(p.y)}" class="${kind}" text-anchor="${anchor}">${s}</text>`;
}
export const tip=(p,z,s)=>point(p.x+z[0]*s,p.y-z[1]*s);
export function arrow(p,z,s,kind='ink',extra='',direction=false) {
  const q=tip(p,z,s), dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);
  if(d<.35)return dot(p,1.2,kind+' zero',extra);
  let head='';
  if(direction){
    const length=Math.min(3.5,d*.42), n=length*.46, x=dx/d,y=dy/d;
    const left=point(q.x-length*x-n*y,q.y-length*y+n*x);
    const right=point(q.x-length*x+n*y,q.y-length*y-n*x);
    head=path([left,q,right],'head');
  }
  return `<g class="${kind}" ${extra}>${line(p,q,'shaft')}${dot(q,1.25,'endpoint')}${head}</g>`;
}
export function plane(p,r,kind='axis',ticks=false) {
  return line(point(p.x-r,p.y),point(p.x+r,p.y),kind)+line(point(p.x,p.y-r),point(p.x,p.y+r),kind)+dot(p,1.4)+
    (ticks?label(point(p.x+r+4,p.y+4),'Re','micro')+label(point(p.x+4,p.y-r-5),'Im','micro'):'');
}
export function position(svg,e) {
  const p=svg.getBoundingClientRect(), box=svg.viewBox.baseVal;
  return point((e.clientX-p.left)*box.width/p.width,(e.clientY-p.top)*box.height/p.height);
}
export function frameClock(draw,reduced) {
  let frame=0, task=null;
  function step(now) {
    if(!task||task.paused)return;
    const current=task, t=clamp((now-current.begin)/current.duration,0,1);
    current.update(t);draw();
    if(t<1)frame=requestAnimationFrame(step);
    else{task=null;current.done();draw();}
  }
  function cancel(){cancelAnimationFrame(frame);task=null;}
  function start(duration,update,done=()=>{}) {
    cancel();
    if(reduced.matches){update(1);draw();done();draw();return;}
    task={duration,update,done,begin:performance.now(),paused:0};
    update(0);draw();frame=requestAnimationFrame(step);
  }
  function toggle(){
    if(!task)return false;
    if(task.paused){
      task.begin+=performance.now()-task.paused;
      task.paused=0;
      frame=requestAnimationFrame(step);
    }else{
      task.paused=performance.now();
      cancelAnimationFrame(frame);
    }
    return true;
  }
  return {start,cancel,toggle,get active(){return Boolean(task);}};
}
export function interaction(svg,signal,handles,onInput,onEnd,onStart=()=>{}) {
  let drag=null;
  let keyboard=0;
  const candidates=()=>handles.filter(h=>h.edit);
  svg.addEventListener('pointerdown',e=>{
    const p=position(svg,e);
    const rootId=e.target.dataset?.handle;
    const pointOnRing=/^(lambda-root|root):/.test(rootId??'')
      ?candidates().find(h=>h.id===rootId):null;
    const nearest=candidates().map(h=>({h,d:Math.hypot(h.p.x-p.x,h.p.y-p.y)}))
      .filter(({h,d})=>d<=(h.radius??(e.pointerType==='touch'?22:16))).sort((a,b)=>a.d-b.d)[0]?.h;
    const selected=pointOnRing??nearest;
    if(!selected||e.button!==0) return;
    e.preventDefault();
    drag={h:selected,p,start:selected.p};
    onStart(selected);
    svg.setPointerCapture(e.pointerId);
  },{signal});
  svg.addEventListener('pointermove',e=>{
    if(!drag)return;
    const p=position(svg,e);
    onInput(drag.h,point(drag.start.x+p.x-drag.p.x,drag.start.y+p.y-drag.p.y));
  },{signal});
  for(const type of ['pointerup','pointercancel','lostpointercapture']) svg.addEventListener(type,()=>{
    if(!drag)return;
    const h=drag.h;drag=null;onEnd(h,type!=='pointerup');
  },{signal});
  svg.addEventListener('keydown',e=>{
    const list=candidates();
    if(!list.length)return;
    if(e.key==='['||e.key===']'){
      e.preventDefault();
      keyboard=(keyboard+list.length+(e.key===']'?1:-1))%list.length;
      onEnd(list[keyboard],true);return;
    }
    const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!direction)return;
    e.preventDefault();
    const h=list[keyboard%list.length],step=e.shiftKey?14:5;
    onStart(h);
    onInput(h,point(h.p.x+step*direction[0],h.p.y+step*direction[1]));onEnd(h,false);
  },{signal});
}
