import { primes, squareMap } from './model.js';

const paint = ['#23715d', '#9a4b35'];
const location = (index, lower, prime) => {
  const columns = Math.min(7, prime);
  const count = index < columns ? columns : prime - columns;
  const x = 320 + (index % columns - (count - 1) / 2) * 80;
  const row = Math.floor(index / columns);
  return [x, (lower ? 262 : 72) + (prime > 7 ? row * 57 : lower ? 21 : 20)];
};

export async function mount(root, {math = window.SiteMath} = {}) {
  await math.ready;
  const events = new AbortController(), listen = {signal: events.signal};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let prime = 7, mapping, selected = null, examined = new Map();
  let frame = 0, animationStart = null, generation = 0;
  root.classList.add('qr-exhibit');
  root.innerHTML = `
    <svg class="qr-stage" viewBox="0 0 640 357" role="group" aria-label="上は二乗する数。下は二乗の余り。矢印キーで点を選び、Enterで調べます。">
      <rect class="qr-origin-field" x="15" y="5" width="610" height="151" rx="11"/>
      <rect class="qr-target-field" x="15" y="195" width="610" height="151" rx="11"/>
      <text class="qr-heading" x="34" y="32">二乗する数</text>
      <text class="qr-heading" x="34" y="224">余りが届く先</text>
      <g data-route-layer aria-hidden="true"></g><g data-points></g><g data-flight aria-hidden="true"></g>
    </svg>
    <p data-feedback role="status">上の数を一つ選ぼう。</p>
    <div class="qr-controls">
      <label>割る数 <select data-prime aria-label="割る数">${primes.map(p => `<option${p === prime ? ' selected' : ''}>${p}</option>`).join('')}</select></label>
      <button type="button" data-reset>最初に戻す</button>
    </div>
    <details><summary>二乗写像と記号の意味</summary>
      <p>割る数は奇素数です。下の点に囲いが二つ付くとき、上の二つの数を足した余りが0になります。0自身には一つだけ、届かない点には×が付きます。</p>
      <p data-tex="x\\longmapsto x^2\\bmod p"></p>
      <p>ルジャンドル記号には、届く元の個数から1を引いた値を使います。0に拡張した値もこの式で表せます。</p>
      <p data-tex="\\left(\\frac{y}{p}\\right)=\\#\\{x\\in\\mathbb F_p:x^2=y\\}-1"></p>
    </details>`;
  const stage = root.querySelector('.qr-stage');
  const points = root.querySelector('[data-points]');
  const routes = root.querySelector('[data-route-layer]');
  const flight = root.querySelector('[data-flight]');
  const feedback = root.querySelector('[data-feedback]');
  const size = root.querySelector('[data-prime]');

  function pointMarkup(lower, index) {
    const [x,y] = location(index,lower,prime);
    return `<g data-role="${lower ? 'target' : 'source'}" data-value="${index}" role="button" tabindex="0"
      aria-pressed="false" aria-label="${lower ? '余り' : '二乗する数'} ${index}" transform="translate(${x} ${y})">
      <circle class="qr-hit" r="28"/><circle class="qr-node" r="20"/>
      <text class="qr-number" y="7">${index}</text><g class="qr-result-mark" transform="translate(26 -18)"></g>
    </g>`;
  }

  function point(role,value) {
    return points.querySelector(`[data-role="${role}"][data-value="${value}"]`);
  }

  function paintPoints(activeSources = selected?.sources ?? []) {
    for (const node of points.children) {
      const value = Number(node.dataset.value);
      const lower = node.dataset.role === 'target';
      const active = lower ? value === selected?.target : activeSources.includes(value);
      node.setAttribute('aria-pressed', String(active));
      if (!lower) {
        node.dataset.order = activeSources.indexOf(value);
        continue;
      }
      const count = examined.get(value);
      const mark = node.querySelector('.qr-result-mark');
      mark.innerHTML = count === 0
        ? '<path d="M-4 -4L4 4M4 -4L-4 4" stroke="#873e30" stroke-width="3"/>'
        : Array.from({length: count ?? 0}, (_, index) =>
          `<circle cx="${10 * index - 6}" cy="0" r="3.8" fill="#23715d"/>`).join('');
      node.setAttribute('aria-label', `余り ${value}${count === undefined ? '' : `、来る数は${count}個`}`);
    }
  }

  function reset() {
    cancelAnimationFrame(frame);
    generation++;
    mapping = squareMap(prime);
    examined = new Map();
    selected = null;
    points.innerHTML = [false, true].map(lower =>
      mapping.images.map((_, index) => pointMarkup(lower,index)).join('')).join('');
    routes.replaceChildren();
    flight.replaceChildren();
    feedback.textContent = '上の数を一つ選ぼう。';
    delete root.dataset.fiber;
    delete root.dataset.target;
    root.dataset.phase = 'idle';
    root.dataset.prime = prime;
  }

  function finish(ticket) {
    if (ticket !== generation) return;
    const {target,sources} = selected;
    examined.set(target, sources.length);
    flight.replaceChildren();
    for (const route of routes.children) route.style.visibility = "";
    paintPoints();
    root.dataset.phase = 'done';
    root.dataset.fiber = sources.length;
    feedback.textContent = sources.length
      ? `${sources.join(' と ')}から ${target} に届いた。${examined.size === 1 ? ' 次は、下の点にも触ってみよう。' : ''}`
      : `${target} へ届く印はありません。`;
  }

  function select(node) {
    cancelAnimationFrame(frame);
    const ticket = ++generation;
    const index = Number(node.dataset.value);
    const fromTop = node.dataset.role === 'source';
    const target = fromTop ? mapping.images[index] : index;
    const sources = [...mapping.fibers[target]];
    if (fromTop && sources[1] === index) sources.reverse();
    selected = {target,sources};
    root.dataset.target = target;
    root.dataset.phase = 'moving';
    delete root.dataset.fiber;
    animationStart = null;
    const staged = fromTop && sources.length > 1 && !reduced.matches;
    paintPoints(staged ? sources.slice(0, 1) : sources);
    const [tx,ty] = location(target,true,prime);
    routes.innerHTML = sources.map((source, order) => {
      const [sx,sy] = location(source,false,prime);
      const bump = sources.length === 1 ? 0 : order ? 25 : -25;
      return `<path d="M${sx} ${sy+21} C${sx+bump} ${sy+64},${tx+bump} ${ty-65},${tx} ${ty-21}"
        fill="none" stroke="${paint[order]}" stroke-width="3.5"${order ? ' stroke-dasharray="6 5"' : ''}/>`;
    }).join('');
    const lines = [...routes.children];
    if (staged) lines[1].style.visibility = 'hidden';
    flight.innerHTML = sources.map((_,order) =>
      `<circle r="7" fill="${paint[order]}" stroke="#fffef4" stroke-width="2"/>`).join('');
    if (reduced.matches || !lines.length) { finish(ticket); return; }
    feedback.textContent = '印が余りへ向かっています。';
    const lengths = lines.map(line => line.getTotalLength());
    const markers = [...flight.children];
    if (staged) markers[1].style.visibility = 'hidden';
    let revealed = !staged;
    const advance = now => {
      if (ticket !== generation) return;
      animationStart ??= now;
      if (!revealed && now - animationStart >= 670) {
        revealed = true;
        paintPoints();
      }
      let allArrived = true;
      lines.forEach((path,order) => {
        const delay = fromTop && order > 0 ? 670 : 0;
        const visible = now - animationStart >= delay;
        path.style.visibility = markers[order].style.visibility = visible ? '' : 'hidden';
        const t = Math.max(0, Math.min(1,(now-animationStart-delay)/450));
        const {x,y} = path.getPointAtLength(lengths[order]*t);
        markers[order].setAttribute('cx', x);
        markers[order].setAttribute('cy', y);
        allArrived &&= t === 1;
      });
      if (allArrived) finish(ticket);
      else frame = requestAnimationFrame(advance);
    };
    frame = requestAnimationFrame(advance);
  }

  stage.addEventListener('click', event => {
    const node = event.target.closest('[data-role]');
    if (node) select(node);
  },listen);
  stage.addEventListener('keydown', event => {
    const node = event.target.closest('[data-role]');
    if (!node) return;
    const {role,value} = node.dataset;
    const index = Number(value);
    if (event.key === 'Enter' || event.key === ' ') select(node);
    else if (['ArrowLeft','ArrowRight'].includes(event.key)) {
      const delta = event.key === 'ArrowLeft' ? -1 : 1;
      point(role,(index+delta+prime)%prime).focus();
    } else if (['ArrowUp','ArrowDown'].includes(event.key)) {
      point(event.key === 'ArrowUp' ? 'source' : 'target', index).focus();
    } else return;
    event.preventDefault();
  },listen);
  size.addEventListener('change', () => { prime = Number(size.value); reset(); },listen);
  root.querySelector('[data-reset]').addEventListener('click', () => { prime = 7; size.value = '7'; reset(); },listen);
  reduced.addEventListener('change', () => {
    if (reduced.matches && root.dataset.phase === 'moving') {
      cancelAnimationFrame(frame);
      finish(generation);
    }
  },listen);
  reset();
  await math.render(root);
  root.dataset.ready = 'true';
  return { destroy() {
    events.abort();
    cancelAnimationFrame(frame);
    generation++;
    root.replaceChildren();
    delete root.dataset.ready;
  }};
}
