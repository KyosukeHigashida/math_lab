import { alignment, canonical, classify, key, specimens, transform } from './model.js';

const SIZE = 112;
const INK = 'var(--specimen-ink,#233d38)';
const ACCENT = 'var(--specimen-partner,#bb4a34)';
const LABELS = { fixed: '平行移動', rotation: '＋回転', free: '＋鏡映' };
const seed = [[0,0], [0,1], [0,2], [1,2]];

function stencil(cells, color = INK) {
  const width = 1 + Math.max(...cells.map(([x]) => x));
  const height = 1 + Math.max(...cells.map(([, y]) => y));
  const pitch = 19;
  const left = (SIZE - width * pitch) / 2;
  const top = (SIZE - height * pitch) / 2;
  const faces = cells.map(([x, y]) =>
    `<rect x="${left + x * pitch}" y="${top + y * pitch}" width="${pitch}" height="${pitch}" fill="${color}" stroke="${color}" stroke-width=".3"></rect>`).join('');
  const traces = cells.map(([x, y]) =>
    `<rect x="${left + x * pitch + 2}" y="${top + y * pitch + 2}" width="${pitch - 4}" height="${pitch - 4}" fill="none" stroke="#fff8e5" stroke-opacity=".48" stroke-width=".75"></rect>`).join('');
  return `<svg data-specimen-svg viewBox="0 0 ${SIZE} ${SIZE}" aria-hidden="true" focusable="false">${faces}${traces}</svg>`;
}

export async function mount(root, { math = window.SiteMath } = {}) {
  root.classList.add('polyomino-room');
  root.innerHTML = `
    <div class="polyomino-stage">
      <figure>
        <figcaption>手元の標本</figcaption>
        <button type="button" data-active aria-label="手元の標本を四分の一回転" aria-keyshortcuts="Enter Space R M ArrowLeft ArrowRight"></button>
      </figure>
      <figure>
        <figcaption>重ねる相手</figcaption>
        <button type="button" data-partner aria-label="相手の図形を手元の標本と重ねる"></button>
      </figure>
    </div>
    <p data-reaction role="status"></p>
    <div class="polyomino-tools">
      <label>正方形の数 <select aria-label="正方形の数" data-size>${[1,2,3,4,5].map(n => `<option value="${n}"${n === 4 ? ' selected' : ''}>${n}枚</option>`).join('')}</select></label>
      <button type="button" data-mirror>手元を裏返す</button>
      <button type="button" data-reset>初めの標本</button>
    </div>
    <section class="polyomino-wall">
      <h2>標本を分ける</h2>
      <div class="polyomino-rules" aria-label="同じとみなす操作">${Object.entries(LABELS).map(([id, label]) =>
        `<button type="button" data-rule="${id}" aria-pressed="false">${label}</button>`).join('')}</div>
      <p data-wall-caption role="status"></p>
      <div class="polyomino-shelves" data-shelves></div>
    </section>
    <details><summary>操作と図の読み方</summary>
      <p>手元の標本を押すと四分の一回転し、横になぞると裏返ります。キーボードでは左右矢印で回し、Mキーで裏返せます。重ねる相手を押すと、選んだ条件の範囲で重なるか試します。棚の標本を押すと手元に移り、Shiftと一緒に押すと比較相手にできます。</p>
    </details>`;
  await math.ready;
  await math.render(root);

  const view = {
    active: root.querySelector('[data-active]'),
    partner: root.querySelector('[data-partner]'),
    reaction: root.querySelector('[data-reaction]'),
    size: root.querySelector('[data-size]'),
    shelves: root.querySelector('[data-shelves]'),
    caption: root.querySelector('[data-wall-caption]'),
  };
  const events = new AbortController();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const running = new Set();
  let list, active, partner, tiles = new Map(), rule = 'rotation', generation = 0;
  let gesture = null, suppressClick = false;

  function stop() {
    generation++;
    for (const animation of running) animation.cancel();
    running.clear();
  }

  function animate(node, frames, duration) {
    if (motion.matches) return Promise.resolve();
    const animation = node.animate(frames, { duration, easing: 'cubic-bezier(.2,.72,.3,1)' });
    running.add(animation);
    return animation.finished.catch(() => {}).finally(() => running.delete(animation));
  }

  function preferredPartner() {
    const mirror = key(transform(active, 0, true));
    if (mirror !== key(active)) return list.find(shape => shape.id === mirror).cells;
    return list.find(shape => key(shape.cells) !== key(active) && canonical(shape.cells, 'rotation') === canonical(active, 'rotation'))?.cells
      ?? list.find(shape => shape.id !== key(active))?.cells ?? active;
  }

  function mismatch() {
    if (rule === 'fixed' && alignment(partner, active, 'rotation')) return '平行移動だけでは重なりません。回転を許すとどうでしょう。';
    if (rule !== 'free' && alignment(partner, active, 'free')) return '今は別の棚です。裏返しも許すとどうでしょう。';
    return 'この二枚は、回しても裏返しても重なりません。';
  }

  function stage(message) {
    view.active.innerHTML = stencil(active);
    view.partner.innerHTML = stencil(partner, ACCENT);
    const same = Boolean(alignment(partner, active, rule));
    view.reaction.textContent = message ?? (same
      ? '右の標本を押すと、今の条件で重ねられます。'
      : mismatch());
    root.dataset.selected = key(active);
    root.dataset.partner = key(partner);
    root.dataset.match = String(same);
    root.dataset.stage = 'ready';
  }

  function highlights() {
    const activeKey = canonical(active, rule);
    const selected = key(active);
    for (const shelf of view.shelves.children) shelf.toggleAttribute('data-selected-shelf', shelf.contains(tiles.get(selected)));
    for (const [index, shape] of list.entries()) {
      const tile = tiles.get(shape.id);
      tile.dataset.related = String(canonical(shape.cells, rule) === activeKey);
      tile.setAttribute('aria-pressed', String(shape.id === selected));
      tile.title = `標本 ${index + 1}${tile.dataset.related === 'true' ? '、同じ棚' : ''}`;
    }
  }

  function exhibition(move = false) {
    const previous = move ? new Map([...tiles].map(([id, tile]) => [id, tile.getBoundingClientRect()])) : new Map();
    const focussed = document.activeElement;
    const groups = classify(list, rule);
    const fragment = document.createDocumentFragment();
    for (const { members } of groups) {
      const shelf = document.createElement('div');
      shelf.className = 'polyomino-shelf';
      shelf.setAttribute('role', 'group');
      shelf.setAttribute('aria-label', `${members.length}点を同じとみなす棚`);
      for (const shape of members) shelf.append(tiles.get(shape.id));
      fragment.append(shelf);
    }
    view.shelves.replaceChildren(fragment);
    if ([...tiles.values()].includes(focussed)) focussed.focus({ preventScroll: true });
    highlights();
    for (const [id, tile] of tiles) {
      if (!previous.has(id)) continue;
      const first = previous.get(id), last = tile.getBoundingClientRect();
      const x = first.x - last.x, y = first.y - last.y;
      if (Math.hypot(x,y) <= 2) continue;
      const firstFrame = { transform: `translate(${x}px,${y}px)` };
      const frames = id === key(active) ? [firstFrame] : [firstFrame, { ...firstFrame, offset: .23 }];
      animate(tile, [...frames, { transform: 'translate(0,0)' }], 490);
    }
    for (const button of root.querySelectorAll('[data-rule]')) {
      button.setAttribute('aria-pressed', String(button.dataset.rule === rule));
    }
    const count = groups.length;
    root.dataset.classCount = String(count);
    root.dataset.total = String(list.length);
    root.dataset.rule = rule;
    view.caption.textContent = `${list.length}点の標本 → ${count}組。朱の枠が手元の標本です。下線は同じ組の標本を示します。`;
  }

  function examine(shape, alternate) {
    stop();
    if (alternate) partner = shape.cells;
    else {
      partner = active;
      active = shape.cells;
    }
    stage();
    highlights();
  }

  function enlargeSet() {
    stop();
    const size = Number(view.size.value);
    list = specimens(size);
    active = size === 4 ? seed : list[0].cells;
    partner = preferredPartner();
    tiles = new Map();
    list.forEach((shape, index) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.dataset.specimen = shape.id;
      tile.setAttribute('aria-label', `標本 ${index + 1}`);
      tile.innerHTML = stencil(shape.cells);
      tile.addEventListener('click', event => examine(shape, event.shiftKey), { signal: events.signal });
      tiles.set(shape.id, tile);
    });
    exhibition();
    stage();
  }

  function change(turns, mirrored) {
    stop();
    const token = generation;
    stage();
    const face = view.active.querySelector('svg');
    active = transform(active, turns, mirrored);
    root.dataset.selected = key(active);
    const angle = turns === 3 ? -90 : turns * 90;
    animate(face, [{ transform: 'none' }, { transform: mirrored ? 'scaleX(-1)' : `rotate(${angle}deg)` }], 275)
      .then(() => {
        if (token !== generation) return;
        stage(mirrored ? '手元を裏返しました。同じ棚の標本を見てみましょう。' : '向きが変わりました。同じ棚の標本が印で分かります。');
        highlights();
      });
  }

  function matchingPose(move) {
    const angle = move.turns === 3 ? -90 : move.turns * 90;
    const orientation = `rotate(${angle}deg) scaleX(${move.mirrored ? -1 : 1})`;
    const a = view.active.getBoundingClientRect(), b = view.partner.getBoundingClientRect();
    const x = a.x + a.width / 2 - b.x - b.width / 2;
    const y = a.y + a.height / 2 - b.y - b.height / 2;
    return { orientation, placed: `translate(${x}px,${y}px) ${orientation}` };
  }

  async function overlap() {
    stop();
    stage();
    const move = alignment(partner, active, rule);
    if (!move) {
      view.reaction.textContent = mismatch();
      return;
    }
    const token = generation;
    const face = view.partner.querySelector('svg');
    const { orientation } = matchingPose(move);
    if (move.turns || move.mirrored) {
      root.dataset.stage = 'orientation';
      view.reaction.textContent = '先に、向きをそろえます。';
      await animate(face, [{ transform: 'none' }, { transform: orientation }], 320);
      if (token !== generation) return;
    }
    const { placed } = matchingPose(move);
    root.dataset.stage = 'translation';
    view.reaction.textContent = '向きを保ったまま、左へ動かします。';
    await animate(face, [{ transform: orientation }, { transform: placed }], 400);
    if (token !== generation) return;
    face.style.transform = matchingPose(move).placed;
    face.style.opacity = '0.66';
    root.dataset.stage = 'overlap';
    view.reaction.textContent = '輪郭がぴったり重なりました。同じ棚に入ります。';
  }

  view.active.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    suppressClick = false;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
    view.active.setPointerCapture(event.pointerId);
  }, { signal: events.signal });
  view.active.addEventListener('pointerup', event => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const travelled = Math.abs(event.clientX - gesture.x);
    const drift = Math.abs(event.clientY - gesture.y);
    gesture = null;
    if (travelled >= 26 && travelled >= 1.6 * drift) {
      suppressClick = true;
      change(0, true);
    }
  }, { signal: events.signal });
  view.active.addEventListener('lostpointercapture', () => { gesture = null; }, { signal: events.signal });
  view.active.addEventListener('click', event => {
    if (suppressClick && event.detail > 0) { suppressClick = false; return; }
    change(event.shiftKey ? 0 : 1, event.shiftKey);
  }, { signal: events.signal });
  view.active.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'r', 'R', 'm', 'M'].includes(event.key)) return;
    event.preventDefault();
    const mirror = event.key.toLowerCase() === 'm';
    change(mirror ? 0 : event.key === 'ArrowLeft' ? 3 : 1, mirror);
  }, { signal: events.signal });
  view.partner.addEventListener('click', overlap, { signal: events.signal });
  for (const button of root.querySelectorAll('[data-rule]')) button.addEventListener('click', () => {
    if (rule === button.dataset.rule) return;
    stop();
    rule = button.dataset.rule;
    exhibition(true);
    stage();
  }, { signal: events.signal });
  view.size.addEventListener('change', enlargeSet, { signal: events.signal });
  root.querySelector('[data-mirror]').addEventListener('click', () => change(0, true), { signal: events.signal });
  root.querySelector('[data-reset]').addEventListener('click', () => {
    view.size.value = '4';
    rule = 'rotation';
    enlargeSet();
  }, { signal: events.signal });
  motion.addEventListener('change', () => { stop(); stage(); }, { signal: events.signal });
  window.addEventListener('resize', () => {
    if (root.dataset.stage !== 'overlap') return;
    const move = alignment(partner, active, rule);
    view.partner.querySelector('svg').style.transform = matchingPose(move).placed;
  }, { signal: events.signal });
  enlargeSet();
  root.dataset.ready = 'true';
  return { destroy() { stop(); events.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
