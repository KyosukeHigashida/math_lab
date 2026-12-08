import { FIELD_SIZE as N, brushCells, energy, random, seedField, updateBoth } from './model.js';

const paintRadius = 4;
const ink = [18, 70, 67];
const light = [245, 231, 206];
const markInk = [124, 187, 174];
const markLight = [227, 159, 101];
const defaults = [1.5, 3.8];

const field = index => `
  <figure class="spin-field">
    <label class="spin-temperature">
      <span>${index === 0 ? '左の温度' : '右の温度'} <output>${defaults[index].toFixed(1)}</output></span>
      <input type="range" name="temp-${index}" min="0" max="5" step="0.1" value="${defaults[index]}" aria-label="${index === 0 ? '左の温度' : '右の温度'}">
    </label>
    <div class="spin-surface">
      <canvas width="${N}" height="${N}" tabindex="0" role="application"
        aria-label="${index === 0 ? '左' : '右'}のスピン格子"></canvas>
      <span class="spin-reticle" aria-hidden="true" hidden></span>
    </div>
    <figcaption>逆向きに接する辺 <output></output></figcaption>
  </figure>`;

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  const listen = { signal: events.signal };
  root.classList.add('spin-domains');
  // State and rendering resources remain independent for each mount.
  root.innerHTML = `
    <div class="spin-fields">${field(0)}${field(1)}</div>
    <p class="spin-observation" role="status"></p>
    <div class="spin-transport" role="group" aria-label="時間発展の操作">
      <button type="button" data-act="play">再生</button>
      <label>速さ <select name="speed"><option value="0.5">ゆっくり</option><option value="1" selected>標準</option><option value="2">速く</option></select></label>
      <button type="button" data-act="reset">初期状態へ</button>
    </div>
    <p class="spin-key">濃緑と砂色は逆向きのスピン。盤の端は反対側につながります。キー操作は矢印で位置を選び、スペースで描く。ピリオドで一掃進めます。</p>
    <details>
      <summary>模様が生まれるしくみ</summary>
      <p>隣同士がそろうとエネルギーが下がります。二つの盤に同じマス・同じ乱数を毎回与えます。エネルギーを上げる反転が温度によって異なる確率で採用され、そろった領域の境目が違う動きをします。下の割合は、上下左右で向きが異なる辺の本数を、盤全体の辺の本数で割った値です。</p>
      <div data-display="true" data-tex="E=-\\sum_{\\langle i,j\\rangle}s_i s_j,\\qquad P(\\text{反転})=\\min(1,e^{-\\Delta E/T})"></div>
      <p>温度がゼロならエネルギーが上がる反転を拒否します。一掃は格子の点数と同じ回数の提案です。同じ点を複数回選ぶことがあります。描いた模様は温度による更新とは別の外部編集です。有限の盤で途中の模様を眺める実験のため、平衡や相転移の証明には使えません。</p>
    </details>`;

  const description = root.querySelector('.spin-key');
  // aria-description is local to each canvas and needs no shared document id.
  const figures = [...root.querySelectorAll('.spin-field')].map(element => {
    const canvas = element.querySelector('canvas');
    canvas.setAttribute('aria-description', description.textContent);
    const ctx = canvas.getContext('2d', { alpha: false });
    return { canvas, ctx, image: ctx.createImageData(N, N), reticle: element.querySelector('.spin-reticle'),
      temperature: element.querySelector('input'), tempReadout: element.querySelector('label output'),
      boundaryReadout: element.querySelector('figcaption output') };
  });
  const observation = root.querySelector('.spin-observation');
  const playButton = root.querySelector('[data-act=play]');
  const speedSelect = root.querySelector('[name=speed]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let boards, touches, rng, proposals, temperatures, point;
  let stroke = null, playing = false, frame = 0, lastStep = 0, disposed = false;
  let transientFrame = 0;
  const marksVisibleFor = 460;

  function boundaryShare(board) {
    const bonds = 2 * N * N;
    return (energy(board, N) + bonds) * 100 / (2 * bonds);
  }

  function draw(now = performance.now()) {
    for (let i = 0; i < figures.length; i++) {
      const { ctx, image, reticle, boundaryReadout } = figures[i];
      const board = boards[i];
      for (let index = 0; index < board.length; index++) {
        const spin = board[index];
        const color = spin === 1 ? ink : light;
        const highlight = spin === 1 ? markInk : markLight;
        const amount = motion.matches ? 0 : Math.max(0, Math.min(1, (touches[index] - now) / marksVisibleFor));
        const offset = index * 4;
        for (let channel = 0; channel < 3; channel++) {
          image.data[offset + channel] = color[channel] + (highlight[channel] - color[channel]) * amount;
        }
        image.data[offset + 3] = 255;
      }
      ctx.putImageData(image, 0, 0);
      reticle.hidden = point === null;
      if (point) {
        reticle.style.left = `${(point.x + .5) / N * 100}%`;
        reticle.style.top = `${(point.y + .5) / N * 100}%`;
      }
      boundaryReadout.value = `${boundaryShare(board).toFixed(1)}%`;
    }
    root.dataset.result = String(proposals);
  }

  function advance(count) {
    updateBoth(boards, temperatures, rng, count, N);
    proposals += count;
  }

  function tick(now) {
    if (!playing || disposed) return;
    if (!lastStep || now - lastStep >= 48) {
      advance(Math.round(N * N * .32 * Number(speedSelect.value)));
      lastStep = now;
      draw(now);
    }
    frame = requestAnimationFrame(tick);
  }

  function playback(next) {
    playing = next && !document.hidden;
    root.dataset.playing = String(playing);
    playButton.textContent = playing ? '一時停止' : '再生';
    cancelAnimationFrame(frame);
    if (playing) {
      lastStep = 0;
      frame = requestAnimationFrame(tick);
    }
  }

  function reset() {
    playback(false);
    stroke = null;
    cancelAnimationFrame(transientFrame);
    const initial = seedField();
    boards = [[...initial], [...initial]];
    touches = new Float64Array(N * N);
    rng = random();
    point = null;
    proposals = 0;
    temperatures = [...defaults];
    speedSelect.value = '1';
    for (let i = 0; i < figures.length; i++) {
      figures[i].temperature.value = temperatures[i];
      figures[i].tempReadout.value = temperatures[i].toFixed(1);
    }
    observation.textContent = '同じ模様から開始。どちらの盤をなぞっても、両方に同じ筆跡が入ります。';
    draw();
  }

  function mark(from, to, spin) {
    point = to;
    const now = performance.now();
    for (const i of brushCells(from, to, paintRadius)) {
      boards[0][i] = spin;
      boards[1][i] = spin;
      touches[i] = now + marksVisibleFor;
    }
    const message = spin === 1 ? '濃緑の向きを両方に描きました。' : '砂色の向きを両方に描きました。';
    if (observation.textContent !== message) observation.textContent = message;
    draw(now);
    cancelAnimationFrame(transientFrame);
    if (!motion.matches) {
      const fade = time => {
        if (disposed) return;
        draw(time);
        if (time < now + marksVisibleFor) transientFrame = requestAnimationFrame(fade);
      };
      transientFrame = requestAnimationFrame(fade);
    }
  }

  function coords(event, canvas) {
    const bounds = canvas.getBoundingClientRect();
    const clamp = n => Math.max(0, Math.min(N - 1, n));
    return {
      x: clamp(Math.floor((event.clientX - bounds.left) / bounds.width * N)),
      y: clamp(Math.floor((event.clientY - bounds.top) / bounds.height * N)),
    };
  }

  reset();
  for (const [i, figure] of figures.entries()) {
    const { canvas, temperature, tempReadout } = figure;
    canvas.addEventListener('pointerdown', event => {
      if (stroke || event.button !== 0) return;
      canvas.focus({ preventScroll: true });
      const start = coords(event, canvas);
      stroke = { id: event.pointerId, canvas, point: start, spin: -boards[i][start.y * N + start.x], resume: playing };
      playback(false);
      canvas.setPointerCapture(event.pointerId);
      mark(start, start, stroke.spin);
    }, listen);
    canvas.addEventListener('pointermove', event => {
      if (stroke?.id !== event.pointerId || stroke.canvas !== canvas) return;
      const next = coords(event, canvas);
      if (stroke.point.x === next.x && stroke.point.y === next.y) return;
      mark(stroke.point, next, stroke.spin);
      stroke.point = next;
    }, listen);
    const finish = event => {
      if (stroke?.id !== event.pointerId || stroke.canvas !== canvas) return;
      const resume = stroke.resume;
      stroke = null;
      if (resume) {
        playback(true);
        observation.textContent = '同じ筆跡の境目が、二つの温度でどう動くか見比べよう。';
      }
    };
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, finish, listen);

    canvas.addEventListener('keydown', event => {
      const offsets = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (!Object.hasOwn(offsets, event.key) && ![' ', '.', 'Enter'].includes(event.key)) return;
      event.preventDefault();
      playback(false);
      point ??= { x: N >> 1, y: N >> 1 };
      if (event.key === '.') {
        advance(N * N);
      } else if (event.key === ' ' || event.key === 'Enter') {
        mark(point, point, -boards[i][point.y * N + point.x]);
        return;
      } else {
        const [dx, dy] = offsets[event.key];
        point = { x: (point.x + dx + N) % N, y: (point.y + dy + N) % N };
      }
      draw();
    }, listen);
    temperature.addEventListener('input', () => {
      temperatures[i] = Number(temperature.value);
      tempReadout.value = temperatures[i].toFixed(1);
      observation.textContent = '温度を変更しました。今の配置から、新しい温度で進みます。';
    }, listen);
  }

  playButton.addEventListener('click', () => {
    playback(!playing);
    observation.textContent = playing ? '二つの盤が、同じ場所で反転を試しています。' : '停止しました。盤面を描き足して、同じ筆跡から再開できます。';
  }, listen);
  root.querySelector('[data-act=reset]').addEventListener('click', reset, listen);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (stroke) stroke.resume = false;
      playback(false);
    }
  }, listen);
  motion.addEventListener('change', () => {
    if (motion.matches) {
      if (stroke) stroke.resume = false;
      playback(false);
      cancelAnimationFrame(transientFrame);
      draw();
    }
  }, listen);

  await math.render(root);
  if (!motion.matches) playback(true);
  root.dataset.ready = 'true';
  return { destroy() {
    disposed = true;
    playback(false);
    cancelAnimationFrame(transientFrame);
    events.abort();
    root.replaceChildren();
    delete root.dataset.ready;
  } };
}
