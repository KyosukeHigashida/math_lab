import { construction, initial, interpolate, parts, points } from './model.js';

const stages = [
  ['原画', '好きな丸を上下に動かして、左右で高さの違う曲線を作ろう。'],
  ['左右の鏡', '同じ高さを保ち、縦の軸をはさんで点が反対側へ移る。'],
  ['偶のかたち', '同じ横位置の二点を結び、その中点をとる。左右で高さがそろう。'],
  ['原点をはさんで', '中心をはさんで、横の位置と高さの符号がともに反対になる。'],
  ['奇のかたち', '同じ横位置で中点をとる。片側が上がると反対側は下がる。'],
  ['もう一度、原画へ', '奇の曲線を、各位置で偶の高さだけずらす。元の曲線に重なる。'],
];
const next = ['左右に映す', '二点の中点をとる', '原点に映す', '二点の中点をとる', '二つの成分を足す', '最初からたどる'];
const X = x => 320 + 90*x;
const Y = y => 164 - 55*y;
const xs = Array.from({ length: 145 }, (_, i) => -3 + 6*i/144);
const curve = path => xs.map((x, i) => {
  const [a, b] = path(x);
  return `${i ? 'L' : 'M'}${X(a).toFixed(2)},${Y(b).toFixed(2)}`;
}).join('');
const xy = (x,y) => `translate(${X(x)},${Y(y)})`;
const clip = y => Math.max(-2.25, Math.min(2.25, y));

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const listeners = new AbortController();
  const { signal } = listeners;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let values = [...initial], probe = 1, pointer = null, step = 0, progress = 1, frame = 0;
  const grid = xs.filter( (_, i) => i % 24 === 0).map(x => `<path d="M${X(x)} 25V303"/>`).join('')
    + [-2,-1,1,2].map(y => `<path d="M48 ${Y(y)}H592"/>`).join('');
  root.innerHTML = `<section class="eo">
    <figure class="eo-board" data-work-surface="点配置と分割の盤">
      <div class="eo-stage-name"><span data-title></span><span class="eo-index" data-index></span></div>
      <svg viewBox="0 0 640 329" preserveAspectRatio="none" tabindex="0" role="group" aria-label="編集できる関数の曲線。色付きの丸は上下に動かせます。">
        <g class="eo-grid">${grid}</g>
        <path class="eo-axis" d="M48 164H592 M320 25V303"/>
        <g data-tex="x" data-x="603" data-y="170" data-size="23"></g>
        <g data-tex="0" data-x="331" data-y="188" data-size="20"></g>
        <path data-trace-even class="eo-even eo-result"/>
        <path data-trace-odd class="eo-odd eo-result"/>
        <path data-source class="eo-source"/>
        <path data-pair class="eo-pair"/>
        <path data-moving class="eo-moving"/>
        <path data-guide-left class="eo-guide"/>
        <path data-guide-right class="eo-guide"/>
        <path data-segment class="eo-segment"/>
        <g data-mirror-pair class="eo-mirror-pair" aria-hidden="true">
          <path/><rect x="-5" y="-5" width="10" height="10"/><rect x="-5" y="-5" width="10" height="10"/>
        </g>
        <g data-probe-points class="eo-probe">
          <g data-sample><circle r="6"/></g><g data-moved><circle r="7"/></g><g data-goal><circle r="6"/></g>
        </g>
        <g class="eo-handles">${points.map((x,i) => `<g data-handle="${i}" tabindex="0" role="slider" aria-valuemin="-2.25" aria-valuemax="2.25" aria-orientation="vertical" aria-label="横位置 ${x} の高さ">
          <circle class="eo-hit" r="20"/><circle class="eo-knob" r="9"/><circle class="eo-knob-core" r="3"/>
        </g>`).join('')}</g>
      </svg>
      <figcaption><p data-status role="status"></p></figcaption>
    </figure>
    <div class="eo-toolbar"><button type="button" data-next></button><button type="button" data-reset>原画を戻す</button></div>
    <ul class="eo-legend" aria-label="曲線の凡例">
      <li><i class="eo-original-key"></i>原画</li>
      <li data-key="pair" hidden><i class="eo-pair-key"></i><span data-pair-name>映した曲線</span></li>
      <li data-key="even" hidden><i class="eo-even-key"></i>偶の成分</li>
      <li data-key="odd" hidden><i class="eo-odd-key"></i>奇の成分</li>
    </ul>
    <p class="eo-hint">丸にフォーカスして上下キーで高さを変えられます。曲線の近くを押すと、追いかける位置が変わります。</p>

  </section>`;
  const find = selector => root.querySelector(selector);
  const graph = find('svg'), advance = find('[data-next]'), status = find('[data-status]');
  const source = find('[data-source]'), reflected = find('[data-pair]'), moving = find('[data-moving]');
  const even = find('[data-trace-even]'), odd = find('[data-trace-odd]');
  const handles = [...root.querySelectorAll('[data-handle]')];
  const guide = find('[data-segment]'), sample = find('[data-sample]'), moved = find('[data-moved]'), goal = find('[data-goal]');
  const guideLeft = find('[data-guide-left]'), guideRight = find('[data-guide-right]');

  const mirrorPair = find('[data-mirror-pair]');

  function redraw() {
    source.setAttribute('d', curve(x => [x, interpolate(values, x)]));
    source.classList.toggle('eo-muted', step > 0);
    even.toggleAttribute('hidden', step < 2 || (step === 2 && progress < 1));
    odd.toggleAttribute('hidden', step < 4 || (step === 4 && progress < 1));
    if (step >= 2) even.setAttribute('d', curve(x => [x, parts(values,x).even]));
    if (step >= 4) odd.setAttribute('d', curve(x => [x, parts(values,x).odd]));
    reflected.toggleAttribute('hidden', ![2,4].includes(step));
    if ([2,4].includes(step)) reflected.setAttribute('d', curve(x => [x, parts(values,x)[step === 2 ? 'mirror' : 'inverted']]));
    moving.toggleAttribute('hidden', step === 0);
    if (step) {
      moving.setAttribute('d', curve(x => construction(values, step, progress, x)));
      moving.setAttribute('class', [1,3].includes(step) ? 'eo-moving eo-pair' : step === 2 ? 'eo-moving eo-even' : step === 4 ? 'eo-moving eo-odd' : 'eo-moving eo-sum');
    }
    handles.forEach((node,i) => {
      node.setAttribute('transform', xy(points[i],values[i]));
      node.setAttribute('aria-valuenow', values[i].toFixed(2));
      node.classList.toggle('eo-active', Math.abs(probe-points[i]) < .02);
    });
    const sampleParts = parts(values,probe);
    const [px,py] = construction(values,step,progress,probe);
    guideLeft.setAttribute('d', `M${X(probe)} 28V301`);
    guideRight.setAttribute('d', step === 5 ? '' : `M${X(-probe)} 28V301`);
    sample.setAttribute('transform', xy(probe, step === 5 ? sampleParts.odd : sampleParts.original));
    moved.setAttribute('transform', xy(px,py));
    moved.toggleAttribute('hidden', step===0);
    goal.toggleAttribute('hidden', ![2,4,5].includes(step));
    const y2 = step === 2 ? sampleParts.mirror : step === 4 ? sampleParts.inverted : sampleParts.original;
    const y1 = step === 5 ? sampleParts.odd : sampleParts.original;
    goal.setAttribute('transform', xy(probe,y2));
    mirrorPair.toggleAttribute('hidden', ![1, 2].includes(step));
    if ([1, 2].includes(step)) {
      const [connector, origin, image] = mirrorPair.children;
      // At the midpoint step, the image at x comes from the original point at −x.
      const height = sampleParts.mirror;
      const imageX = step === 1 ? -px : probe;
      origin.setAttribute('transform', xy(-probe, height));
      image.setAttribute('transform', xy(imageX, height));
      connector.setAttribute('d', `M${X(-probe)} ${Y(height)}H${X(imageX)}`);
    }
    guide.setAttribute('d', [2,4,5].includes(step)
      ? `M${X(probe)} ${Y(y1)}V${Y(y2)}` : step === 1
        ? `M${X(probe)} ${Y(sampleParts.original)}H${X(-probe)}` : step === 3
          ? `M${X(probe)} ${Y(sampleParts.original)}L${X(-probe)} ${Y(-sampleParts.original)}` : '');
  }

  function describe() {
    find('[data-title]').textContent = stages[step][0];
    find('[data-index]').textContent = `${step + 1} / ${stages.length}`;
    status.textContent = stages[step][1];
    advance.textContent = next[step];
    find('[data-key=pair]').hidden = ![1,2,3,4].includes(step);
    find('[data-pair-name]').textContent = step < 3 ? '縦軸での鏡映' : '原点反転';
    find('[data-key=even]').hidden = step < 2;
    find('[data-key=odd]').hidden = step < 4;
    root.dataset.stage = String(step);
  }
  function setStep(index) {
    cancelAnimationFrame(frame); frame = 0;
    step = index; progress = index && !reduced.matches ? 0 : 1;
    root.dataset.animating = String(progress < 1);
    describe(); redraw();
    if (progress === 1) return;
    const start = performance.now();
    const tick = now => {
      const phase = Math.min(1, Math.max(0,(now-start)/820));
      progress = phase*phase*(3-2*phase);
      redraw();
      if (phase < 1) frame = requestAnimationFrame(tick);
      else { frame = 0; root.dataset.animating = 'false'; }
    };
    frame = requestAnimationFrame(tick);
  }
  function setProbe(x) { probe = Math.max(-3,Math.min(3,x)); redraw(); }
  function edit(i, height) {
    values[i] = clip(height);
    setProbe(points[i]);
  }
  function local(event) {
    return new DOMPoint(event.clientX,event.clientY).matrixTransform(graph.getScreenCTM().inverse());
  }
  function handleAt(event) {
    const matrix = graph.getScreenCTM();
    if (!matrix) return -1;
    const radius = Number(getComputedStyle(root).getPropertyValue('--art-handle-hit-radius')) || 22;
    let nearest = -1, distance = radius;
    for (let i = 0; i < points.length; i++) {
      const center = new DOMPoint(X(points[i]), Y(values[i])).matrixTransform(matrix);
      const gap = Math.hypot(center.x - event.clientX, center.y - event.clientY);
      if (gap < distance) { nearest = i; distance = gap; }
    }
    return nearest;
  }
  graph.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer) return;
    const index = handleAt(event);
    if (index < 0) { setProbe((local(event).x - 320)/90); return; }
    pointer = { id:event.pointerId, index };
    graph.setPointerCapture(event.pointerId);
    handles[index].dataset.grabbed = 'true';
    handles[index].focus({ preventScroll: true });
    setProbe(points[index]);
  }, { signal });
  graph.addEventListener('pointermove', event => {
    if (event.pointerId === pointer?.id) edit(pointer.index,(164-local(event).y)/55);
  }, { signal });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    graph.addEventListener(type,event => {
      if (pointer?.id !== event.pointerId) return;
      delete handles[pointer.index].dataset.grabbed;
      pointer = null;
    },{signal});
  }
  graph.addEventListener('focusin',event => {
    if (event.target.hasAttribute('data-handle')) setProbe(points[Number(event.target.dataset.handle)]);
  },{signal});
  graph.addEventListener('keydown',event => {
    const handle = event.target.closest('[data-handle]');
    if (handle && ['ArrowUp','ArrowDown'].includes(event.key)) {
      const i = Number(handle.dataset.handle);
      edit(i, values[i]+(event.key==='ArrowUp'?1:-1)*(event.shiftKey ? .25 : .1));
    } else if (['ArrowLeft','ArrowRight'].includes(event.key)) {
      setProbe(probe+(event.key==='ArrowLeft'?-.25:.25));
    } else return;
    event.preventDefault();
  }, { signal });
  advance.addEventListener('click', () => setStep((step+1)%stages.length),{signal});
  find('[data-reset]').addEventListener('click', () => { values=[...initial]; probe=1; setStep(0); },{signal});
  reduced.addEventListener('change',() => {
    if (!reduced.matches || !frame) return;
    cancelAnimationFrame(frame); frame=0; progress=1; root.dataset.animating='false'; redraw();
  },{signal});
  setStep(0);
  await math.render(root);
  root.dataset.ready = 'true';
  return { destroy() { cancelAnimationFrame(frame); listeners.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
