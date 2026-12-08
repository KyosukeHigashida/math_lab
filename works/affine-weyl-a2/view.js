import { origin, reflect, key, center, wallCounts, galleryLength, orientation } from './model.js';

const width=720, height=495, side=195;
const colors=['#b16631','#317a73','#806599'];
const pale=['#f4dcc1','#d6e9df','#e8deeb'];
const pointList=points=>points.map(point=>point.join(',')).join(' ');
const interpolate=(a,b,t)=>a.map((value,i)=>value+(b[i]-value)*t);
const displayWord=word=>word.length
  ? (word.length>18?'\\cdots ':'')+word.slice(-18).map(n=>`s_{${n}}`).join('\\,')
  : '\\mathrm{id}';

function marker(index,x,y,fill,r=7) {
  if(index===0) return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  if(index===1) return `<path d="M${x} ${y-r*1.3}L${x+r*1.3} ${y}L${x} ${y+r*1.3}L${x-r*1.3} ${y}Z" fill="${fill}"/>`;
  return `<rect x="${x-r}" y="${y-r}" width="${2*r}" height="${2*r}" rx="1" fill="${fill}"/>`;
}

export async function mount(root, {math = window.SiteMath} = {}) {
  await math.ready;
  const events = new AbortController(), signal = events.signal;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  root.classList.add('weyl-studio');
  root.innerHTML = `<svg class="weyl-board" viewBox="0 0 720 495" role="group" aria-label="三角形の鏡。辺にフォーカスして Enter、または 1・2・3 キーで反射できます。">
    <rect width="720" height="495" rx="16" fill="#f1f3e9"/>
    <g data-grid aria-hidden="true"></g><g data-past aria-hidden="true"></g>
    <g data-paths aria-hidden="true"></g><g data-hero aria-hidden="true"></g><g data-fold aria-hidden="true"></g>
    <g data-mirrors></g>
  </svg>
  <p data-feedback role="status">太い辺を押すと、その辺の向こうに三角形が映ります。</p>
  <div class="weyl-toolbar">
    <div class="weyl-counts"><span>歩いた回数 <strong data-steps>0</strong></span><span>最短距離 <strong data-length>0</strong></span></div>
    <button type="button" data-pause hidden>折り返しを止める</button>
    <button type="button" data-reset>最初に戻る</button>
  </div>
  <div class="weyl-word"><span>通った鏡</span> <span data-word data-tex="\\mathrm{id}"></span></div>
  <div class="weyl-compare" data-comparison hidden>
    <div><span>実線 · 今の道</span> <span data-current-word></span></div>
    <div><span>破線 · 最初の道</span> <span data-first-word></span></div>
  </div>
  <details><summary>鏡の文字と最短距離</summary>
    <p>丸、ひし形、四角の付いた色が三つの頂点を区別します。頂点と同じ色の辺は、その頂点の向かいにある鏡です。金茶が <span data-tex="s_0"></span>、青緑が <span data-tex="s_1"></span>、藤色が <span data-tex="s_2"></span>。鏡を越えても印は同じ頂点について移ります。キーボードの 1・2・3 キーでも順に選べます。</p>
    <p>折り返しの途中は対応を見せるための絵です。鏡映が終わると整数格子上の三角形に着地します。どの鏡も二度続けて越えると戻ります。異なる二つの鏡で作る三手の道も、順番を逆にして同じ場所に着きます。</p>
    <p data-tex="s_i^2=\\mathrm{id},\\qquad s_is_js_i=s_js_is_j\\quad(i\\ne j)"></p>
    <p>最短距離は、ここまで実際に歩いた手数ではありません。最初と今の三角形を隔てる三方向の格子線を数えます。それぞれの方向の本数は下に示します。</p>
    <div data-count-formula data-tex="0+0+0=0"></div>
  </details>`;
  const svg=root.querySelector('svg');
  const layer=name=>root.querySelector(`[data-${name}]`);
  const feedback=layer('feedback'), pause=layer('pause');
  let visited=new Map(), path=[], word=[], current=origin, anchor=center(origin), revisited=null;
  let animation=null, frame=0, paused=false, disposed=false;

  const project=([u,v])=>[
    width/2+side*(u-anchor[0]+(v-anchor[1])/2),
    height/2+side*Math.sqrt(3)/2*(v-anchor[1]),
  ];
  const centered=tile=>project(center(tile));
  function grid() {
    // The view shifts when the walker reaches a side of the viewport.
    const [u,v]=anchor.map(Math.floor);
    let lines='';
    for(let i=-7;i<=7;i++) {
      for (const [a,b] of [[[u+i,v-8],[u+i,v+8]],[[u-8,v+i],[u+8,v+i]],[[u-8,v+8+i],[u+8,v-8+i]]]) {
        lines+=`<path d="M${project(a).join(' ')}L${project(b).join(' ')}"/>`;
      }
    }
    layer('grid').innerHTML=lines;
  }

  function motif(points, fading=false) {
    const [a,b,c]=points;
    const core=interpolate(interpolate(a,b,.52),c,.26);
    const spokes=points.map((point,i)=>{
      const p=interpolate(point,core,.16);
      const q=interpolate(point,core,.71);
      return `<path d="M${p.join(' ')}L${q.join(' ')}" stroke="${colors[i]}" stroke-width="4" stroke-linecap="round"/>
        ${marker(i,...interpolate(point,core,.08),colors[i],8)}`;
    }).join('');
    return `<polygon points="${pointList(points)}" fill="${fading?'#fff6db':'#fffdf3'}" stroke="#607368" stroke-width="2"/>
      ${spokes}<circle cx="${core[0]}" cy="${core[1]}" r="5" fill="#36483e"/>`;
  }

  function drawMirrorButtons() {
    const active=document.activeElement?.dataset.mirror;
    const vertices=current.map(project);
    layer('mirrors').innerHTML=vertices.map((a,i)=>{
      const [b,c]=vertices.filter((_,index)=>index!==i);
      const [x,y]=interpolate(b,c,.5);
      return `<g data-mirror="${i}" role="button" tabindex="0" aria-label="鏡 ${i} で反射">
        <path d="M${b.join(' ')}L${c.join(' ')}" class="weyl-hit"/>
        <path d="M${b.join(' ')}L${c.join(' ')}" class="weyl-edge" stroke="${colors[i]}"/>
        <circle cx="${x}" cy="${y}" r="13" fill="${pale[i]}" stroke="${colors[i]}" stroke-width="2"/>
        ${marker(i,x,y,colors[i],5)}
      </g>`;
    }).join('');
    if(active!==undefined)layer('mirrors').querySelector(`[data-mirror="${active}"]`)?.focus({preventScroll:true});
  }

  function draw() {
    grid();
    layer('past').innerHTML=[...visited.values()].map(({tile})=>{
      const points=tile.map(project);
      const [x,y]=centered(tile);
      if(x<-side||x>width+side||y<-side||y>height+side)return '';
      return `<polygon points="${pointList(points)}" class="${key(tile)===key(origin)?'weyl-origin':'weyl-tile'}"/>`;
    }).join('');
    const route=(walk,css)=>`<polyline class="${css}" points="${pointList(walk.map(centered))}"/>`;
    layer('paths').innerHTML=revisited
      ? route(revisited.path,'weyl-first')+route(path,'weyl-current')
      : route(path,'weyl-current');
    layer('hero').innerHTML=motif(current.map(project));
    drawMirrorButtons();
  }

  function updateInformation() {
    const distance=galleryLength(current);
    root.dataset.tile=key(current);
    root.dataset.orientation=String(orientation(current));
    root.dataset.visited=String(visited.size);
    root.dataset.steps=String(word.length);
    root.dataset.length=String(distance);
    root.dataset.revisit=String(Boolean(revisited));
    layer('steps').textContent=String(word.length);
    layer('length').textContent=String(distance);
    layer('comparison').hidden=!revisited;
    layer('count-formula').dataset.tex=wallCounts(current).join('+')+'='+distance;
    layer('word').dataset.tex=displayWord(word);
    if(revisited){
      layer('current-word').dataset.tex=displayWord(word);
      layer('first-word').dataset.tex=displayWord(revisited.word);
    }
    math.render(root);
  }

  function cancel() {
    cancelAnimationFrame(frame);
    frame=0;
    animation=null;
    paused=false;
    pause.hidden=true;
    pause.textContent='折り返しを止める';
    root.dataset.moving='false';
    svg.removeAttribute('aria-busy');
    layer('fold').replaceChildren();
  }

  function commit(next, mirror) {
    cancel();
    current=next;
    word=[...word,mirror];
    path=[...path,current];
    const id=key(current);
    revisited=visited.get(id)??null;
    if(!revisited) visited.set(id,{tile:current,word,path});
    const [x,y]=centered(current);
    if(x<195||x>width-195||y<160||y>height-160) anchor=center(current);
    draw();
    updateInformation();
    feedback.textContent=revisited
      ? '見覚えのある三角形。同じ場所に着きました。実線と破線の道を比べてください。'
      : '向こうに映りました。新しい三角形の辺も鏡になります。';
  }

  function animate(timestamp) {
    const turn=animation;
    if(!turn||paused||disposed)return;
    if(turn.last!==null)turn.elapsed+=Math.min(60,timestamp-turn.last);
    turn.last=timestamp;
    const fraction=Math.min(1,turn.elapsed/540);
    const t=(1-Math.cos(Math.PI*fraction))/2;
    const projected=current.map((point,i)=>project(interpolate(point,turn.next[i],t)));
    const [b,c]=current.filter((_,index)=>index!==turn.mirror).map(project);
    layer('fold').innerHTML=motif(projected,true)+
      `<path d="M${b.join(' ')}L${c.join(' ')}" stroke="${colors[turn.mirror]}" stroke-width="8" stroke-linecap="round"/>`;
    if(fraction===1)commit(turn.next,turn.mirror);
    else frame=requestAnimationFrame(animate);
  }

  function crossMirror(mirror) {
    if(animation||disposed)return;
    const next=reflect(current,mirror);
    if(motion.matches){commit(next,mirror);return;}
    animation={next,mirror,last:null,elapsed:0};
    root.dataset.moving='true';
    svg.setAttribute('aria-busy','true');
    pause.hidden=false;
    feedback.textContent='選んだ辺は動かず、反対の頂点が折り返されます。';
    frame=requestAnimationFrame(animate);
  }

  function reset() {
    cancel();
    current=origin;
    anchor=center(origin);
    word=[];
    path=[origin];
    revisited=null;
    visited=new Map([[key(origin),{tile:origin,word,path}]]);
    draw();
    updateInformation();
    feedback.textContent='太い辺を押すと、その辺の向こうに三角形が映ります。';
  }

  layer('mirrors').addEventListener('click',event=>{
    const button=event.target.closest('[data-mirror]');
    if(button)crossMirror(Number(button.dataset.mirror));
  },{signal});
  root.addEventListener('keydown',event=>{
    const button=event.target.closest('[data-mirror]');
    if(button&&['Enter',' '].includes(event.key)){
      event.preventDefault();
      crossMirror(Number(button.dataset.mirror));
    }else if(['1','2','3'].includes(event.key)&&!event.altKey&&!event.ctrlKey&&!event.metaKey){
      event.preventDefault();
      crossMirror(Number(event.key)-1);
    }
  },{signal});
  pause.addEventListener('click',()=>{
    if(!animation)return;
    paused=!paused;
    if(paused){cancelAnimationFrame(frame);animation.last=null;pause.textContent='折り返しを再開';}
    else{pause.textContent='折り返しを止める';frame=requestAnimationFrame(animate);}
  },{signal});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&animation&&!paused)pause.click();
  },{signal});
  motion.addEventListener('change',()=>{
    if(motion.matches&&animation)commit(animation.next,animation.mirror);
  },{signal});
  layer('reset').addEventListener('click',reset,{signal});
  reset();
  await math.render(root);
  root.dataset.ready='true';
  return {destroy(){
    disposed=true;
    cancel();
    events.abort();
    root.replaceChildren();
    delete root.dataset.ready;
  }};
}
