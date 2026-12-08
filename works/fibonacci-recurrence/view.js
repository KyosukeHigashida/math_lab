import { initial, combine, limit } from './model.js';

const green = '#256954';
const clay = '#a84f36';
const sourceX = [57,348];
const sourceY = 70;
const trayX = 57;
const trayY = 202;
const unitFor = ([a,b]) => Math.min(58,226 / (a + b));
const mix = (a,b,t) => a + (b - a) * t;
const clamp = value => Math.max(0, Math.min(1,value));
const ease = t => t * t * (3 - 2 * t);

function rod(x,y,count,unit,color,opacity=1) {
  return `<g transform="translate(${x} ${y})" opacity="${opacity}" pointer-events="none">
    <rect class="fr-rod" width="${count * unit}" height="34" rx="3" fill="${color}"/>
    <path d="${Array.from({length:count-1},(_,i)=>`M${(i+1)*unit} 4v26`).join('')}" stroke="#fff9e9" stroke-opacity=".59" fill="none"/>
  </g>`;
}

export async function mount(root, {math = window.SiteMath} = {}) {
  await math.ready;
  const events = new AbortController(), listen = {signal:events.signal};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let state = initial(), next = null, phase = 'ready', drag = null;
  let frame = 0, elapsed = 0, previous = null, paused = false;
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
      <g data-next hidden tabindex="0" role="button" aria-label="次の二本に移す"><rect x="32" y="190" width="577" height="50" rx="8"/><text x="598" y="233" text-anchor="end">次の二本へ →</text></g>
    </svg>
    <p data-status role="status"></p>
    <p class="fr-history" aria-label="できた棒の長さ"><span data-history></span></p>
    <div class="fr-controls"><button type="button" data-pause hidden>一時停止</button><button type="button" data-reset>最初に戻す</button></div>
    <details><summary>二つの長さのきまり</summary>
      <p>同じ大きさの小片を並べて長さを作っています。いま使った二本のうち、右の一本と、合わせた新しい一本が次の材料です。</p>
      <p data-tex="F_1=F_2=1,\\qquad F_{n+2}=F_n+F_{n+1}"></p>
      <p>図に収めるため表示上の一片の幅を途中で変えます。各段階で同じ大きさの小片を使います。</p>
    </details>`;
  const stage = root.querySelector('.fr-stage');
  const art = stage.querySelector('[data-artwork]');
  const ghost = stage.querySelector('[data-drag-ghost]');
  const sources = [...stage.querySelectorAll('[data-rod]')];
  const nextTarget = stage.querySelector('[data-next]');
  const trayTitle = stage.querySelector('[data-tray-title]');
  const status = root.querySelector('[data-status]');
  const pause = root.querySelector('[data-pause]');
  const history = root.querySelector('[data-history]');

  function paint(t=0) {
    const [a,b] = state.pair;
    const unit = unitFor(state.pair);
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
    for (const [index,node] of sources.entries()) {
      node.querySelector('rect').setAttribute('width', Math.max(58,state.pair[index]*unit+38));
      node.setAttribute('tabindex',waiting && phase === 'ready' ? '0' : '-1');
      node.setAttribute('aria-disabled',String(phase !== 'ready'));
      node.setAttribute('aria-label',`${index ? 'いま' : '一つ前'}の棒、${state.pair[index]}片。Enterで合わせる。`);
    }
  }

  function showPhase() {
    root.dataset.phase = phase;
    root.dataset.terms = state.history.join(',');
    root.dataset.pair = state.pair.join(',');
    history.textContent = state.history.join('　·　');
    nextTarget.toggleAttribute('hidden',phase !== 'sum' || !reduced.matches);
    pause.hidden = reduced.matches || !['joining','sum','shifting'].includes(phase);
    pause.textContent = paused ? '続ける' : '一時停止';
    trayTitle.textContent = phase === 'sum' ? `つながって ${next.pair[1]} 片` : '二つをここで合わせる';
    status.textContent = {
      ready: '下の枠に運ぶと、二つの長さをつなげられます。',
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
  stage.addEventListener('pointerdown', event => {
    const source = event.target.closest('[data-rod]');
    if (!source || phase !== 'ready' || drag || event.button !== 0) return;
    const at = coordinates(event);
    drag = {id:event.pointerId,index:Number(source.dataset.rod),at,moving:false};
    stage.setPointerCapture(event.pointerId);
    event.preventDefault();
  },listen);
  stage.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const at = coordinates(event);
    drag.moving ||= Math.hypot(at.x-drag.at.x,at.y-drag.at.y) > 7;
    if (drag.moving) ghost.innerHTML = rod(at.x,at.y-14,state.pair[drag.index],unitFor(state.pair),drag.index ? clay : green);
  },listen);
  stage.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    const {moving} = drag;
    drag = null;
    ghost.replaceChildren();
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
    if (!['Enter',' '].includes(event.key)) return;
    if (event.target.closest('[data-rod]')) begin();
    else if (event.target === nextTarget && phase === 'sum' && reduced.matches) finish();
    else return;
    event.preventDefault();
  },listen);
  pause.addEventListener('click',setPause,listen);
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
