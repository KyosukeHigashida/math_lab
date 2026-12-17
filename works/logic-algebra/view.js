import { booleanLattice, chain, covers, elements, fork, implication, includes, join, meet, neighborhood, size, subset } from './model.js';

const settings = [
  ['b1', '1変数'], ['b2', '2変数'], ['b3', '3変数'],
  ['b4', '4変数'], ['chain', '三元鎖'], ['fork', '分岐']
];
const operations = [
  ['order', '上下'], ['join', 'または'], ['meet', 'かつ'],
  ['not', '否定'], ['arrow', 'ならば'], ['laws', '否定を重ねる']
];

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  let lattice = booleanLattice(2);
  let kind = 'b2';
  let a = 3;
  let b = 5;
  let target = 'b';
  let operation = 'order';
  let reveal = false;
  let local = false;
  let zoom = 1;
  let revision = 0;
  let center = false;

  root.innerHTML = `
    <div data-control-strip class="la-controls">
      <select aria-label="代数">${settings.map(([id, title]) => `<option value="${id}" ${id === kind ? 'selected' : ''}>${title}</option>`).join('')}</select>
      <button data-target="a" data-control="quiet">一つ目</button>
      <button data-target="b" data-control="quiet">二つ目</button>
      <button data-reset data-control="quiet">リセット</button>
    </div>
    <div class="la-stage" tabindex="0" aria-label="順序の図"></div>
    <div data-control-strip class="la-controls">
      ${operations.map(([id, title]) => `<button data-operation="${id}" data-control="quiet">${title}</button>`).join('')}
      <button data-reveal data-control="quiet">答えを見る</button>
      <button data-local data-control="quiet">近くだけ</button>
      <button data-zoom data-control="quiet">拡大</button>
    </div>
    <div class="la-readout">
      <p data-detail role="status"></p>
      <div class="la-expression"><span data-expression></span></div>
      <form>
        <label>標本番号 <input type="number" aria-label="標本番号" min="0" max="15" inputmode="numeric" value="5" required></label>
        <button data-control="quiet">図から探す</button>
      </form>
    </div>`;
  const stage = root.querySelector('.la-stage');

  function symbol(mask) {
    if (mask === 0) return '0';
    if (mask === lattice.universe) return '1';
    if (kind === 'chain') return 'a';
    return '\\{' + Array.from({length: size(lattice.universe)}, (_, i) => i)
      .filter(i => mask & (1 << i)).map(i => kind === 'fork' ? ['p', 'q', 'r'][i] : i.toString(2).padStart(Number(kind[1]), '0')).join(',') + '\\}';
  }

  function swatch(mask) {
    const count = size(lattice.universe);
    const figures = [
      '<circle cx="8" cy="8" r="6.7"/>',
      '<path d="M8 1 15 14H1Z"/>',
      '<rect x="2" y="2" width="12" height="12"/>',
      '<path d="M8 0Q9 7 16 8Q9 9 8 16Q7 9 0 8Q7 7 8 0Z"/>'
    ];
    return Array.from({ length: count }, (_, i) =>
      `<svg viewBox="0 0 16 16" data-on="${Boolean(mask & (1 << i))}">${figures[count > 4 ? 0 : i]}</svg>`
    ).join('');
  }

  function drawGraph() {
    const previous = document.activeElement?.dataset.vertex;
    const offset = [stage.scrollLeft, stage.scrollTop];
    const cropped = local || kind === 'b4';
    const vertices = cropped ? neighborhood(lattice, a, b) : elements(lattice);
    const ranks = Array.from({ length: size(lattice.universe) + 1 }, (_, rank) =>
      vertices.filter(mask => size(mask) === rank).sort((x, y) => x - y));
    const layers = cropped ? ranks.filter(layer => layer.length) : ranks;
    const largest = Math.max(...layers.map(layer => layer.length));
    const compact = size(lattice.universe) > 4;
    const columns = compact ? 4 : 2;
    const stepX = Math.max(compact ? 62 : 44, Math.min(compact ? 78 : 122, (stage.clientWidth - 4) / largest)) * zoom;
    const stepY = Math.min(108, Math.max(62, (stage.clientHeight - 4) / Math.max(4.5, layers.length))) * zoom;
    const width = Math.max(Math.min(stage.clientWidth - 2, 270), largest * stepX);
    const height = layers.length * stepY;
    const unit = Math.min(compact ? 9 * zoom : 18 * zoom, (stepX - 23 * zoom) / columns);
    const points = new Map();
    layers.forEach((layer, rank) => layer.forEach((mask, index) => {
      points.set(mask, [(index - (layer.length - 1) / 2) * stepX + width / 2, height - (rank + .5) * stepY]);
    }));
    const result = { join: join(a, b), meet: meet(a, b), not: implication(lattice, a, 0), arrow: implication(lattice, a, b) }[operation];
    const candidate = mask => {
      switch (operation) {
        case 'join': return subset(a, mask) && subset(b, mask);
        case 'meet': return subset(mask, a) && subset(mask, b);
        case 'not': return meet(mask, a) === 0;
        case 'arrow': return subset(meet(mask, a), b);
        case 'laws': return [join(a, implication(lattice, a, 0)), implication(lattice, implication(lattice, a, 0), 0)].includes(mask);
        default: {
          const current = target === 'a' ? a : b;
          return subset(current, mask) || subset(mask, current);
        }
      }
    };
    const edges = [...points].flatMap(([mask, [x, y]]) => covers(lattice, mask).filter(upper => points.has(upper)).map(upper => {
      const [nextX, nextY] = points.get(upper);
      return `<line data-trace="${candidate(mask) && candidate(upper)}" x1="${x}" y1="${y}" x2="${nextX}" y2="${nextY}"/>`;
    })).join('');
    const buttons = [...points].map(([mask, [x, y]]) => {
      const selection = mask === a && mask === b ? '両方' : mask === a ? '左' : mask === b ? '右' : '';
      const name = mask === a && mask === b ? '一つ目と二つ目' : mask === a ? '一つ目' : mask === b ? '二つ目' : '';
      return `<button data-vertex="${mask}" data-candidate="${candidate(mask)}" data-result="${reveal && mask === result}" data-selected="${selection}"
        style="left:${x}px;top:${y}px" aria-label="標本 ${mask}${name ? '・' + name : ''}${candidate(mask) ? '・候補' : ''}${reveal && mask === result ? '・答え' : ''}"><span aria-hidden="true">${swatch(mask)}</span></button>`;
    }).join('');
    stage.innerHTML = `<div class="la-map" data-columns="${columns}" style="--unit:${unit}px;--columns:${columns};width:${width}px;height:${height}px"><svg width="${width}" height="${height}" aria-hidden="true">${edges}</svg>${buttons}</div>`;
    // Keep the chosen vertex in sight after a search, zoom, or change of scale.
    const [x, y] = points.get(reveal && result !== undefined ? result : target === 'a' ? a : b);
    stage.scrollTo(...(center ? [x - stage.clientWidth / 2, y - stage.clientHeight / 2] : offset));
    center = false;
    if (previous !== undefined) stage.querySelector(`[data-vertex="${previous}"]`)?.focus({ preventScroll: true });
    return { result, cropped };
  }

  async function draw() {
    const here = ++revision;
    const { result, cropped } = drawGraph();
    const identity = '\\mathrm{A}=' + symbol(a) + ',\\quad\\mathrm{B}=' + symbol(b);
    const resultFormula = {
      join: 'A\\lor B', meet: 'A\\land B', not: '\\neg A', arrow: 'A\\to B'
    }[operation];
    const expression = reveal && resultFormula ? resultFormula + '=' + symbol(result)
      : operation === 'laws' ? 'A\\lor\\neg A=' + symbol(join(a, implication(lattice, a, 0))) +
        ',\\quad\\neg\\neg A=' + symbol(implication(lattice, implication(lattice, a, 0), 0)) + ',\\quad A=' + symbol(a)
        : operation === 'arrow' ? 'C\\land A\\le B\\quad\\Longleftrightarrow\\quad C\\le (A\\to B)' : identity;
    root.querySelector('[data-expression]').dataset.tex = expression;
    const number = root.querySelector('input');
    number.max = lattice.universe;
    if (document.activeElement !== number) number.value = target === 'a' ? a : b;
    const total = kind.startsWith('b') ? lattice.universe + 1 : elements(lattice).length;
    const labels = {
      order: `${target === 'a' ? '一つ目' : '二つ目'}から上か下にたどれる図`,
      join: 'どちらか一方でも色のついた形をすべて含む図',
      meet: '両方で色のついた形だけを使った図',
      not: '一つ目と色のつく形が重ならない図',
      arrow: '一つ目と共通の色つきの形が、すべて二つ目にもある図',
      laws: '「一つ目またはその否定」と「一つ目の否定の否定」'
    };
    const message = `破線は${labels[operation]}${cropped ? '（全' + total.toLocaleString('ja-JP') + '個の一部）' : ''}`;
    const detail = root.querySelector('[data-detail]');
    if (detail.textContent !== message) detail.textContent = message;
    root.querySelector('[data-reveal]').disabled = result === undefined;
    root.querySelector('[data-local]').disabled = kind === 'b4';
    root.querySelector('[data-local]').setAttribute('aria-pressed', String(cropped));
    root.querySelector('[data-zoom]').setAttribute('aria-pressed', String(zoom > 1));
    root.querySelectorAll('[data-operation]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.operation === operation)));
    root.querySelectorAll('[data-target]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.target === target)));
    await math.render(root);
    if (here === revision && !events.signal.aborted) root.dataset.revision = here;
  }

  function selectKind(value) {
    kind = value;
    lattice = kind === 'chain' ? chain : kind === 'fork' ? fork : booleanLattice(Number(kind[1]));
    a = kind === 'chain' ? 2 : kind === 'fork' ? 2 : Number(kind[1]) === 1 ? 1 : 3;
    b = kind === 'chain' ? 0 : kind === 'fork' ? 4 : Number(kind[1]) === 1 ? 2 : 5;
    reveal = false;
    local = false;
    zoom = 1;
    target = 'b';
    operation = 'order';
    stage.scrollTo(0, 0);
    center = true;
  }

  const options = { signal: events.signal };
  root.addEventListener('change', event => {
    if (!event.target.matches('select')) return;
    selectKind(event.target.value);
    void draw();
  }, options);
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button?.closest('form')) return;
    if (!button) return;
    const data = button.dataset;
    if (data.target) {
      target = data.target;
      center = true;
    }
    if (data.operation) {
      operation = data.operation;
      reveal = false;
    }
    if (data.vertex !== undefined) {
      const mask = Number(data.vertex);
      if (!includes(lattice, mask)) return;
      if (target === 'a') a = mask;
      else b = mask;
      reveal = false;
    }
    if (data.reveal !== undefined) {
      reveal = true;
      center = true;
    }
    if (data.local !== undefined) {
      local = !local;
      center = true;
    }
    if (data.zoom !== undefined) {
      zoom = zoom === 1 ? 1.5 : 1;
      center = true;
    }
    if (data.reset !== undefined) {
      root.querySelector('select').value = 'b2';
      selectKind('b2');
    }
    void draw();
  }, options);
  root.addEventListener('input', event => event.target.setCustomValidity?.(''), options);
  root.addEventListener('submit', event => {
    event.preventDefault();
    const input = event.target.querySelector('input');
    const mask = Number(input.value);
    if (!includes(lattice, mask)) {
      input.setCustomValidity('この番号は上方閉集合に対応しません。');
      input.reportValidity();
      return;
    }
    if (target === 'a') a = mask;
    else b = mask;
    reveal = false;
    center = true;
    void draw();
  }, options);
  await draw();
  const resize = new ResizeObserver(() => {
    center = true;
    drawGraph();
  });
  resize.observe(stage);
  root.dataset.ready = 'true';
  return { destroy() { resize.disconnect(); events.abort(); root.replaceChildren(); } };
}
