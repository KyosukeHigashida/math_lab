import { initial, combine, limit, seedMin, seedMax } from './model.js';

const green = '#256954';
const clay = '#a84f36';
const sourceX = [57,348];
const sourceY = 70;
const trayX = 57;
const trayY = 202;
const unitFor = ([a,b]) => Math.min(58,226 / (a + b));
const seedUnit = 32;
const mix = (a,b,t) => a + (b - a) * t;
const clamp = value => Math.max(0, Math.min(1,value));
const ease = t => t * t * (3 - 2 * t);

function rod(x,y,count,unit,color,opacity=1) {
  // Group long rods when a single piece becomes too narrow to separate on screen.
  const step = unit < 8 ? 5 : 1;
  return `<g transform="translate(${x} ${y})" opacity="${opacity}" pointer-events="none">
    <rect class="fr-rod" width="${count * unit}" height="34" rx="3" fill="${color}"/>
    <path d="${Array.from({length:Math.floor((count-1)/step)},(_,i)=>`M${(i+1)*step*unit} 4v26`).join('')}" stroke="#fff9e9" stroke-opacity=".68" fill="none"/>
  </g>`;
}

export async function mount(root, {math = window.SiteMath} = {}) {
  await math.ready;
  const events = new AbortController(), listen = {signal:events.signal};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let state = initial(), next = null, phase = 'ready', drag = null;
  let frame = 0, elapsed = 0, previous = null, paused = false;
  let pinned = null;
  const unstarted = () => state.history.length === 2;
  const displayUnit = () => unstarted() ? seedUnit : unitFor(state.pair);
  root.classList.add('fr-exhibit');
  root.innerHTML = `
    <svg class="fr-stage" viewBox="0 0 642 267" role="group" aria-label="二本の棒と受け皿。棒をつかんで下へ運ぶか、Enterで合わせます。">
      <rect class="fr-source-field" x="16" y="12" width="610" height="105" rx="12"/>
      <text class="fr-caption" x="57" y="48">一つ前</text><text class="fr-caption" x="348" y="48">いま</text>
      <rect class="fr-tray" x="29" y="154" width="584" height="95" rx="11"/>
      <text class="fr-caption" data-tray-title x="57" y="183">二つをここで合わせる</text>
      <g data-artwork aria-hidden="true"></g><g data-drag-ghost aria-hidden="true"></g>
      <g data-rod="0" tabindex="0" role="button"><rect x="38" y="56" height="58" rx="9"/></g>
      <g data-rod="1" tabindex="0" role="button"><rect x="329" y="56" height="58" rx="9"/></g>
      ${[0,1].map(index=>`<g data-seed="${index}" role="slider" tabindex="0" aria-label="${index ? '右' : '左'}の初めの長さ" aria-valuemin="${seedMin}" aria-valuemax="${seedMax}">
        <rect class="fr-grip-hit" x="0" y="-9" width="46" height="52" rx="9"/>
        <rect class="fr-grip" x="1" y="1" width="19" height="32" rx="4"/>
        <path class="fr-grip-ticks" d="M4 17h12m-9 -4-4 4 4 4m6 -8 4 4-4 4"/>
      </g>`).join('')}
      <g data-counts aria-hidden="true"></g>
      <g data-next hidden tabindex="0" role="button" aria-label="次の二本に移す"><rect x="32" y="190" width="577" height="50" rx="8"/><text x="598" y="233" text-anchor="end">次の二本へ →</text></g>
    </svg>
    <p data-status role="status"></p>
    <div class="fr-history" aria-label="棒の長さの記録"><p><span>今回</span> <output data-history></output></p>
      <p data-reference hidden><span>残した列</span> <output data-pinned></output></p>
    </div>
    <div class="fr-controls">
      <button type="button" data-pause hidden>一時停止</button><button type="button" data-reset>最初に戻す</button>
      <button type="button" data-pin hidden>この列を残す</button><button type="button" data-unpin hidden>残した列を消す</button>
    </div>
    <p class="fr-related" data-related hidden>同じ「直前の二つ」が別の形で現れる。<a href="../fibonacci-tilings/">一列をタイルで埋める</a> · <a href="../fibonacci-square-sum/">正方形で長方形を育てる</a></p>
    <details><summary>二つの長さのきまり</summary>
      <p>同じ大きさの小片を並べて長さを作っています。いま使った二本のうち、右の一本と、合わせた新しい一本が次の材料です。</p>
      <p data-tex="F_1=F_2=1,\\qquad F_{n+2}=F_n+F_{n+1}"></p>
      <p>初めの二本を変えても、「右の棒と和が次の二本になる」という操作は同じです。上の式の初めの二本は、両方に1を選んだ場合です。長い棒は5片ごとの目盛りを表示します。</p>
    </details>`;
  const stage = root.querySelector('.fr-stage');
  const art = stage.querySelector('[data-artwork]');
  const ghost = stage.querySelector('[data-drag-ghost]');
  const sources = [...stage.querySelectorAll('[data-rod]')];
  const seeds = [...stage.querySelectorAll('[data-seed]')];
  const counts = stage.querySelector('[data-counts]');
  const nextTarget = stage.querySelector('[data-next]');
  const trayTitle = stage.querySelector('[data-tray-title]');
  const status = root.querySelector('[data-status]');
  const pause = root.querySelector('[data-pause]');
  const history = root.querySelector('[data-history]');
  const pin = root.querySelector('[data-pin]');
  const unpin = root.querySelector('[data-unpin]');

  function paint(t=0) {
    const [a,b] = state.pair;
    const unit = displayUnit();
    const waiting = phase === 'ready' || phase === 'limit';
    const originals = rod(sourceX[0],sourceY,a,unit,green,waiting?1:.32) +
      rod(sourceX[1],sourceY,b,unit,clay,waiting?1:.32);
    let image = originals;
    if (phase === 'joining' || phase === 'sum') {
      const u = phase === 'sum' ? 1 : ease(clamp(t * 2));
      const v = phase === 'sum' ? 1 : ease(clamp(t * 2 - 1));
      image += rod(mix(sourceX[0],trayX,u),mix(sourceY,trayY,u),a,unit,green) +
        rod(mix(sourceX[1],trayX+a*unit,v),mix(sourceY,trayY,v),b,unit,clay);
    } else if (phase === 'shifting') {
      const u = ease(t), width = mix(unit,unitFor(next.pair),u);
      const x = mix(trayX,sourceX[1],u), y = mix(trayY,sourceY,u);
      image = rod(sourceX[0],sourceY,a,unit,green,.32*(1-u)) +
        rod(mix(sourceX[1], sourceX[0], u),sourceY,b,width,u < .97 ? clay : green) +
        rod(x,y,a,width,green) + rod(x+a*width,y,b,width,clay);
    }
    art.innerHTML = image;
    const editable = phase === 'ready' && unstarted();
    for (const [index,grip] of seeds.entries()) {
      grip.toggleAttribute('hidden',!editable);
      grip.setAttribute('aria-valuenow', state.pair[index]);
      grip.setAttribute('transform',`translate(${sourceX[index]+state.pair[index]*unit} ${sourceY})`);
    }
    counts.innerHTML = waiting ? state.pair.map((count,index)=>
      `<text class="fr-rod-count" x="${sourceX[index]+count*unit+(editable?36:12)}" y="${sourceY+25}">${count}</text>`).join('') : '';
    for (const [index,node] of sources.entries()) {
      node.querySelector('rect').setAttribute('width', Math.max(32,state.pair[index]*unit+5));
      node.setAttribute('tabindex',waiting && phase === 'ready' ? '0' : '-1');
      node.setAttribute('aria-disabled',String(phase !== 'ready'));
      node.setAttribute('aria-label',`${index ? 'いま' : '一つ前'}の棒、${state.pair[index]}片。Enterで合わせる。`);
    }
  }

  function showPhase() {
    root.dataset.phase = phase;
    root.dataset.terms = state.history.join(',');
    root.dataset.pair = state.pair.join(',');
    root.dataset.grouped = String(displayUnit()<8);
    history.textContent = state.history.join('　·　');
    root.querySelector('[data-reference]').hidden = !pinned;
    root.querySelector('[data-pinned]').textContent = pinned?.join('　·　') ?? '';
    pin.hidden = unstarted() || !['ready','limit'].includes(phase);
    unpin.hidden = !pinned;
    root.querySelector('[data-related]').hidden = state.history.length < 4;
    nextTarget.toggleAttribute('hidden',phase !== 'sum' || !reduced.matches);
    pause.hidden = reduced.matches || !['joining','sum','shifting'].includes(phase);
    pause.textContent = paused ? '続ける' : '一時停止';
    trayTitle.textContent = phase === 'sum' ? `つながって ${next.pair[1]} 片` : '二つをここで合わせる';
    status.textContent = {
      ready: unstarted() ? '棒の右端を引いて長さを変えるか、棒を下へ運ぼう。'
        : displayUnit()<8 ? '太い目盛りは五片ずつ。右の数で棒全体の長さを確かめられます。'
        : '右の棒と、今度できる棒が次の二本になります。',
      joining: 'それぞれの棒を受け皿まで運んでいます。',
      sum: '前の右の棒と、いま合わせた棒が次の二本になります。',
      shifting: '次の二本を並べています。',
      limit: `この展示では ${limit} 番目まで。最初に戻すともう一度試せます。`
    }[phase];
    paint();
  }

  function finish() {
    state = next;
    next = null;
    const focusNext = document.activeElement === nextTarget || sources.includes(document.activeElement);
    phase = combine(state) ? 'ready' : 'limit';
    showPhase();
    if (focusNext) (phase === 'ready' ? sources[0] : root.querySelector('[data-reset]')).focus({preventScroll:true});
  }

  function animate(now) {
    if (paused || !next) return;
    if (previous !== null) elapsed += Math.min(now - previous,54);
    previous = now;
    const duration = phase === 'joining' ? 700 : phase === 'sum' ? 750 : 490;
    if (elapsed >= duration) {
      elapsed = 0;
      if (phase === 'shifting') { finish(); return; }
      phase = phase === 'joining' ? 'sum' : 'shifting';
      showPhase();
    } else if (phase !== 'sum') paint(elapsed / duration);
    frame = requestAnimationFrame(animate);
  }

  function begin() {
    if (phase !== 'ready') return;
    next = combine(state);
    if (!next) return;
    phase = reduced.matches ? 'sum' : 'joining';
    elapsed = 0;
    previous = null;
    paused = false;
    showPhase();
    if (reduced.matches) {
      if (sources.includes(document.activeElement)) nextTarget.focus({preventScroll:true});
    } else frame = requestAnimationFrame(animate);
  }

  function reset() {
    cancelAnimationFrame(frame);
    drag = null;
    ghost.replaceChildren();
    next = null;
    paused = false;
    phase = 'ready';
    state = initial();
    showPhase();
  }

  function setPause() {
    if (!next || reduced.matches) return;
    paused = !paused;
    cancelAnimationFrame(frame);
    previous = null;
    pause.textContent = paused ? '続ける' : '一時停止';
    if (!paused) frame = requestAnimationFrame(animate);
  }

  const coordinates = event => new DOMPoint(event.clientX,event.clientY).matrixTransform(stage.getScreenCTM().inverse());
  function editSeed(index,value) {
    const size = Math.max(seedMin,Math.min(seedMax,value));
    if (!unstarted() || phase !== 'ready' || state.pair[index] === size) return;
    const pair = [...state.pair];
    pair[index] = size;
    state = initial(...pair);
    showPhase();
  }
  stage.addEventListener('pointerdown', event => {
    const seed = event.target.closest('[data-seed]');
    const source = event.target.closest('[data-rod]');
    if ((!seed && !source) || phase !== 'ready' || drag || !event.isPrimary || event.button !== 0) return;
    const at = coordinates(event);
    const index = Number(seed?.dataset.seed ?? source.dataset.rod);
    drag = {id:event.pointerId,index,seed:Boolean(seed),size:state.pair[index],at,moving:false};
    stage.setPointerCapture(event.pointerId);
    event.preventDefault();
  },listen);
  stage.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const at = coordinates(event);
    if (drag.seed) {
      editSeed(drag.index,drag.size+Math.round((at.x-drag.at.x)/seedUnit));
      return;
    }
    drag.moving ||= Math.hypot(at.x-drag.at.x,at.y-drag.at.y) > 7;
    if (drag.moving) ghost.innerHTML = rod(at.x,at.y-14,state.pair[drag.index],displayUnit(),drag.index ? clay : green);
  },listen);
  stage.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    const {moving,seed} = drag;
    drag = null;
    ghost.replaceChildren();
    if (seed) return;
    const at = coordinates(event);
    if (!moving || (at.x >= 29 && at.x <= 613 && at.y >= 145 && at.y <= 260)) begin();
  },listen);
  stage.addEventListener('pointercancel', event => {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    ghost.replaceChildren();
  },listen);
  nextTarget.addEventListener('click', () => { if (phase === 'sum' && reduced.matches) finish(); },listen);
  stage.addEventListener('keydown', event => {
    const seed = event.target.closest('[data-seed]');
    if (seed) {
      const index = Number(seed.dataset.seed), current = state.pair[index];
      const step = {ArrowLeft:current-1,ArrowDown:current-1,ArrowRight:current+1,ArrowUp:current+1,Home:seedMin,End:seedMax}[event.key];
      if (step === undefined) return;
      event.preventDefault();
      editSeed(index,step);
      return;
    }
    if (!['Enter',' '].includes(event.key)) return;
    if (event.target.closest('[data-rod]')) begin();
    else if (event.target === nextTarget && phase === 'sum' && reduced.matches) finish();
    else return;
    event.preventDefault();
  },listen);
  pause.addEventListener('click',setPause,listen);
  pin.addEventListener('click',()=>{ pinned=[...state.history]; showPhase(); },listen);
  unpin.addEventListener('click',()=>{ pinned=null; showPhase(); },listen);
  document.addEventListener('visibilitychange', () => { if (document.hidden && !paused) setPause(); },listen);
  reduced.addEventListener('change', () => {
    if (!next) return;
    cancelAnimationFrame(frame);
    if (reduced.matches) {
      phase = 'sum';
      showPhase();
    } else {
      paused = false;
      previous = null;
      elapsed = 0;
      showPhase();
      frame = requestAnimationFrame(animate);
    }
  },listen);
  root.querySelector('[data-reset]').addEventListener('click',reset,listen);
  reset();
  await math.render(root);
  root.dataset.ready = 'true';
  return { destroy() {
    events.abort();
    cancelAnimationFrame(frame);
    root.replaceChildren();
    delete root.dataset.ready;
  }};
}
