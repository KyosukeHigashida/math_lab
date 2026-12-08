import { initial, mod, turn, defects, analyze, trace } from './model.js';

const colors = ['#e5b161', '#68a6a2', '#ad95d5'];
const four = [[116, 93], [444, 93], [444, 349], [116, 349]];
const three = [[114, 105], [446, 105], [280, 355]];

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let state = initial(), gauge = false, remove = false, path = [], dragging = false;
  let frame = 0, animation = null, paused = false, speed = 1;
  root.classList.add('glue-loom');
  root.innerHTML = `
    <svg viewBox="0 0 560 440" aria-label="局所領域を結ぶ縫い目。盤を押して回転。盤から盤へなぞって閉路を調べる。">
      <rect width="560" height="440" rx="6" fill="#152638"/>
      <g data-net></g><g data-trace pointer-events="none"></g>
    </svg>
    <p class="glue-status" role="status"></p>
    <p class="glue-route" aria-live="polite"></p>
    <div class="glue-controls">
      <label>地形 <select data-preset><option value="tree">木</option><option value="triangle">三角形</option><option value="double">二つの閉路</option><option value="disconnected">離れた世界</option></select></label>
      <label><input data-gauge type="checkbox">座標だけ付け替える</label>
      <label><input data-remove type="checkbox">縫い目を外す</label>
      <label>探索速度 <select data-speed><option value="1">標準</option><option value="0.5">ゆっくり</option><option value="2">速い</option></select></label>
      <button data-pause type="button" disabled>停止</button>
      <button data-reset type="button">初めに戻す</button>
    </div>
    <p class="glue-help">盤を押すと色が回ります。縫い目の線を押すと要求が変わり、点線を押すと新しくつながります。盤から隣の盤へなぞると、色のずれを持ち運びます。キーボードは Enter で編集、Shift＋Enter で経路に追加、Esc で経路を消去。</p>
    <details><summary>閉路のずれと、貼り合わせの条件</summary>
      <p>盤が局所領域、帯が二領域の重なりに対応します。帯の終点の二色が要求色と実際の色です。このグラフでは三重交差を指定していません。</p>
      <p data-tex="x_v-x_u=t_{uv}\\pmod 3"></p>
      <p>歩いて戻ったときのずれが残るなら、盤をいくら回しても全ての縫い目を同時には合わせられません。独立な閉路をすべて調べる必要があります。ゲージ操作では縫い目と盤の座標を一緒に変更し、ずれの位置と閉路での合計を保ちます。</p>
      <p data-tex="x'_v=x_v+a_v,\\quad t'_{uv}=t_{uv}+a_v-a_u"></p>
      <p data-solutions></p>
    </details>`;
  const svg = root.querySelector('svg');
  const network = root.querySelector('[data-net]');
  const overlay = root.querySelector('[data-trace]');
  const status = root.querySelector('.glue-status');
  const routeLabel = root.querySelector('.glue-route');
  const pause = root.querySelector('[data-pause]');
  const points = () => state.n === 3 ? three : four;
  const findEdge = (u, v) => state.edges.findIndex(([a, b]) => (a === u && b === v) || (a === v && b === u));
  function clearTrace() {
    cancelAnimationFrame(frame);
    animation = null;
    paused = false;
    pause.disabled = true;
    pause.textContent = '停止';
    path = [];
    root.dataset.walk = '0';
    routeLabel.textContent = '';
    overlay.replaceChildren();
  }

  function draw() {
    const focused = document.activeElement?.dataset.key;
    const p = points();
    const bad = defects(state);
    const analysis = analyze(state.n, state.edges);
    const bands = [];
    for (let u = 0; u < p.length; u++) for (let v = u + 1; v < p.length; v++) {
      const index = findEdge(u, v);
      const e = state.edges[index];
      const [from, to, shift] = e ?? [u, v, 0];
      const [x, y] = p[from], [xx, yy] = p[to];
      const length = Math.hypot(xx - x, yy - y);
      const dx = (xx - x) / length, dy = (yy - y) / length;
      const center = state.n === 4 && v - u === 2 ? .40 : .5;
      const mx = x + (xx - x) * center, my = y + (yy - y) * center;
      const stroke = e ? (bad[index] ? '#f29b8d' : '#81c4b4') : '#74879a';
      const attrs = e ? `data-edge="${index}"` : 'data-edge="missing"';
      const d = `M ${x + dx * 53},${y + dy * 53} L ${xx - dx * 53},${yy - dy * 53}`;
      bands.push(`<g ${attrs} data-pair="${u},${v}" data-key="pair-${u}-${v}" tabindex="0" role="button"
        aria-label="盤 ${from + 1} と ${to + 1} の縫い目、${!e ? '未接続。押してつなぐ' : bad[index] ? '不整合' : '整合'}${e ? `、遷移 ${shift} 目盛り` : ''}">
        <path d="${d}" stroke="transparent" stroke-width="40"/>
        <path d="${d}" stroke="${stroke}" stroke-width="${e ? 5 : 2}" stroke-dasharray="${e && !bad[index] ? 'none' : '6 7'}"/>
        ${e ? `<path d="M${xx - dx * 82 - dy * 7},${yy - dy * 82 + dx * 7}L${xx - dx * 70},${yy - dy * 70}L${xx - dx * 82 + dy * 7},${yy - dy * 82 - dx * 7}" fill="none" stroke="${stroke}" stroke-width="3"/>
        <circle cx="${xx - dx * 94 - dy * 12}" cy="${yy - dy * 94 + dx * 12}" r="7" fill="${colors[mod(state.x[from] + shift)]}"/>
        <circle cx="${xx - dx * 94 + dy * 12}" cy="${yy - dy * 94 - dx * 12}" r="7" fill="${colors[state.x[to]]}"/>
        <circle cx="${mx}" cy="${my}" r="12" fill="#152638" stroke="${stroke}"/>
        <text x="${mx}" y="${my + 5}" text-anchor="middle" font-size="14" fill="${stroke}">${bad[index] ? '×' : '✓'}</text>` : ''}</g>`);
    }
    network.innerHTML = bands.join('') + p.map(([x, y], index) => {
      const color = colors[state.x[index]];
      const sectors = colors.map((fill, i) => {
        const theta = (i - state.x[index]) * 2 * Math.PI / 3 - Math.PI / 2;
        return `<circle cx="${Math.cos(theta) * 30}" cy="${Math.sin(theta) * 30}" r="12" fill="${fill}"/>`;
      }).join('');
      return `<g data-node="${index}" data-key="node-${index}" tabindex="0" role="button"
          aria-label="盤 ${index + 1}、色 ${state.x[index]}。Enter で回転、Shift＋Enter で経路に追加"
          transform="translate(${x} ${y})">
        <circle r="50" fill="#21374b" stroke="${color}" stroke-width="3"/>${sectors}
        <path d="M-8-60L0-50L8-60Z" fill="#fff7d9"/>
        <circle r="7" fill="${color}"/>
        <text y="72" text-anchor="middle" fill="#e0eaf1" font-size="16">盤 ${index + 1}</text>
      </g>`;
    }).join('');
    const count = bad.filter(Boolean).length;
    root.dataset.defects = count;
    root.dataset.solutions = analysis.solutions;
    root.dataset.gauge = String(gauge);
    status.textContent = gauge
      ? `座標を付け替え中。ずれのある縫い目は ${count} 本。`
      : count ? `ずれのある縫い目は ${count} 本。盤を回すと隣の縫い目にどう伝わる？`
      : '今ある縫い目はすべて整合。点線をつなぐとどうなる？';
    root.querySelector('[data-solutions]').textContent =
      `独立な閉路は ${analysis.cycles.length} 個。整合する割当は ${analysis.solutions} 通り。`;
    if (focused) root.querySelector(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
  }

  function paintTrace(position, color, complete = false) {
    const p = points();
    const line = path.map(vertex => p[vertex].join(',')).join(' ');
    overlay.innerHTML = `<polyline points="${line}" fill="none" stroke="#f3d58a" stroke-width="6" stroke-linecap="round" opacity=".75"/>`
      + (position ? `<circle cx="${position[0]}" cy="${position[1]}" r="${complete ? 22 : 12}" fill="${colors[color]}" stroke="#fff" stroke-width="3"/>` : '');
  }

  function animate(now) {
    if (!animation || paused) return;
    const { route } = animation;
    if (animation.last !== null) animation.elapsed += Math.min(80, now - animation.last) * speed;
    animation.last = now;
    const phase = motion.matches ? route.steps.length : animation.elapsed / 410;
    const index = Math.floor(phase);
    root.dataset.walk = String(Math.min(index, route.steps.length));
    const total = route.steps[index - 1]?.total ?? 0;
    if (index >= route.steps.length) {
      paintTrace(points()[path.at(-1)], total, true);
      routeLabel.textContent = route.closed
        ? `出発点に帰りました。${total ? `${total} 目盛りのずれが残りました。` : 'ずれはありません。'}`
        : `終点まで運んだずれは ${total} 目盛り。`;
      animation = null;
      pause.disabled = true;
      return;
    }
    const { from, to } = route.steps[index];
    const a = points()[from], b = points()[to], fraction = phase - index;
    paintTrace(a.map((value, i) => value + (b[i] - value) * fraction), total);
    if (index !== animation.step) {
      animation.step = index;
      routeLabel.textContent = `${index} 本通過。ここまで ${total} 目盛り。`;
    }
    frame = requestAnimationFrame(animate);
  }

  function addVertex(index) {
    const last = path.at(-1);
    if (last === index || (last !== undefined && findEdge(last, index) === -1)) return;
    path.push(index);
    paintTrace(points()[index], 0);
    if (path.length >= 4 && path[0] === index) playTrace();
  }

  function playTrace() {
    const route = trace(state.edges, path);
    if (!route?.steps.length || animation) return;
    animation = { route, last: null, elapsed: 0, step: -1 };
    pause.disabled = false;
    if (motion.matches) animate(0);
    else frame = requestAnimationFrame(animate);
  }

  function edit(target) {
    clearTrace();
    if (target.hasAttribute('data-node')) state = turn(state, Number(target.dataset.node), gauge);
    else {
      const [u, v] = target.dataset.pair.split(',').map(Number);
      const index = findEdge(u, v);
      if (index < 0) state.edges.push([u, v, 0]);
      else if (remove) state.edges.splice(index, 1);
      else state.edges[index][2] = mod(state.edges[index][2] + 1);
    }
    draw();
  }

  const on = (target, event, handler) => target.addEventListener(event, handler, { signal: events.signal });
  let pressed;
  on(svg, 'pointerdown', event => {
    const node = event.target.closest('[data-node]');
    if (!node || !event.isPrimary || event.button !== 0) return;
    clearTrace();
    pressed = node;
    dragging = true;
    svg.setPointerCapture(event.pointerId);
    addVertex(Number(node.dataset.node));
  });
  on(svg, 'pointermove', event => {
    if (!dragging || animation || !event.isPrimary) return;
    const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-node]');
    if (hit && svg.contains(hit) && !(path.length >= 4 && path[0] === path.at(-1))) addVertex(Number(hit.dataset.node));
  });
  on(svg, 'pointerup', event => {
    if (!dragging || !event.isPrimary) return;
    dragging = false;
    if (path.length === 1) edit(pressed);
    else if (!animation && path[0] !== path.at(-1)) playTrace();
    pressed = null;
  });
  on(svg, 'pointercancel', () => { dragging = false; pressed = null; clearTrace(); });
  on(svg, 'click', event => {
    const band = event.target.closest('[data-pair]');
    if (band) edit(band);
  });
  on(svg, 'keydown', event => {
    const target = event.target.closest('[data-node],[data-pair]');
    if (event.key === 'Escape') { clearTrace(); return; }
    if (!target || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    if (event.shiftKey && target.hasAttribute('data-node')) {
      if (animation || (path.length >= 4 && path[0] === path.at(-1))) clearTrace();
      addVertex(Number(target.dataset.node));
    } else edit(target);
  });
  on(root.querySelector('[data-preset]'), 'change', event => { clearTrace(); state = initial(event.target.value); draw(); });
  on(root.querySelector('[data-gauge]'), 'change', event => { gauge = event.target.checked; draw(); });
  on(root.querySelector('[data-remove]'), 'change', event => { remove = event.target.checked; });
  on(root.querySelector('[data-reset]'), 'click', () => {
    clearTrace();
    state = initial();
    gauge = remove = false;
    root.querySelector('[data-preset]').value = 'tree';
    root.querySelector('[data-gauge]').checked = false;
    root.querySelector('[data-remove]').checked = false;
    draw();
  });
  function togglePause() {
    if (!animation) return;
    paused = !paused;
    pause.textContent = paused ? '再開' : '停止';
    if (paused) cancelAnimationFrame(frame);
    else { animation.last = null; frame = requestAnimationFrame(animate); }
  }
  on(pause, 'click', togglePause);
  on(root.querySelector('[data-speed]'), 'change', event => { speed = Number(event.target.value); });
  on(document, 'visibilitychange', () => { if (document.hidden && animation && !paused) togglePause(); });
  on(motion, 'change', () => { if (motion.matches && animation && !paused) animate(0); });
  draw();
  await math.render(root);
  root.dataset.ready = 'true';
  return { destroy() { cancelAnimationFrame(frame); events.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
