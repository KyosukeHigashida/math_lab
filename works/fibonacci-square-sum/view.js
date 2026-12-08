import { MAX_TILES, SIDES, initial, candidateSizes, eligibleSides, sideLength, squareAlong, surround, attachSquare } from './model.js';

const WIDTH = 720, HEIGHT = 453;
const COLORS = ['#193f43', '#bd583f', '#d69a4d', '#568178', '#8d6048', '#afbc97', '#b65e50', '#50706f'];
const SIDE_NAMES = ['右','下','左','上'];
const ARROWS = ['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'];
const translations = [[1,0],[0,1],[-1,0],[0,-1]];
const rack = [230,360,490];
const rackY = 390;
const mix = (a,b,t) => a+(b-a)*t;
const center = ({x,y,size}) => [x+size/2,y+size/2];

function fit(state) {
  const rectangle = state.rectangle;
  const size = Math.max(rectangle.width,rectangle.height);
  const bounds = eligibleSides(state).reduce((box,side) => surround(box,squareAlong(rectangle,side,size)),rectangle);
  const scale = Math.min(592/bounds.width,252/bounds.height);
  return {scale,left: WIDTH/2-(bounds.x+bounds.width/2)*scale,top:159-(bounds.y+bounds.height/2)*scale};
}
const rect = ({x,y,width,height}, name, attrs = '') =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" class="${name}" ${attrs}/>`;
const tile = ({x,y,size}, name, color, attrs = '') => rect({x,y,width:size,height:size},name,`fill="${color}" ${attrs}`);
function goingAlong({x,y,width,height}, side) {
  if (side === 'right') return `M${x+width} ${y}v${height}`;
  if (side === 'left') return `M${x} ${y}v${height}`;
  if (side === 'bottom') return `M${x} ${y+height}h${width}`;
  return `M${x} ${y}h${width}`;
}
function contactLine({x,y,size}, side) {
  if (side === 'right') return `M${x} ${y}v${size}`;
  if (side === 'left') return `M${x+size} ${y}v${size}`;
  if (side === 'bottom') return `M${x} ${y}h${size}`;
  return `M${x} ${y+size}h${size}`;
}

export async function mount(root, {math = window.SiteMath} = {}) {
  await math.ready;
  root.classList.add('fib-square');
  const events = new AbortController(), listen = {signal:events.signal};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let history = [initial()], camera = fit(history[0]), selected = null, drag = null;
  let phase = 'ready', tried = null, hint = false, frame = 0, generation = 0, suppressClick = false;
  const state = () => history.at(-1);
  root.innerHTML = `
    <div class="fib-square-stage">
      <svg viewBox="0 0 ${WIDTH} ${HEIGHT}" role="group" aria-label="手元の正方形を選び、長方形の辺に添える図" data-board>
        <g data-world></g>
        <g data-measures aria-hidden="true"></g>
        <g data-rack></g>
      </svg>
      <div class="fib-square-check">
        <div><span>内側の面積の和</span> <span data-area data-tex="1"></span><span class="fib-colors" data-colors aria-hidden="true"></span></div>
        <div><span>外枠の辺の積</span> <span data-product data-tex="1\\times1"></span></div>
      </div>
    </div>
    <p data-note role="status"></p>
    <div class="fib-square-controls">
      <button type="button" data-hint aria-pressed="false">辺のヒント</button>
      <button type="button" data-back>一枚はがす</button>
      <button type="button" data-reset>最初の一枚</button>
    </div>
    <details>
      <summary>長方形の面積で何が分かる？</summary>
      <p>長い辺に同じ長さの正方形を添えると、短かった辺に正方形の一辺が足されます。長い辺の反対側に置いても、同じ二辺になります。最初の正方形では、四辺が同じ長さです。</p>
      <p data-display="true" data-tex="F_1^2+F_2^2+\\cdots+F_n^2=F_nF_{n+1}"></p>
      <p>手元の正方形はEnterで選べます。長方形の辺を押すか、選択中に矢印キーで方向を決めます。最後の一枚を図からはがして、足した長さを引く操作も試せます。</p>
      <p><a href="../multi-euclidean-algorithm/">棒を重ねる互除法</a>では、同じように長さの差を取り出します。</p>
    </details>`;
  const q = selector => root.querySelector(selector);
  const board = q('[data-board]'), world = q('[data-world]'), dock = q('[data-rack]'), measures = q('[data-measures]');
  const note = q('[data-note]'), undo = q('[data-back]'), guide = q('[data-hint]');
  const closeMath = (node, value) => math.setTex(node,value).catch(() => {});
  await math.render(root);

  function positionCamera() {
    world.setAttribute('transform',`translate(${camera.left} ${camera.top}) scale(${camera.scale})`);
  }
  function status() {
    const {rectangle,area,squares} = state();
    Object.assign(root.dataset,{count:squares.length,area,width:rectangle.width,height:rectangle.height,phase,selected:selected ?? '',tried:tried?.side ?? ''});
    undo.disabled = history.length < 2;
    guide.disabled = !eligibleSides(state()).length;
    guide.setAttribute('aria-pressed',String(hint));
  }
  function labels() {
    const {x,y,width,height} = state().rectangle;
    const left = camera.left+x*camera.scale, top = camera.top+y*camera.scale;
    measures.innerHTML = `<text x="${left+width*camera.scale/2}" y="${top-12}" text-anchor="middle">${width}</text>
      <text x="${left-12}" y="${top+height*camera.scale/2+6}" text-anchor="end">${height}</text>`;
    q('[data-colors]').innerHTML = state().squares.map((_,i)=>`<i style="background:${COLORS[i]}"></i>`).join('');
  }
  function mathReadout() {
    const {rectangle,area} = state();
    closeMath(q('[data-area]'),String(area));
    closeMath(q('[data-product]'),`${rectangle.width}\\times${rectangle.height}`);
  }
  function paint({activeTile, frameBefore} = {}) {
    const current = state(), {rectangle,squares} = current, n = squares.length;
    const available = eligibleSides(current);
    const comparing = tried && selected !== null ? squareAlong(rectangle,tried.side,selected) : null;
    const partial = comparing ? tile(comparing,'fib-trial','#995b362a') +
      `<path class="fib-length-compare" d="${contactLine(comparing,tried.side)}"/>` : '';
    const edges = phase === 'ready' && available.length ? SIDES.map((side,index) =>
      `<g role="button" tabindex="0" data-edge="${side}" aria-label="${SIDE_NAMES[index]}の辺、長さ${sideLength(rectangle,side)}">
        <path class="fib-edge-hit" d="${goingAlong(rectangle,side)}"/>
        <path class="fib-edge ${hint && available.includes(side) ? 'fib-reveal' : ''}" d="${goingAlong(rectangle,side)}"/>
      </g>`).join('') : '';
    world.innerHTML = partial + squares.map((square,index) => {
      if (index === activeTile) return '';
      const peel = phase === 'ready' && index === n-1 && n>1;
      return tile(square,'fib-tile',COLORS[index],`data-tile="${index+1}"${peel?' data-peel role="button" tabindex="0" aria-label="最後の正方形をはがす"':''}`);
    }).join('') + rect(rectangle,'fib-frame','data-current-frame') +
      (frameBefore ? rect(frameBefore,'fib-before','data-old-frame') : '') + edges + '<g data-moving></g>';
    positionCamera();
    if (phase === 'ready' && available.length) {
      const sizes = candidateSizes(current), unit = 62/Math.max(...sizes);
      const correct = Math.max(rectangle.width,rectangle.height);
      dock.innerHTML = `<path d="M49 335H671" stroke="#c1b299"/>
        <text x="49" y="362">手元の正方形</text>` + sizes.map((size,index)=>{
        const width=size*unit;
        return `<g role="button" tabindex="0" data-candidate="${size}" aria-label="一辺${size}の正方形"
            aria-pressed="${selected===size}" transform="translate(${rack[index]} ${rackY})">
          <rect class="fib-rack-hit" x="-41" y="-36" width="82" height="72" rx="5"/>
          <rect class="fib-rack-tile${hint && size===correct?' fib-reveal':''}" fill="${COLORS[n]}" x="${-width/2}" y="${-width/2}" width="${width}" height="${width}"/>
          <text text-anchor="middle" y="54">${size}</text>
        </g>`;
      }).join('');
    } else dock.replaceChildren();
    if (phase === 'ready') labels(); else measures.replaceChildren();
    status();
  }

  function cancel() {
    generation++;
    cancelAnimationFrame(frame);
    drag = null;
    root.dataset.fitSide = '';
    suppressClick = false;
  }
  function notify() {
    note.textContent = !eligibleSides(state()).length ? '八枚でできた長方形。最後の一枚をはがしてみよう。'
      : selected === null ? '手元から一枚選び、外枠のどの辺に合うか試そう。' : 'どの辺にぴったり合う？ 辺を押して確かめよう。';
  }
  function reset() {
    cancel();
    history = [initial()];
    camera = fit(state());
    phase = 'ready';
    selected = tried = null;
    hint = false;
    paint(); mathReadout(); notify();
  }
  function animate(duration, update, done, ticket) {
    if (reduced.matches) { update(1); done(); return; }
    const begin = performance.now();
    const step = now => {
      if (ticket !== generation) return;
      const t = Math.min(1,(now-begin)/duration);
      update(t*t*(3-2*t));
      if (t===1) done(); else frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }
  function floating(x,y,size,color) {
    q('[data-moving]').innerHTML = tile({x,y,size},'fib-moving',color);
  }
  function settleCamera(ticket, keyFocus) {
    const start = camera, end = fit(state());
    phase = 'scale'; paint();
    animate(340, t=>{
      camera={scale:mix(start.scale,end.scale,t),left:mix(start.left,end.left,t),top:mix(start.top,end.top,t)};
      positionCamera();
    },()=>{
      phase = 'ready'; paint(); mathReadout(); notify();
      if (keyFocus) (q('[data-candidate]') ?? undo).focus({preventScroll:true});
    },ticket);
  }
  function attempt(side, origin, focus = false) {
    if (phase !== 'ready' || selected === null) return;
    const current = state(), next = attachSquare(current,side,selected);
    if (!next) {
      tried = {side};
      const length = sideLength(current.rectangle,side);
      note.textContent = length === selected ? 'この短い辺とは幅が合う。長い辺にも合う一枚を探そう。'
        : `正方形は ${selected}、この辺は ${length}。端がそろわない。`;
      paint();
      if (focus) q(`[data-edge="${side}"]`).focus({preventScroll:true});
      return;
    }
    const goal = next.squares.at(-1), length = selected;
    const [sx,sy] = origin ?? [(rack[candidateSizes(current).indexOf(length)]-camera.left)/camera.scale,(rackY-camera.top)/camera.scale];
    const ticket = ++generation, [x,y] = [sx-length/2,sy-length/2];
    phase = 'move';
    selected = tried = null;
    paint();
    note.textContent = '正方形が辺に接します。';
    animate(380,t=>floating(mix(x,goal.x,t),mix(y,goal.y,t),length,COLORS[current.squares.length]),()=>{
      history.push(next);
      phase = 'outline'; paint({frameBefore:current.rectangle});
      mathReadout();
      note.textContent = '置く前の輪郭を残し、新しい外枠を重ねます。';
      animate(320,t=>{
        q('[data-current-frame]').style.opacity=String(t);
        q('[data-old-frame]').style.opacity=String(1-t);
      },()=>settleCamera(ticket,focus),ticket);
    },ticket);
  }
  function peel(focus = false) {
    if (phase !== 'ready' || history.length < 2) return;
    const old = state(), last = old.squares.at(-1), idx=old.squares.length-1;
    const [dx,dy] = translations[SIDES.indexOf(old.side)];
    const ticket = ++generation;
    phase = 'peel'; selected = tried = null; paint({activeTile:idx});
    note.textContent = '最後の一枚を、添えた辺から離します。';
    animate(360,t=>floating(last.x+dx*t*last.size,last.y+dy*t*last.size,last.size,COLORS[idx]),()=>{
      history.pop();
      phase = 'outline'; paint({frameBefore:old.rectangle});
      mathReadout();
      animate(240,t=>{
        q('[data-current-frame]').style.opacity=String(t);
        q('[data-old-frame]').style.opacity=String(1-t);
      },()=>settleCamera(ticket,focus),ticket);
    },ticket);
  }
  const local = event => {
    const {x,y} = new DOMPoint(event.clientX,event.clientY).matrixTransform(world.getScreenCTM().inverse());
    return [x,y];
  };
  function choose(value,focus = false) {
    selected = value;
    tried = null;
    paint(); notify();
    if (focus) q(`[data-candidate="${value}"]`).focus({preventScroll:true});
  }

  board.addEventListener('pointerdown', event=>{
    const item=event.target.closest('[data-candidate]');
    if (phase !== 'ready' || !item || drag || !event.isPrimary || event.button!==0) return;
    const value=Number(item.dataset.candidate);
    drag={id:event.pointerId,start:local(event),value,moved:false};
    board.setPointerCapture(event.pointerId);
    event.preventDefault();
  },listen);
  function attachmentAt(x,y,value) {
    const rectangle = state().rectangle;
    const nearest = SIDES.map(side => {
      const [sx,sy] = center(squareAlong(rectangle,side,value));
      return {side,distance:Math.hypot(x-sx,y-sy)};
    }).sort((a,b) => a.distance-b.distance)[0];
    return nearest.distance < Math.max(.68*value,20/camera.scale) ? nearest.side : null;
  }
  board.addEventListener('pointermove',  event=>{
    if (drag?.id!==event.pointerId) return;
    const [x,y] = local(event);
    drag.moved ||= Math.hypot(x-drag.start[0],y-drag.start[1])*camera.scale>6;
    if (!drag.moved) return;
    const side = attachmentAt(x,y,drag.value);
    const proposed = side && attachSquare(state(),side,drag.value);
    if (proposed) {
      const layer = q('[data-moving]');
      layer.innerHTML = tile(proposed.squares.at(-1),'fib-fit-tile',COLORS[history.length]) +
        rect(proposed.rectangle,'fib-fit-outline') +
        '<path class="fib-fit-edge" d="' + goingAlong(state().rectangle,side) + '"/>';
    } else {
      floating(x-drag.value/2,y-drag.value/2,drag.value,COLORS[history.length]);
    }
    root.dataset.fitSide = proposed ? side : '';
  },listen);
  function release(event,valid) {
    if(drag?.id!==event.pointerId)return;
    const {value,moved}=drag;
    drag=null;
    q('[data-moving]').replaceChildren();
    root.dataset.fitSide = '';
    if (!valid) return;
    const [x,y] = local(event);
    suppressClick=true;
    choose(value);
    if(!moved)return;
    const side = attachmentAt(x,y,value);
    if (side) attempt(side,[x,y]);
    else note.textContent='外枠の辺まで運ぶか、辺を押して試そう。';
  }
  board.addEventListener('pointerup',event=>release(event,true),listen);
  board.addEventListener('pointercancel',event=>release(event,false),listen);
  board.addEventListener('lostpointercapture',event=>release(event,false),listen);
  board.addEventListener('click',event=>{
    if (suppressClick && event.detail>0 && event.target===board) { suppressClick=false; return; }
    suppressClick=false;
    if (phase!=='ready')return;
    const candidate=event.target.closest('[data-candidate]');
    const edge=event.target.closest('[data-edge]');
    if(candidate)choose(Number(candidate.dataset.candidate));
    else if(edge&&selected!==null)attempt(edge.dataset.edge);
    else if(edge)note.textContent='先に手元の正方形を選ぼう。';
    else if(event.target.closest('[data-peel]'))peel();
  },listen);
  board.addEventListener('keydown',event=>{
    if(phase!=='ready')return;
    if(ARROWS.includes(event.key)&& selected!==null) attempt(SIDES[ARROWS.indexOf(event.key)],undefined,true);
    else if(!['Enter',' '].includes(event.key))return;
    else if(event.target.dataset.candidate)choose(Number(event.target.dataset.candidate),true);
    else if(event.target.dataset.edge)attempt(event.target.dataset.edge,undefined,true);
    else if(event.target.hasAttribute('data-peel'))peel(true);
    else return;
    event.preventDefault();
  },listen);
  undo.addEventListener('click',()=>peel(),listen);
  q('[data-reset]').addEventListener('click',reset,listen);
  guide.addEventListener('click',()=>{
    if(phase!=='ready')return;
    hint=!hint;
    paint();
    if(hint)note.textContent='太い点線と同じ長さの一枚を探そう。';
    else notify();
  },listen);
  reduced.addEventListener('change',()=>{
    if(phase==='ready')return;
    cancel(); phase='ready'; camera=fit(state()); paint(); mathReadout(); notify();
  },listen);
  reset();
  root.dataset.ready='true';
  return {destroy(){ cancel(); events.abort(); root.replaceChildren(); delete root.dataset.ready; }};
}
