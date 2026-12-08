import { MAX_TILES, stages, surround } from './model.js';

const WIDTH = 720;
const HEIGHT = 464;
const COLORS = ['#193f43', '#bd583f', '#d69a4d', '#568178', '#8d6048', '#afbc97', '#b65e50', '#50706f'];
const SIDES = { right: ['右', 'ArrowRight'], bottom: ['下', 'ArrowDown'], left: ['左', 'ArrowLeft'], top: ['上', 'ArrowUp'] };
const states = stages();

function delivery(state) {
  if (!state.next) return null;
  const { x, y, size } = state.next;
  const offset = size * 1.19;
  const vector = { right: [offset, 0], bottom: [0, offset], left: [-offset, 0], top: [0, -offset] }[state.direction];
  return { x: x + vector[0], y: y + vector[1], size };
}

function fit(state) {
  const rectangle = state.next ? surround(state.rectangle, delivery(state)) : state.rectangle;
  const scale = Math.min((WIDTH - 92) / rectangle.width, (HEIGHT - 80) / rectangle.height);
  return {
    scale,
    left: WIDTH / 2 - (rectangle.x + rectangle.width / 2) * scale,
    top: HEIGHT / 2 - (rectangle.y + rectangle.height / 2) * scale,
  };
}

function outline({ x, y, width, height }, name, data = '') {
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" class="${name}" ${data}></rect>`;
}

function square({ x, y, size }, name, color, data = '') {
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${color}" class="${name}" ${data}></rect>`;
}

export async function mount(root, { math = window.SiteMath } = {}) {
  root.classList.add('fib-square');
  root.innerHTML = `
    <div class="fib-square-stage">
      <svg viewBox="0 0 ${WIDTH} ${HEIGHT}" role="group" aria-label="正方形を運んで長方形を育てる図" data-board>
        <g data-world></g>
      </svg>
    </div>
    <p data-note role="status"></p>
    <div class="fib-square-controls">
      <button type="button" data-back>一枚戻す</button>
      <button type="button" data-reset>最初の一枚</button>
    </div>
    <div class="fib-square-check">
      <span>正方形の面積の和</span>
      <span data-area data-tex="1"></span>
      <span aria-hidden="true">＝</span>
      <span>外枠の面積</span>
      <span data-product data-tex="1\\times1"></span>
    </div>
    <details>
      <summary>長方形の面積で何が分かる？</summary>
      <p>最初の二枚はいずれも一辺が1です。長方形の長い辺の横に、その辺と同じ長さの正方形を置きます。次の長方形では、短かった辺に今の長い辺が足され、その和が新しい長い辺になります。</p>
      <p>正方形の列を足した面積と、外枠の面積は同じです。番号 <span data-tex="n"></span> の正方形まで置いたとき、外枠の二辺は <span data-tex="F_n"></span> と <span data-tex="F_{n+1}"></span> です。</p>
      <p data-display="true" data-tex="F_1^2+F_2^2+\\cdots+F_n^2=F_nF_{n+1}"></p>
      <p>点線の枠か手元の正方形にフォーカスし、Enterで置けます。枠がある方向の矢印キーでも置けます。</p>
    </details>`;
  await math.ready;
  await math.render(root);

  const diagram = root.querySelector('[data-board]');
  const world = root.querySelector('[data-world]');
  const note = root.querySelector('[data-note]');
  const back = root.querySelector('[data-back]');
  const area = root.querySelector('[data-area]');
  const product = root.querySelector('[data-product]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  let index = 0;
  let camera = fit(states[0]);
  let phase = 'ready';
  let moving = null;
  let gesture = null;
  let frame = 0;
  let token = 0;
  let suppressClick = false;

  function cameraPose() {
    world.setAttribute('transform', `translate(${camera.left} ${camera.top}) scale(${camera.scale})`);
  }

  function report() {
    const { n, rectangle, area: total } = states[index];
    root.dataset.count = String(n);
    root.dataset.area = String(total);
    root.dataset.phase = phase;
    root.dataset.width = String(rectangle.width);
    root.dataset.height = String(rectangle.height);
    back.disabled = index === 0 && phase === 'ready';
  }

  function announceReady() {
    const current = states[index];
    note.textContent = current.next
      ? `${SIDES[current.direction][0]}の点線が次の一枚の場所です。`
      : `${MAX_TILES}枚が、一つの長方形に収まりました。一枚戻すと変わる辺を見直せます。`;
  }

  function mathReadout() {
    const { rectangle, area: total } = states[index];
    math.setTex(area, String(total)).catch(() => {});
    math.setTex(product, `${rectangle.width}\\times${rectangle.height}`).catch(() => {});
  }

  function graphic({ keepNewFrame = false, showIncoming = true } = {}) {
    const state = states[index];
    const palette = state.squares.map((tile, i) => square(tile, 'fib-tile', COLORS[i], `data-tile="${i + 1}"`)).join('');
    const old = outline(state.rectangle, 'fib-frame', 'data-current-frame');
    let provisional = '';
    if (keepNewFrame && state.next) provisional = outline(surround(state.rectangle, state.next), 'fib-next-frame', 'data-new-frame');
    const incoming = state.next && !keepNewFrame && showIncoming ? [
      square(state.next, 'fib-slot', 'transparent', 'tabindex="0" role="button" aria-label="点線の枠に置く" data-slot'),
      square(delivery(state), 'fib-dock', COLORS[index + 1], 'tabindex="0" role="button" aria-label="次の正方形を運ぶ" data-dock'),
    ].join('') : '';
    world.innerHTML = palette + old + provisional + incoming;
    moving = world.querySelector('[data-dock]');
    cameraPose();
    report();
  }

  function cancel() {
    token++;
    cancelAnimationFrame(frame);
    frame = 0;
    gesture = null;
    delete diagram.dataset.dragging;
  }

  function fresh(next = 0) {
    cancel();
    index = Math.max(0, next);
    phase = 'ready';
    camera = fit(states[index]);
    graphic();
    mathReadout();
    announceReady();
  }

  function run(duration, draw, done, generation) {
    if (reduce.matches) { draw(1); done(); return; }
    const began = performance.now();
    const sample = now => {
      if (generation !== token) return;
      const p = Math.min(1, (now - began) / duration);
      draw(p * p * (3 - 2 * p));
      if (p === 1) { frame = 0; done(); }
      else frame = requestAnimationFrame(sample);
    };
    frame = requestAnimationFrame(sample);
  }

  function shiftTile(dx, dy) {
    moving?.setAttribute('transform', `translate(${dx} ${dy})`);
  }

  function attach(initial = [0, 0], focus = false) {
    const current = states[index];
    if (phase !== 'ready' || !current.next) return;
    const generation = ++token;
    phase = 'move';
    report();
    note.textContent = '正方形を、長い辺に沿う枠まで運んでいます。';
    const dock = delivery(current);
    const dx = current.next.x - dock.x, dy = current.next.y - dock.y;
    run(360, t => shiftTile(initial[0] + (dx - initial[0]) * t, initial[1] + (dy - initial[1]) * t), () => {
      phase = 'outline';
      graphic({ keepNewFrame: true });
      const added = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      added.setAttribute('x', current.next.x);
      added.setAttribute('y', current.next.y);
      added.setAttribute('width', current.next.size);
      added.setAttribute('height', current.next.size);
      added.setAttribute('fill', COLORS[index + 1]);
      added.setAttribute('class', 'fib-tile');
      world.prepend(added);
      const nextFrame = world.querySelector('[data-new-frame]');
      const priorFrame = world.querySelector('[data-current-frame]');
      note.textContent = '接したので、外側の長方形を描き直します。';
      run(280, t => {
        nextFrame.style.strokeOpacity = String(t);
        priorFrame.style.strokeOpacity = String(1 - t);
      }, () => {
        const start = camera;
        index++;
        phase = 'scale';
        // Fit the following workspace only after the completed outline.
        const end = fit(states[index]);
        graphic({ showIncoming: false });
        mathReadout();
        run(310, t => {
          camera = Object.fromEntries(Object.keys(start).map(key => [key, start[key] + (end[key] - start[key]) * t]));
          cameraPose();
        }, () => {
          phase = 'ready';
          graphic();
          announceReady();
          if (focus) (world.querySelector('[data-slot]') ?? back).focus({ preventScroll: true });
        }, generation);
      }, generation);
    }, generation);
  }

  function localPoint(event) {
    const point = diagram.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    return point.matrixTransform(world.getScreenCTM().inverse());
  }

  diagram.addEventListener('pointerdown', event => {
    if (event.button !== 0 || phase !== 'ready') return;
    suppressClick = false;
    if (!event.target.matches('[data-dock]')) return;
    gesture = { id: event.pointerId, start: localPoint(event), travelled: false, dx: 0, dy: 0 };
    diagram.setPointerCapture(event.pointerId);
    diagram.dataset.dragging = 'true';
  }, { signal: events.signal });

  diagram.addEventListener('pointermove', event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const point = localPoint(event);
    gesture.dx = point.x - gesture.start.x;
    gesture.dy = point.y - gesture.start.y;
    gesture.travelled ||= Math.hypot(gesture.dx, gesture.dy) * camera.scale > 7;
    shiftTile(gesture.dx, gesture.dy);
  }, { signal: events.signal });

  function release(event, accept) {
    if (!gesture || gesture.id !== event.pointerId) return;
    const { dx, dy, travelled } = gesture;
    gesture = null;
    delete diagram.dataset.dragging;
    const state = states[index];
    const dock = delivery(state);
    // Capture retargets the click to the diagram, so a tap places the tile directly.
    if (accept && !travelled) { suppressClick = true; attach([dx, dy]); return; }
    suppressClick = travelled;
    if (accept && Math.hypot(dock.x + dx - state.next.x, dock.y + dy - state.next.y) <= state.next.size * .56) {
      attach([dx, dy]);
      return;
    }
    shiftTile(0, 0);
    if (travelled) note.textContent = '置く場所から離れています。点線に重なるところまで運びましょう。';
  }

  diagram.addEventListener('pointerup', event => release(event, true), { signal: events.signal });
  diagram.addEventListener('pointercancel', event => release(event, false), { signal: events.signal });
  diagram.addEventListener('lostpointercapture', event => release(event, false), { signal: events.signal });
  diagram.addEventListener('click', event => {
    if (suppressClick && event.detail > 0) { suppressClick = false; return; }
    if (event.target.matches('[data-slot], [data-dock]')) attach();
  }, { signal: events.signal });
  diagram.addEventListener('keydown', event => {
    if (!['Enter', ' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const current = states[index];
    if (phase !== 'ready' || !current.next) return;
    const [label, key] = SIDES[current.direction];
    if (event.key === 'Enter' || event.key === ' ' || event.key === key) attach([0, 0], true);
    else note.textContent = `次の正方形に合う長い辺は ${label} にあります。`;
  }, { signal: events.signal });

  back.addEventListener('click', () => fresh(index - 1), { signal: events.signal });
  root.querySelector('[data-reset]').addEventListener('click', () => fresh(), { signal: events.signal });
  reduce.addEventListener('change', () => { if (phase !== 'ready') fresh(index); }, { signal: events.signal });
  fresh();
  root.dataset.ready = 'true';
  return { destroy() { cancel(); events.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
