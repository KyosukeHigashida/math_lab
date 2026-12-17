import {
  adjacentFaces, emptyBox, expectedVolume, faceSites, faceVertices, interfaceFaces,
  latticeProjection, legalFlip, randomAttempt, randomStream, staircase, volume,
} from './model.js';

const edges = ['x', 'y', 'z'];
const viewScale = Math.sqrt(3);
const center = [258, 232];
const drawing = {
  manual: 380,
  travel: 760,
  minimumBurst: 30,
  historyBins: 18,
  frameGap: 34,
  history: 100,
};
const format = new Intl.NumberFormat('ja-JP');
const seedMax = 2 ** 32 - 1;

function element(name) {
  return document.createElementNS('http://www.w3.org/2000/svg', name);
}

function screen(point, size) {
  const [a, b] = latticeProjection(point);
  const unit = 104 / size;
  return [center[0] + unit * viewScale * a, center[1] + unit * b];
}

function points(vertices, size) {
  return vertices.map(p => screen(p, size).map(c => c.toFixed(3)).join(',')).join(' ');
}

function localOutline(site, size) {
  const vertices = adjacentFaces(site, false).flat();
  const projected = new Map(vertices.map(vertex => {
    const p = screen(vertex, size);
    return [p.map(c => c.toFixed(5)).join(','), p];
  }));
  const middle = screen([site.x + 0.5, site.y + 0.5, site.z + 0.5], size);
  return [...projected.values()]
    .filter(p => Math.hypot(p[0] - middle[0], p[1] - middle[1]) > 0.001)
    .sort((a, b) => Math.atan2(a[1] - middle[1], a[0] - middle[0]) -
      Math.atan2(b[1] - middle[1], b[0] - middle[0]))
    .map(p => p.join(',')).join(' ');
}

function siteLabel({ x, y, z }) {
  return [x + 1, y + 1, z + 1].join('・');
}

export async function mount(root) {
  root.innerHTML = `
    <div class="cg-work" data-palette="mineral">
      <div class="cg-exhibit">
        <svg class="cg-stage" viewBox="0 0 516 468" role="group" tabindex="0"
          aria-label="結晶の菱形。菱形を押すか、矢印で選び Enter で調べる">
          <g data-tiles></g>
          <g class="cg-overlays" aria-hidden="true">
            <polygon data-spot class="cg-spot" visibility="hidden"></polygon>
            <g data-fade></g>
          </g>
        </svg>
        <div class="cg-panel">
          <dl class="cg-measures">
            <div><dt>箱の数</dt><dd data-volume>0</dd></div>
            <div><dt>試行</dt><dd data-trials>0</dd></div>
          </dl>
          <div class="cg-history">
            <p>箱の数の履歴と頻度</p>
            <svg viewBox="0 0 190 84" role="img" aria-label="最近の箱の数とその頻度、平衡分布での平均">
              <path d="M4 4V80H148 M154 4V80" class="cg-axis"></path>
              <g data-histogram></g>
              <line data-mean x1="4" x2="186" class="cg-mean"></line>
              <polyline data-trace class="cg-trace"></polyline>
              <circle data-last r="2.8" class="cg-last"></circle>
            </svg>
            <p class="cg-legend"><span>記録</span><span>平衡平均 <output data-average></output></span></p>
          </div>
        </div>
      </div>

      <div class="cg-console">
        <div class="cg-controls">
          <button type="button" data-propose>一手を観察</button>
          <button type="button" data-play aria-pressed="false">再生</button>
          <label>速さ <select data-speed>
            <option value="slow">観察</option>
            <option value="fast">高速</option>
          </select></label>
          <button type="button" data-reset>初期化</button>
        </div>
        <label class="cg-weight">
          <span>大きな山の重み</span>
          <input data-weight type="range" min="65" max="145" value="100" aria-label="大きな山の重み">
          <output data-weight-display>1.00</output>
        </label>
        <div class="cg-observation" aria-live="polite">
          <p data-event>「一手を観察」で、抽選の結果と山の変化を見比べます。</p>
          <p data-explain></p>
        </div>
        <details class="cg-settings">
          <summary>箱・色・乱数の設定</summary>
          <div>
            <label>一辺 <select data-size><option>4</option><option selected>7</option><option>10</option></select></label>
            <label>初期の形 <select data-shape>
              <option value="steps">階段</option><option value="empty">空</option><option value="full">満杯</option>
            </select></label>
            <label>配色 <select data-palette-select>
              <option value="mineral">Mineral</option>
              <option value="obsidian">Obsidian</option>
              <option value="botanical">Botanical</option>
            </select></label>
            <label>乱数種 <input data-seed type="number" value="12" min="0" max="${seedMax}" step="1" inputmode="numeric"></label>
          </div>
        </details>
      </div>
    </div>`;

  const events = new AbortController();
  const listener = { signal: events.signal };
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  const find = key => root.querySelector(`[data-${key}]`);
  const exhibit = root.firstElementChild;
  const stage = root.querySelector('.cg-stage');
  const observation = root.querySelector('.cg-observation');
  const tiles = find('tiles');
  const spot = find('spot');
  const fade = find('fade');
  const palettes = find('palette-select');
  const play = find('play');
  const bars = Array.from({ length: drawing.historyBins }, (_, index) => {
    const bar = element('rect');
    bar.setAttribute('x', 154);
    bar.setAttribute('y', 80 - (index + 1) * 76 / drawing.historyBins);
    bar.setAttribute('height', 76 / drawing.historyBins - 0.7);
    find('histogram').append(bar);
    return bar;
  });
  let size = 7;
  let q = 1;
  let heights;
  let random;
  let faces;
  let history;
  let trials;
  let painted;
  let focused;
  let proposal;
  let running = false;
  let timer = 0;
  let frame = 0;
  let transition = 0;
  let lastFrame = 0;
  let tileRefs = new Map();

  const write = (node, text) => {
    if (node.textContent !== text) node.textContent = text;
  };
  const describe = (line, detail = '') => {
    write(find('event'), line);
    write(find('explain'), detail);
  };

  function paintHistory() {
    const ceiling = size ** 3;
    const y = n => 80 - 76 * n / ceiling;
    const beginning = history[0].trial;
    const span = Math.max(1, trials - beginning);
    const x = n => 4 + 144 * (n - beginning) / span;
    const counts = new Array(drawing.historyBins).fill(0);
    for (const entry of history) {
      const bin = Math.min(drawing.historyBins - 1, Math.floor(drawing.historyBins * entry.volume / ceiling));
      counts[bin]++;
    }
    const peak = Math.max(...counts);
    bars.forEach((bar, index) => bar.setAttribute('width', 30 * counts[index] / peak));
    const average = expectedVolume(size, q);
    find('mean').setAttribute('y1', y(average));
    find('mean').setAttribute('y2', y(average));
    find('trace').setAttribute('points', history.map(entry => `${x(entry.trial)},${y(entry.volume)}`).join(' '));
    find('last').setAttribute('cx', x(trials));
    find('last').setAttribute('cy', y(history.at(-1).volume));
    write(find('average'), (Math.round(average * 10) / 10).toFixed(1));
  }

  function paintTiles(force = false) {
    if (heights === painted && !force) return;
    faces = interfaceFaces(heights, size);
    if (force) {
      tiles.replaceChildren();
      tileRefs = new Map();
    }
    for (const face of faces) {
      let tile = tileRefs.get(face.id);
      if (!tile) {
        tile = element('polygon');
        tile.dataset.face = face.id;
        tile.dataset.axis = face.axis;
        tiles.append(tile);
        tileRefs.set(face.id, tile);
      }
      tile.setAttribute('points', points(faceVertices(face), size));
    }
    painted = heights;
  }

  function showFocus(id) {
    tileRefs.get(focused)?.removeAttribute('data-focus');
    focused = id;
    tileRefs.get(focused)?.setAttribute('data-focus', 'true');
  }

  function showSpot(site, mood) {
    spot.setAttribute('points', localOutline(site, size));
    spot.setAttribute('visibility', 'visible');
    spot.dataset.mood = mood;
  }

  function updateReadouts() {
    root.dataset.trials = trials;
    root.dataset.volume = volume(heights);
    root.dataset.weight = q.toFixed(2);
    write(find('trials'), format.format(trials));
    write(find('volume'), format.format(volume(heights)));
    paintHistory();
  }

  function record() {
    history.push({ trial: trials, volume: volume(heights) });
    if (history.length > drawing.history) history.shift();
  }

  function clearOverlay() {
    spot.setAttribute('visibility', 'hidden');
    fade.replaceChildren();
  }

  function reveal(animate) {
    if (!proposal) return;
    const move = proposal;
    proposal = null;
    clearTimeout(transition);
    root.dataset.phase = 'settled';
    if (animate && move.accepted) {
      const previousFaces = adjacentFaces(move.site, move.delta < 0);
      for (const [index, vertices] of previousFaces.entries()) {
        const overlay = element('polygon');
        overlay.dataset.axis = edges[index];
        overlay.setAttribute('points', points(vertices, size));
        fade.append(overlay);
      }
      fade.classList.remove('cg-dissolve');
      // Restart the local dissolve at the newest flip.
      void fade.getBoundingClientRect();
      fade.classList.add('cg-dissolve');
    }
    paintTiles();
    updateReadouts();
    const action = move.delta > 0 ? '足す' : '抜く';
    const summary = move.accepted ? `${move.delta > 0 ? '一箱足して' : '一箱抜いて'}、三枚の菱形の並びが変わりました。`
      : move.legal ? `箱を${action}抽選に外れ、山はそのままです。` : 'この場所では箱の積み方を保てません。';
    if (!running) describe(summary, `位置 ${siteLabel(move.site)} ／ 採用 ${(100 * move.acceptance).toFixed(1)}%・抽選 ${(100 * move.roll).toFixed(1)}%`);
    showSpot(move.site, move.accepted ? 'accepted' : 'declined');
  }

  function drawOne() {
    if (proposal) reveal(false);
    delete root.dataset.inspectedFace;
    showFocus(null);
    clearOverlay();
    const move = randomAttempt(heights, size, q, random);
    heights = move.heights;
    trials++;
    record();
    root.dataset.lastAccepted = String(move.accepted);
    proposal = move;
    if (media.matches) {
      reveal(false);
      return;
    }
    root.dataset.phase = 'proposal';
    showSpot(move.site, 'asking');
    if (!running) describe(`位置 ${siteLabel(move.site)} を一か所選びました。`);
    transition = setTimeout(() => reveal(true), drawing.manual);
  }

  function runBurst(now) {
    if (!running) return;
    if (now - lastFrame >= drawing.frameGap) {
      lastFrame = now;
      const batch = Math.max(drawing.minimumBurst, Math.ceil(size ** 3 / 5));
      for (let count = 0; count < batch; count++) {
        heights = randomAttempt(heights, size, q, random).heights;
      }
      trials += batch;
      record();
      paintTiles();
      updateReadouts();
    }
    frame = requestAnimationFrame(runBurst);
  }

  function runSlow() {
    if (!running) return;
    drawOne();
    timer = setTimeout(runSlow, drawing.travel);
  }

  function stop() {
    running = false;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    reveal(false);
    observation.setAttribute('aria-live', 'polite');
    play.setAttribute('aria-pressed', 'false');
    if (root.dataset.running === 'true') describe('試行を止めました。', 'ここから続きを再生できます。');
    root.dataset.running = 'false';
    write(play, '再生');
  }

  function start() {
    running = true;
    delete root.dataset.inspectedFace;
    clearOverlay();
    showFocus(null);
    observation.setAttribute('aria-live', 'off');
    play.setAttribute('aria-pressed', 'true');
    root.dataset.running = 'true';
    write(play, '一時停止');
    describe('試行を続けています。', '箱の数と平衡平均を見比べられます。');
    if (find('speed').value === 'fast') {
      lastFrame = -Infinity;
      frame = requestAnimationFrame(runBurst);
    } else runSlow();
  }

  function reset() {
    stop();
    size = Number(find('size').value);
    const shape = find('shape').value;
    heights = shape === 'steps' ? staircase(size) : emptyBox(size);
    if (shape === 'full') heights.fill(size);
    const seed = Math.max(0, Math.min(seedMax, Math.trunc(Number(find('seed').value) || 0)));
    find('seed').value = seed;
    random = randomStream(seed);
    trials = 0;
    history = [];
    delete root.dataset.inspectedFace;
    focused = null;
    clearOverlay();
    record();
    paintTiles(true);
    updateReadouts();
    root.dataset.phase = 'settled';
    root.dataset.lastAccepted = '';
    describe('「一手を観察」で、抽選の結果と山の変化を見比べます。');
  }

  function inspect(id) {
    stop();
    clearOverlay();
    const face = faces.find(candidate => candidate.id === id);
    if (!face) return;
    showFocus(id);
    const candidates = faceSites(face);
    const [adding, removing] = candidates.map(site => legalFlip(heights, size, site.x, site.y, site.z).legal);
    const relevant = adding ? candidates[0] : removing ? candidates[1] : null;
    root.dataset.inspectedFace = id;
    if (relevant) showSpot(relevant, 'asking');
    describe(adding || removing ? '六角形の中で三枚が組み替わる角です。' : 'ここでは箱を足すことも抜くこともできません。',
      `足す ${adding ? '可' : '不可'} ／ 抜く ${removing ? '可' : '不可'}`);
  }

  find('propose').addEventListener('click', () => {
    stop();
    drawOne();
  }, listener);
  play.addEventListener('click', () => running ? stop() : start(), listener);
  find('reset').addEventListener('click', reset, listener);
  find('size').addEventListener('change', reset, listener);
  find('shape').addEventListener('change', reset, listener);
  find('seed').addEventListener('change', reset, listener);
  palettes.addEventListener('change', () => { exhibit.dataset.palette = palettes.value; }, listener);
  find('speed').addEventListener('change', () => {
    if (running) { stop(); start(); }
  }, listener);
  find('weight').addEventListener('input', event => {
    stop();
    q = Number(event.target.value) / 100;
    write(find('weight-display'), q.toFixed(2));
    history = [];
    record();
    clearOverlay();
    updateReadouts();
    describe('重みを変えました。', '同じ形から、次の試行を始めます。');
  }, listener);

  stage.addEventListener('click', event => {
    const picked = event.target.closest('[data-face]');
    if (picked) inspect(picked.dataset.face);
  }, listener);
  stage.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      inspect(focused ?? faces[0].id);
    } else if (event.key.startsWith('Arrow')) {
      event.preventDefault();
      stop();
      const index = faces.findIndex(face => face.id === focused);
      const offset = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowUp' ? -size : event.key === 'ArrowDown' ? size : 1;
      const next = index === -1 ? 0 : (index + offset + faces.length) % faces.length;
      showFocus(faces[next].id);
    }
  }, listener);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && running) stop();
  }, listener);
  media.addEventListener('change', () => {
    if (media.matches) reveal(false);
  }, listener);

  reset();
  root.dataset.ready = 'true';
  return {
    destroy() {
      events.abort();
      clearTimeout(timer);
      clearTimeout(transition);
      cancelAnimationFrame(frame);
      delete root.dataset.ready;
      root.replaceChildren();
    },
  };
}
