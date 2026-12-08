import { initial, centroid, step, spread } from './model.js';

const palette = ['#a34d28', '#1f6d80', '#856619', '#815c87', '#2d7757'];
const xy = (point) => point.map(value => 44 + 432 * value);
const polygon = (points) => points.map(point => xy(point).join(',')).join(' ');
const setPoint = (element, point) => {
  const [x, y] = xy(point);
  element.setAttribute('cx', x);
  element.setAttribute('cy', y);
};

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  const signal = events.signal;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let seed = initial(), current = seed, history = [seed], fraction = 0;
  let ratio = .5, period = 700, playing = false, frame = null, previousTime = null, drag = null;
  root.classList.add('midpoint-loom');
  root.innerHTML = `<svg viewBox="0 0 520 520" aria-label="五角形と各頂点の軌跡">
    <rect width="520" height="520" rx="20" class="loom-paper"/>
    <g data-grid></g>
    <g data-history></g>
    <polygon data-current class="loom-current"/>
    <g data-traces>${palette.map(color => `<polyline style="--vertex:${color}"/>`).join('')}</g>
    <g data-origin>${palette.map((color, index) => `<circle data-vertex="${index}" r="10" tabindex="0" role="button" aria-label="初期頂点${index + 1}。矢印キーで移動" style="--vertex:${color}"/>`).join('')}</g>
    <g data-moving>${palette.map(color => `<circle r="5" style="--vertex:${color}"/>`).join('')}</g>
    <path data-center d="M-11 0H11M0-11V11" class="loom-center"/>
  </svg>
  <p class="loom-state" role="status"></p>
  <div class="loom-controls">
    <button type="button" data-play aria-pressed="false">収束を再生</button>
    <button type="button" data-reset>初期形に戻す</button>
    <label>隣へ寄せる割合 <input name="alpha" aria-label="隣へ寄せる割合" type="range" min="0" max="1" step=".05" value=".5"></label>
    <label>速さ <select name="speed"><option value="1200">ゆっくり</option><option value="700" selected>標準</option><option value="350">速く</option></select></label>
  </div>
  <details><summary>世代を重ねても十字が動かない理由</summary>
    <p>各頂点を同時に、次の頂点へ同じ割合だけ寄せます。太い輪郭は動いている頂点、細い輪郭は反復が確定した位置です。十字は頂点の平均で、面積の重心とは区別します。</p>
    <div data-tex="v_i^{\\prime}=(1-a)v_i+a v_{i+1}" data-display="true"></div>
    <p>更新式をすべての頂点について加えると、世代前後の和は同じです。割合がゼロなら静止し、一なら頂点の巡回置換になります。その間ではどの頂点も同じ平均へ近づきます。</p>
  </details>`;
  const svg = root.querySelector('svg');
  root.querySelector('[data-grid]').innerHTML = Array.from({ length: 9 }, (_, i) => {
    const p = 44 + 54 * i;
    return `<path d="M${p} 44V476 M44 ${p}H476"/>`;
  }).join('');
  const historyGroup = root.querySelector('[data-history]');
  const origins = [...root.querySelectorAll('[data-vertex]')];
  const traces = [...root.querySelector('[data-traces]').children];
  const moving = [...root.querySelector('[data-moving]').children];
  const status = root.querySelector('[role=status]');
  const play = root.querySelector('[data-play]');

  function draw() {
    const target = step(current, ratio);
    const display = current.map((point, i) =>
      point.map((value, axis) => value + fraction * (target[i][axis] - value)));
    root.querySelector('[data-current]').setAttribute('points', polygon(display));
    root.querySelector('[data-center]').setAttribute('transform', `translate(${xy(centroid(seed)).join(' ')})`);
    historyGroup.innerHTML = history.slice(-28).map((points, index, list) =>
      `<polygon points="${polygon(points)}" opacity="${.16 + .52 * (index + 1) / list.length}"/>`).join('');
    origins.forEach((handle, i) => {
      setPoint(handle, seed[i]);
      setPoint(moving[i], display[i]);
      traces[i].setAttribute('points', polygon([...history.slice(-28).map(points => points[i]), display[i]]));
    });
  }

  function announce(message) {
    root.dataset.result = String(history.length - 1);
    root.dataset.playing = String(playing);
    const next = `${history.length - 1} 世代 · ${message}`;
    if (status.textContent !== next) status.textContent = next;
    play.textContent = playing ? '一時停止' : '収束を再生';
    play.setAttribute('aria-pressed', String(playing));
  }

  function stop(message = '十字は頂点の平均位置') {
    playing = false;
    cancelAnimationFrame(frame);
    frame = null;
    previousTime = null;
    announce(message);
  }

  function restart(message) {
    stop();
    current = seed;
    history = [seed];
    fraction = 0;
    draw();
    announce(message);
  }

  function advance(time) {
    if (!playing) return;
    if (previousTime === null) previousTime = time;
    fraction = Math.min(1, fraction + (time - previousTime) / period);
    previousTime = time;
    if (fraction === 1) {
      current = step(current, ratio);
      history.push(current);
      fraction = 0;
      announce('十字は頂点の平均位置');
      if (spread(current) < .000004 || history.length >= 101 || ratio === 0) {
        draw();
        stop(ratio === 0 ? '割合がゼロなので頂点は静止します' : spread(current) < .000004 ? '平均位置に集まりました' : 'ここまでの軌跡を残しました');
        return;
      }
    }
    if (!reducedMotion.matches || fraction === 0) draw();
    frame = requestAnimationFrame(advance);
  }

  function togglePlayback() {
    if (playing) {
      stop('途中で停止。再生するとここから続きます');
      return;
    }
    if (history.length >= 101) restart('初期形から再開します');
    playing = true;
    announce('各頂点が次の頂点へ寄ります');
    frame = requestAnimationFrame(advance);
  }

  function editVertex(index, x, y) {
    seed = seed.map((point, i) => i === index
      ? [x, y].map(value => Math.max(.025, Math.min(.975, value)))
      : point);
    restart('初期形を編集。新しい頂点平均を十字で表示');
  }

  svg.addEventListener('pointerdown', event => {
    const handle = event.target.closest('[data-vertex]');
    if (!handle || event.button !== 0 || drag) return;
    svg.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, vertex: Number(handle.dataset.vertex) };
    stop('初期頂点を動かしています');
  }, { signal });
  svg.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    editVertex(drag.vertex, (point.x - 44) / 432, (point.y - 44) / 432);
  }, { signal });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    svg.addEventListener(event, e => { if (e.pointerId === drag?.id) drag = null; }, { signal });
  }
  svg.addEventListener('keydown', event => {
    const directions = { ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1] };
    const handle = event.target.closest('[data-vertex]');
    const change = directions[event.key];
    if (!handle || !change) return;
    event.preventDefault();
    const index = Number(handle.dataset.vertex);
    editVertex(index, ...seed[index].map((value, axis) => value + change[axis] * (event.shiftKey ? .08 : .02)));
  }, { signal });
  play.addEventListener('click', togglePlayback, { signal });
  root.querySelector('[data-reset]').addEventListener('click', () => {
    seed = initial();
    ratio = .5;
    period = 700;
    root.querySelector('[name=alpha]').value = '.5';
    root.querySelector('[name=speed]').value = '700';
    restart('十字は頂点の平均位置');
  }, { signal });
  root.querySelector('[name=alpha]').addEventListener('input', event => {
    ratio = Number(event.target.value);
    restart(ratio === 1 ? '割合が一なら頂点の位置が巡回します' : '十字は頂点の平均位置');
  }, { signal });
  root.querySelector('[name=speed]').addEventListener('change', event => { period = Number(event.target.value); }, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }, { signal });
  reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) stop(); }, { signal });
  draw();
  announce('十字は頂点の平均位置');
  await math.render(root);
  root.dataset.ready = 'true';
  return { destroy() {
    stop();
    events.abort();
    root.replaceChildren();
    delete root.dataset.ready;
  } };
}
