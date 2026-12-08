import { origin, reflect, key, center, wallCounts, galleryLength, orientation, shortestWord, trace } from './model.js';

const width=720, height=495, naturalScale=195;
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
    <g data-paths aria-hidden="true"></g><g data-hero aria-hidden="true"></g><g data-landmarks aria-hidden="true"></g><g data-fold aria-hidden="true"></g>
    <g data-mirrors></g>
  </svg>
  <p data-feedback role="status">太い辺を押すと、その辺の向こうに三角形が映ります。</p>
  <div class="weyl-toolbar">
    <div class="weyl-counts"><span>歩いた回数 <strong data-steps>0</strong></span><span>最短距離 <strong data-length>0</strong></span></div>
    <button type="button" data-undo disabled>一手戻る</button>
    <button type="button" data-save hidden>Aを残してBを歩く</button>
    <button type="button" data-restart hidden>Bを出発点に戻す</button>
    <button type="button" data-pause hidden>折り返しを止める</button>
    <button type="button" data-reset>最初に戻る</button>
  </div>
  <div class="weyl-word"><span data-active-label>経路A</span> <span data-word data-tex="\\mathrm{id}"></span></div>
  <div class="weyl-compare" data-comparison hidden>
    <div><span class="weyl-swatch" aria-hidden="true"></span><span data-saved-label>最初に通った道</span> <span data-first-word></span></div>
  </div>
  <div class="weyl-shortest" data-shortest hidden>
    <span class="weyl-swatch" aria-hidden="true"></span><span>最短の道の一例</span> <span data-shortest-word></span>
  </div>
  <details class="weyl-hints"><summary>次に試すこと</summary>
    <p data-hint>辺を一つ渡ったら、同じ印の辺がどこにあるか探しましょう。</p>
    <div class="weyl-hint-actions">
      <button type="button" data-hint-next>次の手がかり</button>
      <button type="button" data-witness hidden aria-pressed="false">最短の道を表示</button>
    </div>
  </details>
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
  let visited, path, word, current, revisited;
  let saved=null, witness=null, hint=0;
  let anchor=center(origin), scale=naturalScale;
  let animation=null, frame=0, paused=false, disposed=false;

  const plane=([u,v])=>[u+v/2,v*Math.sqrt(3)/2];
  const project=point=>{
    const [x,y]=plane(point), [cx,cy]=plane(anchor);
    return [width/2+scale*(x-cx),height/2+scale*(y-cy)];
  };
  const centered=tile=>project(center(tile));
  function grid() {
    // The view shifts when the walker reaches a side of the viewport.
    const [u,v]=anchor.map(Math.floor);
    let lines='';
    const radius=Math.ceil(width/scale)+2;
    for(let i=-radius;i<=radius;i++) {
      for (const [a,b] of [
        [[u+i,v-radius],[u+i,v+radius]],
        [[u-radius,v+i],[u+radius,v+i]],
        [[u-radius,v+radius+i],[u+radius,v-radius+i]],
      ]) {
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
      return `<g data-mirror="${i}" data-last-mirror="${word.at(-1)===i}" role="button" tabindex="0" aria-label="鏡 ${i} で反射">
        <path d="M${b.join(' ')}L${c.join(' ')}" class="weyl-recent"/>
        <path d="M${b.join(' ')}L${c.join(' ')}" class="weyl-hit"/>
        <path d="M${b.join(' ')}L${c.join(' ')}" class="weyl-edge" stroke="${colors[i]}"/>
        <circle cx="${x}" cy="${y}" r="13" fill="${pale[i]}" stroke="${colors[i]}" stroke-width="2"/>
        ${marker(i,x,y,colors[i],5)}
      </g>`;
    }).join('');
    if(active!==undefined)layer('mirrors').querySelector(`[data-mirror="${active}"]`)?.focus({preventScroll:true});
  }

  function matched() {
    return saved && key(current)===key(saved.path.at(-1));
  }

  function fitPaths(paths) {
    let left=Infinity, right=-Infinity, top=Infinity, bottom=-Infinity;
    for(const walk of paths) {
      for(const tile of walk) for(const vertex of tile) {
        const [x,y]=plane(vertex);
        left=Math.min(left,x);
        right=Math.max(right,x);
        top=Math.min(top,y);
        bottom=Math.max(bottom,y);
      }
    }
    const cy=(top+bottom)/Math.sqrt(3);
    anchor=[(left+right-cy)/2,cy];
    scale=Math.min(naturalScale,(width-136)/(right-left),(height-132)/(bottom-top));
    if(scale<88) {
      scale=88;
      anchor=center(current);
    }
  }

  function drawLandmarks() {
    if(!saved) {
      layer('landmarks').replaceChildren();
      return;
    }
    const dot=(tile,label,style,direction,dy)=>{
      const [x,y]=centered(tile);
      const xs=tile.map(vertex=>project(vertex)[0]);
      const radius=style==='weyl-match'?23:17;
      const a=direction<0 ? Math.min(...xs)-radius-4 : Math.max(...xs)+radius+4;
      const b=y+dy;
      return `<path class="weyl-leader" d="M${x} ${y}L${a} ${b}"/><circle class="${style}" cx="${a}" cy="${b}" r="${radius}"/>
        <text x="${a}" y="${b}" class="weyl-landmark">${label}</text>`;
    };
    const begin=dot(origin,'始','weyl-start',-1,-15);
    const end=matched() ? dot(current,'A/B','weyl-match',1,0)
      : dot(saved.path.at(-1),'A','weyl-end-a',-1,19)+dot(current,'B','weyl-end-b',1,0);
    layer('landmarks').innerHTML=begin+end;
  }

  function draw() {
    grid();
    const tiles=new Map(visited);
    for(const tile of saved?.path??[]) tiles.set(key(tile),{tile});
    layer('past').innerHTML=[...tiles.values()].map(({tile})=>{
      const points=tile.map(project);
      const [x,y]=centered(tile);
      if(x<-scale||x>width+scale||y<-scale||y>height+scale)return '';
      return `<polygon points="${pointList(points)}" class="${key(tile)===key(origin)?'weyl-origin':'weyl-tile'}"/>`;
    }).join('');
    const route=(walk,css)=>`<polyline class="${css}" points="${pointList(walk.map(centered))}"/>`;
    const previous=saved??revisited;
    layer('paths').innerHTML=route(path,'weyl-current')
      +(previous ? route(previous.path,'weyl-first') : '')
      +(witness ? route(witness.path,'weyl-witness') : '');
    layer('hero').innerHTML=motif(current.map(project));
    drawLandmarks();
    drawMirrorButtons();
  }

  const hints=[
    '辺を一つ渡ったら、同じ印の辺がどこにあるか探しましょう。',
    '二つの印を選び、交互に三手進んでAを保存します。Bでは、もう一方の印から始めましょう。',
    '同じ印の辺を二度渡ったあとに「最短距離」を見てみましょう。',
  ];

  function updateInformation() {
    const distance=galleryLength(current), previous=saved??revisited;
    root.dataset.tile=key(current);
    root.dataset.orientation=String(orientation(current));
    root.dataset.visited=String(visited.size);
    root.dataset.steps=String(word.length);
    root.dataset.length=String(distance);
    root.dataset.revisit=String(Boolean(revisited));
    root.dataset.saved=String(Boolean(saved));
    root.dataset.match=String(Boolean(matched()));
    layer('steps').textContent=String(word.length);
    layer('length').textContent=String(distance);
    layer('undo').disabled=!word.length;
    layer('save').hidden=Boolean(saved)||!word.length;
    layer('restart').hidden=!saved;
    layer('restart').disabled=!word.length;
    layer('reset').textContent=saved?'A・Bを初期化':'最初に戻る';
    layer('comparison').hidden=!previous;
    layer('active-label').textContent=saved?'実線 · 経路B':'実線 · 経路A';
    layer('saved-label').textContent=saved?'破線 · 経路A':'破線 · 最初に通った道';
    layer('witness').hidden=word.length===distance;
    layer('witness').textContent=witness?'最短の道を隠す':'最短の道を表示';
    layer('witness').setAttribute('aria-pressed',String(Boolean(witness)));
    layer('shortest').hidden=!witness;
    layer('hint').textContent=hints[hint];
    layer('hint-next').textContent=hint===hints.length-1?'最初の手がかり':'次の手がかり';
    layer('count-formula').dataset.tex=wallCounts(current).join('+')+'='+distance;
    layer('word').dataset.tex=displayWord(word);
    if(previous) layer('first-word').dataset.tex=displayWord(previous.word);
    if(witness) layer('shortest-word').dataset.tex=displayWord(witness.word);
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
    delete layer('mirrors').querySelector('[data-accepted]')?.dataset.accepted;
    svg.removeAttribute('aria-busy');
    layer('fold').replaceChildren();
  }

  function visit(tile,index) {
    const id=key(tile), first=visited.get(id);
    if(!first) visited.set(id,{tile,index});
    return first;
  }

  function previousRoute(first) {
    if(!first) return null;
    return {word:word.slice(0,first.index),path:path.slice(0,first.index+1)};
  }

  function commit(next, mirror) {
    cancel();
    current=next;
    word=[...word,mirror];
    path=[...path,current];
    revisited=previousRoute(visit(current,word.length));
    witness=null;
    const visible=current.map(project).every(([x,y])=>x>=55&&x<=width-55&&y>=52&&y<=height-52);
    if(!visible) fitPaths(saved?[saved.path,path]:[path]);
    draw();
    updateInformation();
    if(matched()) feedback.textContent='二つの道が、同じ三角形に着きました。印の向きも重なります。';
    else if(revisited) feedback.textContent='同じ三角形を再訪しました。歩いた回数と最短距離を見比べましょう。';
    else feedback.textContent='向こうに映りました。点線の縁は使った鏡。どの辺からも次へ進めます。';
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
    layer('mirrors').querySelector(`[data-mirror="${mirror}"]`).dataset.accepted='true';
    svg.setAttribute('aria-busy','true');
    pause.hidden=false;
    feedback.textContent='選んだ辺は動かず、反対の頂点が折り返されます。';
    frame=requestAnimationFrame(animate);
  }

  function restore(activeWord, activePath) {
    cancel();
    word=activeWord;
    path=activePath;
    current=path.at(-1);
    visited=new Map();
    revisited=null;
    witness=null;
    for(let index=0;index<path.length-1;index++) visit(path[index],index);
    revisited=previousRoute(visit(current,path.length-1));
    fitPaths(saved?[saved.path,path]:[path]);
    draw();
    updateInformation();
  }

  function reset() {
    saved=null;
    hint=0;
    restore([],[origin]);
    feedback.textContent='太い辺を押すと、その辺の向こうに三角形が映ります。';
  }

  function restartB() {
    restore([],[origin]);
    feedback.textContent='破線は残したA。出発点から、別の辺を選んでBを歩きましょう。';
    layer('mirrors').querySelector('[data-mirror]')?.focus({preventScroll:true});
  }

  layer('save').addEventListener('click',()=>{
    if(animation||saved||!word.length)return;
    saved={word,path};
    restartB();
  },{signal});
  layer('restart').addEventListener('click',restartB,{signal});
  layer('undo').addEventListener('click',()=>{
    if(!word.length)return;
    restore(word.slice(0,-1),path.slice(0,-1));
    feedback.textContent='一手戻りました。ここから別の辺へ進めます。';
  },{signal});
  layer('hint-next').addEventListener('click',()=>{
    hint=(hint+1)%hints.length;
    updateInformation();
  },{signal});
  layer('witness').addEventListener('click',()=>{
    if(animation)return;
    if(witness) witness=null;
    else {
      const shortest=shortestWord(current);
      witness={word:shortest,path:trace(shortest)};
      fitPaths(saved?[saved.path,path,witness.path]:[path,witness.path]);
      feedback.textContent=shortest.length
        ? '細い点線は、必要な壁だけを越える道の一例です。'
        : '現在地は出発点です。最短の道は、鏡を一つも渡りません。';
    }
    draw();
    updateInformation();
  },{signal});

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
