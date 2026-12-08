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
  let selected = [0, 1], trial = null, proofStep = 0, witness = null;
  let seamSource = null;
  let changes = [], changeTimer = 0, triedTurn = false;
  const changeLabels = { matched: '✓ 今の回転で整合', opened: '× 今の回転で不整合', joined: '＋ 今つないだ縫い目' };
  const colorNames = ['金', '青緑', '藤'];
  root.classList.add('glue-loom');
  root.innerHTML = `
    <p class="glue-first">盤を押して回し、変わる縫い目を見てみよう。</p>
    <div class="glue-diagrams"><svg class="glue-graph" viewBox="0 0 560 440" aria-label="局所領域を結ぶ縫い目。盤を押して回転。盤から盤へなぞって閉路を調べる。">
      <rect width="560" height="440" rx="6" fill="#152638"/>
      <g data-net></g><g data-trace pointer-events="none"></g>
    </svg>
    <section class="glue-seam" aria-label="選んだ縫い目の対応">
      <p class="seam-title"></p>
      <svg class="seam-graphic" viewBox="0 0 210 173" aria-label="上から下へ三色を縫い合わせる。上の色を下の色へ運ぶ。"></svg>
      <p class="seam-note" aria-live="polite"></p>
    </section></div>
    <p class="glue-status" role="status"></p>
    <p class="glue-next" hidden aria-live="polite"></p>
    <p class="glue-route" aria-live="polite"></p>
    <p class="glue-crossing">帯が交差しても、そこに盤がなければつながりません。選んだ帯の色片を重なりへ運ぶと、二枚の現在色がそこで一致します。</p>
    <div class="glue-controls">
      <label>配置 <select data-preset><option value="tree">木</option><option value="triangle">三角形</option><option value="double">二つの閉路</option><option value="disconnected">離れた世界</option></select></label>
      <label><input data-gauge type="checkbox">座標だけ付け替える</label>
      <label><input data-remove type="checkbox">縫い目を外す</label>
      <label>探索速度 <select data-speed><option value="1">標準</option><option value="0.5">ゆっくり</option><option value="2">速い</option></select></label>
      <button data-prove type="button">全体を合わせてみる</button>
      <button data-pause type="button" disabled>停止</button>
      <button data-reset type="button">初めに戻す</button>
    </div>
    <p class="glue-help">盤を押して色を回し、点線を押してつなぎます。縫い目を選び、色片を中央の重なりへ運びます。拡大図で別の色の対応にも変えられます。盤から隣の盤へなぞると、対応のずれを持ち運びます。キーボードは Enter で選択、盤の Shift＋Enter で経路に追加、拡大図の矢印キーで色を移動し、Enterで送り元・送り先を選びます。</p>
    <details><summary>閉路のずれと、貼り合わせの条件</summary>
      <p>盤が局所領域で、選んだ帯の中央の二つの布が重なる位置が二領域の重なりです。色片をそこに貼ると、送り元と送り先の現在色が対応するように遷移だけを決めます。線の交差は三重交差を表しません。この模型ではグラフの辺に沿う三色の対応だけを指定しています。</p>
      <p data-tex="x_v-x_u=t_{uv}\\pmod 3"></p>
      <p>歩いて戻ったときのずれが残るなら、盤をいくら回しても全ての縫い目を同時には合わせられません。独立な閉路をすべて調べる必要があります。ゲージ操作では縫い目と盤の座標を一緒に変更し、ずれの位置と閉路での合計を保ちます。</p>
      <p data-tex="x'_v=x_v+a_v,\\quad t'_{uv}=t_{uv}+a_v-a_u"></p>
      <p>各連結成分で一枚の盤を金に固定し、木に沿って色を決めます。木の縫い目を一つずつ合わせても、輪を閉じる辺に不整合が残ることがあります。その辺と木の経路を一周したずれが障害の証拠です。一般の層での貼り合わせには、開集合の被覆上で各重なりへの制限が一致することに加え、局所データから全体の切断が存在し一意に定まるという公理が必要です。ここで扱うのは有限グラフ上の局所系です。</p>
      <p data-solutions></p>
    </details>`;
  const svg = root.querySelector('.glue-graph');
  const seam = root.querySelector('.seam-graphic');
  const seamPanel = root.querySelector('.glue-seam');
  const seamTitle = root.querySelector('.seam-title');
  const seamNote = root.querySelector('.seam-note');
  const prove = root.querySelector('[data-prove]');
  const network = root.querySelector('[data-net]');
  const overlay = root.querySelector('[data-trace]');
  const status = root.querySelector('.glue-status');
  const next = root.querySelector('.glue-next');
  const routeLabel = root.querySelector('.glue-route');
  const pause = root.querySelector('[data-pause]');
  let patchDrag = null;
  const points = () => state.n === 3 ? three : four;
  const findEdge = (u, v) => state.edges.findIndex(([a, b]) => (a === u && b === v) || (a === v && b === u));
  function clearTrace() {
    clearChanges();
    cancelAnimationFrame(frame);
    animation = null;
    paused = false;
    pause.disabled = true;
    pause.textContent = '停止';
    path = [];
    trial = null;
    witness = null;
    proofStep = 0;
    seamSource = null;
    prove.disabled = false;
    root.dataset.proof = '';
    root.dataset.walk = '0';
    routeLabel.textContent = '';
    overlay.replaceChildren();
    patchDrag = null;
  }

  function clearChanges() {
    clearTimeout(changeTimer);
    changes = [];
    network.querySelectorAll('[data-change]').forEach(edge => edge.removeAttribute('data-change'));
  }

  function draw() {
    const focused = document.activeElement?.dataset.key;
    const p = points();
    const shown = trial ?? state;
    const bad = defects(shown);
    const analysis = analyze(state.n, state.edges);
    const bands = [], patches = [];
    const highlighting = changes.some(Boolean);
    for (let u = 0; u < p.length; u++) for (let v = u + 1; v < p.length; v++) {
      const index = findEdge(u, v);
      const e = state.edges[index];
      const [from, to, shift] = e ?? [u, v, 0];
      const [x, y] = p[from], [xx, yy] = p[to];
      const length = Math.hypot(xx - x, yy - y);
      const dx = (xx - x) / length, dy = (yy - y) / length;
      const center = state.n === 4 && v - u === 2 ? .40 : .5;
      const mx = x + (xx - x) * center, my = y + (yy - y) * center;
      const active = e && witness?.steps.some(step => step.edge === index);
      const stroke = active ? '#f6cb70' : e ? (bad[index] ? '#f29b8d' : '#81c4b4') : '#74879a';
      const chosen = selected[0] === u && selected[1] === v;
      const attrs = e ? `data-edge="${index}"` : 'data-edge="missing"';
      const changed = e && changes[index];
      const candidate = !e && triedTurn && !highlighting;
      const d = `M ${x + dx * 53},${y + dy * 53} L ${xx - dx * 53},${yy - dy * 53}`;
      bands.push(`<g ${attrs} ${changed ? `data-change="${changed}"` : ''} ${candidate ? 'data-candidate' : ''} data-pair="${u},${v}" data-key="pair-${u}-${v}" tabindex="0" role="button"
        aria-label="盤 ${from + 1} と ${to + 1} の縫い目、${!e ? '未接続。押してつなぐ' : bad[index] ? '不整合' : '整合'}${e ? `、遷移 ${shift} 目盛り` : ''}">
        <path d="${d}" stroke="transparent" stroke-width="40"/>
        ${changed ? `<path class="glue-change-path" d="${d}" pointer-events="none"/>
          <circle class="glue-change-path" cx="${mx}" cy="${my}" r="19" pointer-events="none"/>` : ''}
        ${chosen ? `<path d="${d}" stroke="#d1e1ef" stroke-opacity=".20" stroke-width="17"/>` : ''}
        <path d="${d}" stroke="${stroke}" stroke-width="${e ? 5 : 2}" stroke-dasharray="${e && !bad[index] ? 'none' : '6 7'}"/>
        ${candidate ? `<circle class="glue-candidate" cx="${mx}" cy="${my}" r="12"/>
          <text class="glue-candidate-plus" x="${mx}" y="${my + 5}" text-anchor="middle">＋</text>` : ''}
        ${e ? `<path d="M${xx - dx * 82 - dy * 7},${yy - dy * 82 + dx * 7}L${xx - dx * 70},${yy - dy * 70}L${xx - dx * 82 + dy * 7},${yy - dy * 82 - dx * 7}" fill="none" stroke="${stroke}" stroke-width="3"/>
        <circle cx="${xx - dx * 94 - dy * 12}" cy="${yy - dy * 94 + dx * 12}" r="7" fill="${colors[mod(shown.x[from] + shift)]}"/>
        <circle cx="${xx - dx * 94 + dy * 12}" cy="${yy - dy * 94 - dx * 12}" r="7" fill="${colors[shown.x[to]]}"/>
        <circle cx="${mx}" cy="${my}" r="12" fill="#152638" stroke="${stroke}"/>
        <text x="${mx}" y="${my + 5}" text-anchor="middle" font-size="14" fill="${stroke}">${bad[index] ? '×' : '✓'}</text>` : ''}</g>`);
      if (e && chosen) {
        const [uColor, vColor] = [colors[shown.x[from]], colors[shown.x[to]]];
        const cx = mx, cy = my;
        const shape = (angle, color, width) => `<ellipse cx="${cx + dx * angle}" cy="${cy + dy * angle}"
          rx="${width}" ry="17" transform="rotate(${Math.atan2(dy, dx) * 180 / Math.PI},${cx + dx * angle},${cy + dy * angle})"
          fill="${color}" fill-opacity=".55" stroke="${color}" stroke-width="2"/>`;
        const key = `${u},${v}`;
        const sx = x + dx * 75, sy = y + dy * 75;
        patches.push(`<g pointer-events="none" aria-hidden="true">
          ${shape(-12, uColor, 25)}${shape(12, vColor, 25)}
          <circle cx="${cx}" cy="${cy}" r="11" fill="#152638" stroke="#e7d59e" stroke-dasharray="3 4" stroke-width="2"/>
          <text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="13" fill="#fffefa">${bad[index] ? '×' : '✓'}</text>
        </g>
        <circle data-patch="${key}" data-key="patch-${key}" data-drop-x="${cx}" data-drop-y="${cy}"
          tabindex="0" role="button" aria-label="色片を重なりへ貼る。Enterで貼る"
          cx="${sx}" cy="${sy}" r="17" stroke="#f8ebc6" stroke-width="2.5" fill="${uColor}"/>`);
      }
    }
    network.innerHTML = bands.join('') + p.map(([x, y], index) => {
      const color = colors[shown.x[index]];
      const sectors = colors.map((fill, i) => {
        const theta = (i - shown.x[index]) * 2 * Math.PI / 3 - Math.PI / 2;
        return `<circle cx="${Math.cos(theta) * 30}" cy="${Math.sin(theta) * 30}" r="12" fill="${fill}"/>`;
      }).join('');
      return `<g data-node="${index}" data-key="node-${index}" tabindex="0" role="button"
          aria-label="盤 ${index + 1}、色 ${shown.x[index]}。Enter で回転、Shift＋Enter で経路に追加"
          transform="translate(${x} ${y})">
        <circle class="glue-dial" r="50" fill="#21374b" stroke="${color}" stroke-width="3"/>${sectors}
        <path d="M-8-60L0-50L8-60Z" fill="#fff7d9"/>
        <circle r="7" fill="${color}"/>
        <text x="${state.n === 4 ? (x < 280 ? -79 : 79) : 0}" y="${state.n === 4 ? 6 : 72}" text-anchor="middle" fill="#e0eaf1" font-size="18">盤 ${index + 1}</text>
      </g>`;
    }).join('') + patches.join('');
    const count = bad.filter(Boolean).length;
    root.dataset.defects = count;
    root.dataset.solutions = analysis.solutions;
    root.dataset.gauge = String(gauge);
    status.textContent = root.dataset.proof === 'obstructed'
      ? `木を合わせたあとに残る不整合は ${count} 本。`
      : gauge
      ? `座標を付け替え中。ずれのある縫い目は ${count} 本。`
      : count ? `まだ合っていない縫い目は ${count} 本。`
      : '今ある縫い目はすべて合っています。';
    next.hidden = !triedTurn || highlighting;
    const question = state.edges.length < p.length * (p.length - 1) / 2
      ? '輪を閉じても、全部合わせられる？ 未接続の細い点線を押してみよう。'
      : '輪を閉じても、全部合わせられる？ 隣の盤へなぞって一周してみよう。';
    if (triedTurn && next.textContent !== question) next.textContent = question;
    root.querySelector('[data-solutions]').textContent =
      `独立な閉路は ${analysis.cycles.length} 個。整合する割当は ${analysis.solutions} 通り。`;
    drawSeam(shown);
    if (focused) root.querySelector(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
  }

  function drawSeam(shown, pass) {
    const index = findEdge(...selected);
    const existing = state.edges[index];
    const change = changes[index];
    seamPanel.dataset.change = change ?? '';
    seamTitle.textContent = existing ? `盤 ${existing[0] + 1} → 盤 ${existing[1] + 1} の縫い目` : '縫い目を選ぶ';
    if (!existing) {
      seam.replaceChildren();
      seamNote.textContent = '図の線を押して選びます。';
      return;
    }
    const [from, to, shift] = existing;
    const x = color => 38 + color * 67;
    const lhs = shown.x[from];
    const rhs = shown.x[to];
    const demand = mod(lhs + shift);
    const lines = colors.map((color, n) => {
      const image = mod(n + shift);
      const reverse = pass?.from === to;
      const traveled = pass && (reverse ? image === pass.input : n === pass.input);
      const active = n === lhs;

      const d = `M ${x(n)},50 C ${x(n)},118 ${x(image)},72 ${x(image)},132`;
      return `<path d="${d}" ${traveled ? 'data-carried-line' : ''} stroke="${traveled ? '#ffde96' : color}" stroke-width="${traveled ? 6 : active ? 4 : 2.5}" opacity="${traveled || active ? 1 : .58}" fill="none"/>`;
    }).join('');
    const row = (end, y, value) => colors.map((color, n) => `
      <circle data-end="${end}" data-color="${n}" data-key="seam-${end}-${n}"
        tabindex="0" role="button" aria-label="${end === 'source' ? '送り元' : '送り先'}の${colorNames[n]}。${n === value ? '現在の盤の色。' : ''} 色を選択"
        cx="${x(n)}" cy="${y}" r="14" fill="${color}" stroke="${n === value ? '#fff' : '#152638'}" stroke-width="3"/>`
    ).join('');
    seam.innerHTML = `
      <rect width="210" height="173" rx="6" fill="#152638"/>
      <text x="12" y="19" fill="#e0eaf1" font-size="15">送り元</text>
      <text x="12" y="167" fill="#e0eaf1" font-size="15">送り先</text>
      ${lines}${row('source', 44, lhs)}${row('target', 139, rhs)}
      <circle cx="${x(demand)}" cy="139" r="19" fill="none" stroke="#f6cb70" stroke-dasharray="3 3" pointer-events="none"/>
      ${pass ? `<circle data-carried-dot r="7" fill="${colors[pass.input]}" stroke="#fff" stroke-width="2" pointer-events="none"/>` : ''}
      <path data-seam-drag d="" fill="none" stroke="#fff" stroke-width="2" pointer-events="none"/>`;
    const direction = pass
      ? (pass.from !== from ? '矢印と逆向きに' : '矢印の向きに') + (pass.complete ? '通過した。' : '通過中。')
      : '';
    seamNote.textContent = pass
      ? `${direction}${colorNames[pass.input]} → ${colorNames[pass.output]}。`
      : `${change ? changeLabels[change] + '。 ' : ''}${colorNames[lhs]} → 要求色 ${colorNames[demand]}。盤は ${colorNames[rhs]}。${demand === rhs ? ' 一致。' : ' 不一致。'}`;
  }

  function setSeam(from, to) {
    const index = findEdge(...selected);
    if (index < 0) return;
    clearTrace();
    state.edges[index][2] = mod(to - from);
    seamSource = null;
    draw();
  }

  function startProof() {
    clearTrace();
    const analysis = analyze(state.n, state.edges);
    trial = { ...state, x: [...state.x] };
    animation = { kind: 'proof', analysis, elapsed: 0, last: null };
    prove.disabled = true;
    pause.disabled = false;
    root.dataset.proof = 'assigning';
    if (motion.matches) animate(0); else frame = requestAnimationFrame(animate);
  }

  function animateProof() {
    const { analysis, elapsed } = animation;
    const desired = motion.matches ? analysis.assignments.length : Math.min(analysis.assignments.length, Math.floor(elapsed / 470) + 1);
    if (proofStep < desired) {
      while (proofStep < desired) {
        const { vertex, value, edge } = analysis.assignments[proofStep++];
        trial.x[vertex] = value;
        if (edge !== null) {
          const [a, b] = state.edges[edge];
          selected = [Math.min(a, b), Math.max(a, b)];
        }
      }
      draw();
      routeLabel.textContent = `木をたどり、盤を ${proofStep} / ${state.n} 枚合わせた。`;
    }
    if (desired === analysis.assignments.length && (motion.matches || elapsed >= desired * 470)) {
      state = trial;
      trial = null;
      witness = analysis.cycles.find(cycle => cycle.sum !== 0) ?? null;
      if (witness) {
        const [a, b] = state.edges[witness.chord];
        selected = [Math.min(a, b), Math.max(a, b)];
      }
      animation = null;
      pause.disabled = true;
      prove.disabled = false;
      root.dataset.proof = witness ? 'obstructed' : 'matched';
      draw();
      routeLabel.textContent = witness
        ? `木は合わせられた。金色の輪を閉じると ${witness.sum} 目盛りのずれが残る。`
        : 'すべての縫い目が一致した。';
      return;
    }
    frame = requestAnimationFrame(animate);
  }

  function paintTrace(position, color, complete = false, passed = path.length - 1) {
    const p = points();
    const line = path.map(vertex => p[vertex].join(',')).join(' ');
    const traced = path.slice(0, passed + 1).map(vertex => p[vertex].join(','));
    if (position) traced.push(position.join(','));
    overlay.innerHTML =
      `<polyline points="${line}" fill="none" stroke="#efce88" stroke-width="3" stroke-dasharray="5 7" opacity=".7"/>
      <polyline points="${traced.join(' ')}" fill="none" stroke="#f3d58a" stroke-width="5" stroke-linecap="round"/>
      ${position ? `<circle cx="${position[0]}" cy="${position[1]}" r="${complete ? 20 : 12}" fill="${colors[color]}" stroke="#fff" stroke-width="3"/>` : ''}`;
  }

  function moveSeamDot(fraction, reversed) {
    const line = seam.querySelector('[data-carried-line]');
    const dot = seam.querySelector('[data-carried-dot]');
    if (!line || !dot) return;
    const at = line.getPointAtLength(line.getTotalLength() * (reversed ? 1 - fraction : fraction));
    dot.setAttribute('cx', at.x);
    dot.setAttribute('cy', at.y);
  }

  function animate(now) {
    if (!animation || paused) return;
    if (animation.last !== null) animation.elapsed += Math.min(80, now - animation.last) * speed;
    animation.last = now;
    if (animation.kind === 'proof') return animateProof();
    const { route } = animation;
    const phase = motion.matches ? route.steps.length : animation.elapsed / 410;
    const index = Math.floor(phase);
    root.dataset.walk = String(Math.min(index, route.steps.length));
    const total = route.steps[index - 1]?.total ?? 0;
    if (index >= route.steps.length) {
      paintTrace(points()[path.at(-1)], total, true);
      const final = route.steps.at(-1);
      selected = [Math.min(final.from, final.to), Math.max(final.from, final.to)];
      draw();
      drawSeam(state, { ...final, input: route.steps.at(-2)?.total ?? 0, output: final.total, complete: true });
      moveSeamDot(1, state.edges[findEdge(final.from, final.to)][0] !== final.from);
      seam.querySelector('[data-carried-dot]')?.setAttribute('fill', colors[final.total]);
      routeLabel.textContent = route.closed
        ? `出発点に帰りました。${total ? `${total} 目盛りのずれが残りました。` : 'ずれはありません。'}`
        : `終点まで運んだずれは ${total} 目盛り。`;
      animation = null;
      pause.disabled = true;
      return;
    }
    const { from, to } = route.steps[index];
    const a = points()[from], b = points()[to], fraction = phase - index;
    paintTrace(a.map((value, i) => value + (b[i] - value) * fraction), total, false, index);
    if (index !== animation.step) {
      animation.step = index;
      selected = [Math.min(from, to), Math.max(from, to)];
      draw();
      drawSeam(state, { from, to, input: total, output: route.steps[index].total });
      routeLabel.textContent = `${index} 本通過。ここまで ${total} 目盛り。`;
    }
    moveSeamDot(fraction, state.edges[findEdge(from, to)][0] !== from);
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

  function finishHighlight() {
    clearChanges();
    draw();
  }

  function edit(target) {
    clearTrace();
    if (target.hasAttribute('data-node')) {
      const before = defects(state);
      state = turn(state, Number(target.dataset.node), gauge);
      changes = defects(state).map((bad, index) =>
        bad === before[index] ? null : bad ? 'opened' : 'matched');
      if (changes.some(Boolean)) {
        triedTurn = true;
        const matched = changes.indexOf('matched');
        const changed = matched >= 0 ? matched : changes.indexOf('opened');
        selected = state.edges[changed].slice(0, 2).sort((a, b) => a - b);
        changeTimer = setTimeout(finishHighlight, 1000);
      }
    } else {
      const [u, v] = target.dataset.pair.split(',').map(Number);
      const index = findEdge(u, v);
      if (index < 0) {
        changes[state.edges.length] = 'joined';
        state.edges.push([u, v, 0]);
        changeTimer = setTimeout(finishHighlight, 1000);
      }
      else if (remove) state.edges.splice(index, 1);
      selected = [u, v];
      seamSource = null;
    }
    draw();
  }

  function attachPatch(pair) {
    const index = findEdge(...pair);
    if (index < 0) return;
    const [from, to] = state.edges[index];
    selected = pair;
    setSeam(state.x[from], state.x[to]);
    routeLabel.textContent = `二枚の現在色を重なりで合わせた。盤 ${from + 1} から盤 ${to + 1} への遷移を更新。`;
  }
  function graphPoint(event) {
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  }

  const on = (target, event, handler) => target.addEventListener(event, handler, { signal: events.signal });
  let pressed, seamDragging = false;
  const tapPin = target => {
    if (!target) return;
    const color = Number(target.dataset.color);
    if (target.dataset.end === 'source') {
      seamSource = color;
      seamNote.textContent = `${colorNames[color]}を、下のどの色に縫う？`;
    } else if (seamSource !== null) setSeam(seamSource, color);
  };
  on(seam, 'pointerdown', event => {
    const pin = event.target.closest('[data-end=source]');
    if (!pin || event.button !== 0 || !event.isPrimary) return;
    tapPin(pin);
    seamDragging = true;
    seam.setPointerCapture(event.pointerId);
  });
  on(seam, 'pointermove', event => {
    if (!seamDragging || !event.isPrimary) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(seam.getScreenCTM().inverse());
    seam.querySelector('[data-seam-drag]')?.setAttribute('d', `M ${38 + seamSource * 67},44 L ${point.x},${point.y}`);
  });
  on(seam, 'pointerup', event => {
    if (!seamDragging || !event.isPrimary) return;
    const pin = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-end=target]');
    seamDragging = false;
    seam.querySelector('[data-seam-drag]')?.setAttribute('d', '');
    if (pin && seam.contains(pin)) tapPin(pin);
  });
  on(seam, 'pointercancel', () => { seamDragging = false; seamSource = null; drawSeam(state); });
  on(seam, 'click', event => tapPin(event.target.closest('[data-end]')));
  on(seam, 'keydown', event => {
    const pin = event.target.closest('[data-end]');
    if (!pin) return;
    const selectedColor = Number(pin.dataset.color);
    if (['Enter', ' '].includes(event.key)) tapPin(pin);
    else if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      const n = mod(selectedColor + (event.key === 'ArrowRight' ? 1 : -1));
      seam.querySelector(`[data-end="${pin.dataset.end}"][data-color="${n}"]`)?.focus();
    } else return;
    event.preventDefault();
  });
  on(svg, 'pointerdown', event => {
    const patch = event.target.closest('[data-patch]');
    if (patch && event.isPrimary && event.button === 0) {
      clearTrace();
      const pair = patch.dataset.patch.split(',').map(Number);
      patchDrag = { pair, x: Number(patch.dataset.dropX), y: Number(patch.dataset.dropY), color: patch.getAttribute('fill') };
      svg.setPointerCapture(event.pointerId);
      return;
    }
    const node = event.target.closest('[data-node]');
    if (!node || !event.isPrimary || event.button !== 0) return;
    clearTrace();
    draw();
    pressed = node;
    dragging = true;
    svg.setPointerCapture(event.pointerId);
    addVertex(Number(node.dataset.node));
  });
  on(svg, 'pointermove', event => {
    if (patchDrag && event.isPrimary) {
      const at = graphPoint(event);
      const near = Math.hypot(at.x - patchDrag.x, at.y - patchDrag.y) < 35;
      overlay.innerHTML = `<circle cx="${patchDrag.x}" cy="${patchDrag.y}" r="22" fill="${near ? '#f4e5ad' : 'none'}" fill-opacity=".36" stroke="#f6cb70" stroke-dasharray="${near ? 'none' : '5 4'}" stroke-width="3"/>
        <circle cx="${at.x}" cy="${at.y}" r="17" fill="${patchDrag.color}" stroke="${near ? '#f6cb70' : '#fff'}" stroke-width="3"/>`;
      return;
    }
    if (!dragging || animation || !event.isPrimary) return;
    const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-node]');
    if (hit && svg.contains(hit) && !(path.length >= 4 && path[0] === path.at(-1))) addVertex(Number(hit.dataset.node));
  });
  on(svg, 'pointerup', event => {
    if (patchDrag && event.isPrimary) {
      const at = graphPoint(event);
      const { pair, x, y } = patchDrag;
      patchDrag = null;
      overlay.replaceChildren();
      if (Math.hypot(at.x - x, at.y - y) < 35) attachPatch(pair);
      else {
        draw();
        routeLabel.textContent = '色片を二つの布が重なる位置まで運ぶと貼れます。';
      }
      return;
    }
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
    const patch = event.target.closest('[data-patch]');
    if (patch && ['Enter', ' '].includes(event.key)) {
      event.preventDefault();
      attachPatch(patch.dataset.patch.split(',').map(Number));
      return;
    }
    const target = event.target.closest('[data-node],[data-pair]');
    if (event.key === 'Escape') { clearTrace(); draw(); return; }
    if (!target || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    if (event.shiftKey && target.hasAttribute('data-node')) {
      if (animation || (path.length >= 4 && path[0] === path.at(-1))) clearTrace();
      addVertex(Number(target.dataset.node));
    } else edit(target);
  });
  on(root.querySelector('[data-preset]'), 'change', event => {
    clearTrace();
    triedTurn = false;
    state = initial(event.target.value);
    selected = [0, 1];
    draw();
  });
  on(root.querySelector('[data-gauge]'), 'change', event => { clearChanges(); gauge = event.target.checked; draw(); });
  on(root.querySelector('[data-remove]'), 'change', event => { remove = event.target.checked; });
  on(root.querySelector('[data-reset]'), 'click', () => {
    clearTrace();
    triedTurn = false;
    state = initial();
    gauge = remove = false;
    selected = [0, 1];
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
  on(prove, 'click', startProof);
  on(root.querySelector('[data-speed]'), 'change', event => { speed = Number(event.target.value); });
  on(document, 'visibilitychange', () => { if (document.hidden && animation && !paused) togglePause(); });
  on(motion, 'change', () => { if (motion.matches && animation && !paused) animate(0); });
  draw();
  await math.render(root);
  root.dataset.ready = 'true';
  return { destroy() { cancelAnimationFrame(frame); clearTimeout(changeTimer); events.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
