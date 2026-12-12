// Input and playback for this artwork. The model and optics are local.
export function instrument(root, {initial, title, legend, choices, extra='', audition, drawing, edit}) {
  root.innerHTML=`<div class="ca-instrument">
    <div class="ca-figure"><svg viewBox="0 0 640 440" aria-label="${title}" class="ca-svg"></svg></div>
    <div class="ca-note"><span>${legend}</span><output data-reading aria-live="off"></output></div>
    <div class="ca-controls" data-control-strip>
      ${choices.map(({key,label,values})=>`<label>${label}<select data-setting="${key}">${Object.entries(values).map(([id,name])=>`<option value="${id}">${name}</option>`).join('')}</select></label>`).join('')}
      <div class="ca-actions">${extra}<button type="button" data-play aria-pressed="false">自動鑑賞</button><button type="button" data-stop>一時停止</button><button type="button" data-reset>初期化</button></div>
    </div>
  </div>`;
  const svg=root.querySelector('svg'), reading=root.querySelector('output'), play=root.querySelector('[data-play]');
  const inputs=[...root.querySelectorAll('[data-setting]')], listener=new AbortController();
  const {signal}=listener;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let svgMarkup;
  let state=initial(), base, phase, elapsed=0, frame=0, last, held;
  const control=key=>inputs.find(el=>el.dataset.setting===key);
  function paint() {
    const focused=svg.contains(document.activeElement)?document.activeElement.dataset.handle:null;
    const pose=drawing(state,phase);
    if(svgMarkup!==pose.svg) {svg.innerHTML=pose.svg;svgMarkup=pose.svg;}
    if (focused) svg.querySelector(`[data-handle="${focused}"]`)?.focus({preventScroll:true});
    if(!phase?.moving && reading.textContent!==pose.reading) reading.textContent=pose.reading;
    Object.assign(root.dataset,pose.data);
    root.dataset.phase=phase?.name??'manual';
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame=0;last=undefined;
    play.setAttribute('aria-pressed','false');
  }
  function manual() {stop();base=undefined;phase=undefined;elapsed=0;}
  function sync() {for(const item of inputs) item.value=state[item.dataset.setting];}
  function tick(now) {
    if(last!==undefined) elapsed+=Math.min(60,now-last);
    last=now;
    const result=audition(base,elapsed,motion.matches);
    state=result.state;phase=result;
    sync();paint();
    if(result.done) {stop();return;}
    frame=requestAnimationFrame(tick);
  }
  play.addEventListener('click',()=>{
    if(frame) return;
    if(!base||phase?.done) {base={...state};elapsed=0;}
    play.setAttribute('aria-pressed','true');
    frame=requestAnimationFrame(tick);
  },{signal});
  root.querySelector('[data-stop]').addEventListener('click',stop,{signal});
  root.querySelector('[data-reset]').addEventListener('click',()=>{manual();state=initial();sync();paint();},{signal});
  for(const item of inputs) item.addEventListener('change',()=>{
    manual();state=edit(state,item.dataset.setting,{value:item.value});sync();paint();
  },{signal});
  const position=event=>{
    const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    return {x:point.x,y:point.y};
  };
  svg.addEventListener('pointerdown',event=>{
    const id=event.target.closest('[data-handle]')?.dataset.handle;
    if(!id||held||event.button!==0) return;
    manual();
    held={id,pointer:event.pointerId,start:position(event),state};
    svg.setPointerCapture(event.pointerId);
    svg.querySelector(`[data-handle="${id}"]`)?.focus({preventScroll:true});
    event.preventDefault();
  },{signal});
  svg.addEventListener('pointermove',event=>{
    if(held?.pointer!==event.pointerId) return;
    state=edit(held.state,held.id,{...position(event),start:held.start});
    paint();
  },{signal});
  svg.addEventListener('pointerup',event=>{
    if(held?.pointer!==event.pointerId) return;
    const end=position(event);
    state=edit(held.state,held.id,{...end,start:held.start,click:Math.hypot(end.x-held.start.x,end.y-held.start.y)<3});
    held=null;paint();
  },{signal});
  svg.addEventListener('pointercancel',event=>{
    if(held?.pointer!==event.pointerId) return;
    state=held.state;held=null;paint();
  },{signal});
  svg.addEventListener('keydown',event=>{
    const id=event.target.dataset.handle;
    if(!id||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(event.key)) return;
    event.preventDefault();manual();state=edit(state,id,{key:event.key});sync();paint();
  },{signal});
  sync();paint();root.dataset.ready='true';
  return {destroy(){stop();listener.abort();root.replaceChildren();},change(id){
    manual();state=edit(state,id,{click:true});sync();paint();
  }};
}

export function handle(id,x,y,label,kind='round') {
  return `<g class="ca-handle" role="button" tabindex="0" data-handle="${id}" aria-label="${label}" transform="translate(${x} ${y})">
    <circle r="23" fill="transparent"/>
    ${kind==='diamond'?'<path d="M0 -9 9 0 0 9 -9 0Z" class="ca-knob"/>':'<circle r="7" class="ca-knob"/>'}
    <circle r="2.25" class="ca-core"/>
  </g>`;
}

export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const ease=t=>{const s=clamp(t,0,1);return s*s*(3-2*s);};
export const signed=x=>(Math.abs(x)<.0005?'0.000':(x>0?'+':'−')+Math.abs(x).toFixed(3));
