import { blankRow, invariant, inversions, pairTiles, reading, world } from '../model.js';

export function readingView(root) {
  const q = name => root.querySelector(`[data-${name}]`);
  const svg = q('reading');
  const next = q('read-next'), replay = q('read-replay');
  let board, trace, step, inspected, previous = new Map();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function setup(before, lastMove = null) {
    board = before;
    trace = lastMove;
    step = 0;
    previous.clear();
    inspected = null;
    draw();
  }

  function draw(animate = false) {
    const width = Math.sqrt(board.length);
    const final = 2 + (trace?.exchanges.length || 0) + Number(Boolean(trace && width % 2 === 0));
    const order = step < 2 ? board : trace?.exchanges[Math.min(step - 2, trace.exchanges.length) - 1]?.order ?? reading(board);
    const frame = trace?.exchanges[step - 3];
    const diagramWidth = Math.max(240, Math.min(svg.clientWidth || 650, 650));
    const height = width <= 4 ? 170 : 224;
    svg.setAttribute('viewBox', `0 0 ${diagramWidth} ${height}`);
    const perRow = Math.min(order.length, Math.floor((diagramWidth - 24) / 25));
    const pos = index => {
      if (step === 0) return [
        diagramWidth / 2 + (index % width - (width - 1) / 2) * 26,
        (height - (width - 1) * 23) / 2 + Math.floor(index / width) * 23,
      ];
      const row = Math.floor(index / perRow);
      const length = Math.min(perRow, order.length - row * perRow);
      const spacing = Math.min(47, (diagramWidth - 24) / length);
      return [diagramWidth / 2 + (index % perRow - (length - 1) / 2) * spacing, 62 + row * 45];
    };
    const active = step < 2 ? [] : inversions(order);
    const changes = frame?.changes ?? { added: [], removed: [] };
    const visible = [...new Set([...active, ...changes.removed])].filter(code => width <= 4 ||
      pairTiles(code, width).includes(inspected ?? trace?.tile));
    const arcs = visible.map(code => {
      const [a, b] = pairTiles(code, width), [x, y] = pos(order.indexOf(a)), [u, v] = pos(order.indexOf(b));
      const kind = changes.added.includes(code) ? 'add' : changes.removed.includes(code) ? 'remove' : 'keep';
      const linked = inspected !== null && [a, b].includes(inspected);
      return `<path data-pair="${a}.${b}" class="sw-${kind}${linked ? ' sw-linked' : ''}" d="M${x},${y-12} Q${(x+u)/2},${Math.min(y,v)-27-Math.min(36,Math.abs(x-u)/8)} ${u},${v-12}"/>`;
    }).join('');
    const current = new Map();
    const tokens = order.map((tile, i) => {
      const [x, y] = pos(i);
      current.set(tile, [x, y]);
      const focus = tile !== 0 && (tile === inspected || tile === trace?.tile || tile === frame?.withTile);
      return `<g data-read-tile="${tile}" ${tile ? `role="button" tabindex="0" aria-label="番号 ${tile} の反転"` : ''} transform="translate(${x},${y})">
        <rect class="${focus ? 'sw-read-emphasis' : ''}" x="-12" y="-11" width="24" height="22"/><text y="1">${tile || '□'}</text></g>`;
    }).join('');
    svg.innerHTML = arcs + tokens;
    if (animate && !reduced.matches) for (const token of svg.querySelectorAll('[data-read-tile]')) {
      const tile = Number(token.dataset.readTile);
      const to = current.get(tile), from = previous.get(tile) ?? to;
      token.animate([
        { transform: `translate(${from[0]}px,${from[1]}px)` },
        { transform: `translate(${to[0]}px,${to[1]}px)` },
      ], { duration: 230, easing: 'ease-out' });
    }
    previous = current;
    const finished = step === final;
    const row = blankRow(trace && finished ? trace.next : board);
    const description = step === 0 ? '一手前の盤を上の行から読む'
      : step === 1 ? '行をつないだ仮の列'
      : finished && trace ? width % 2 === 0 ? '一手後の列・空白行も確定' : '一手後の盤から読んだ列'
      : frame ? `仮の列・交換 ${step - 2} / ${trace.exchanges.length}` : '空白を除いた列';
    q('read-stage').textContent = !trace && step === 0 ? '現在の盤を上の行から読む' : description;
    q('read-count').textContent = `反転 ${inversions(order).length} 組${width % 2 === 0 ? `　空白は下から ${row} 行目` : ''}`;
    q('read-result').textContent = `世界 ${world(board)}　不変量 ${invariant(board)}`;
    q('read-pairs').textContent = inspected === null
      ? frame ? `${changes.added.length ? '＋' : '−'} ${pairTiles((changes.added[0] ?? changes.removed[0]), width).join('–')}` : '番号を選ぶと関わる弧を強調'
      : `番号 ${inspected} が関わる反転 ${active.filter(code => pairTiles(code, width).includes(inspected)).length} 組`;
    replay.disabled = step === 0;
    next.disabled = finished;
    root.dataset.readingStep = step;
  }

  replay.addEventListener('click', () => { step = 0; inspected = null; draw(); });
  next.addEventListener('click', () => { step++; inspected = null; draw(true); });
  function choose(event) {
    const token = event.target.closest('[data-read-tile]');
    if (!token || !Number(token.dataset.readTile)) return;
    if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    const number = Number(token.dataset.readTile);
    inspected = inspected === number ? null : number;
    draw();
    if (event.type === 'keydown') svg.querySelector(`[data-read-tile="${number}"]`)?.focus({ preventScroll: true });
  }
  svg.addEventListener('click', choose);
  svg.addEventListener('keydown', choose);
  return { setup, draw };
}
