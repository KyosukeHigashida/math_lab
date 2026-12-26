{
  const { id, mul, inv, conj, isId, fixed, pow, cycles, Chain, mapping, orbitOf, M24 } = Mathieu, S = SCENES, all = id();
  const $ = q => document.querySelector(q), stage = $('#stage'), TAU = 2 * Math.PI, NS = 'http://www.w3.org/2000/svg';
  const COL = ['#1f4fb0', '#d23a24', '#0f8a78', '#8b3fa0', '#c2267a', '#4b7d1a', '#7a4a21', '#3d6f8f'];
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  const fmt = n => n.toLocaleString('en-US');
  // 16個だけが動く対合。M24 に11,385個ある
  let seed; do { const g = new Chain(M24).random(), n = [2, 4, 6, 8, 10, 12].find(k => isId(pow(g, k))); seed = n && pow(g, n / 2); } while (!seed || fixed(seed) !== 8);
  const SWAPS = orbitOf(M24, seed, conj, g => g.join());

  // 状態: mark = 組として守るもの、pins = 留めた席、h = 見本の席から実際の席への対応、at[席] = 玉
  let mark = 'free', pins = [], h = id(), at = id(), chain, base, group, orb, seatOf;
  const layout = () => mark === 'free' ? (pins.length ? 'p' + Math.min(5, pins.length) : 'm24') : mark;
  const xy = s => S[layout()].pos[inv(h)[s]];
  const label = []; S.m24.order.forEach((s, i) => { label[s] = i + 1; });
  const beads = all.map(i => { const b = document.createElement('button'); b.className = 'bead'; b.textContent = label[i]; b.dataset.b = i; stage.append(b); return b; });
  const at2 = all.map(() => [0, 0]);            // いま画面に見えている位置
  let W = 1;
  const place = i => { const [x, y] = at2[i]; beads[i].style.transform = `translate(${(x + 1.1) / 2.2 * W}px,${(y + 1.1) / 2.2 * W}px)`; };
  const size = () => { W = stage.clientWidth; stage.style.setProperty('--d', W * .0875 + 'px'); all.forEach(place); };

  /* 動き。path(i, u) が玉 i の位置。途中で次の手が来たら、今の位置から始め直す */
  let raf = 0, goal = null;
  const ease = u => u < .5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2;
  function move(path, delay, dur, done) {
    cancelAnimationFrame(raf);
    const t0 = performance.now(), end = Math.max(...delay) + dur;
    goal = () => { all.forEach(i => { const p = path(i, 1); at2[i] = p; place(i); }); };
    if (calm.matches || document.hidden) { goal(); done?.(); return; }
    const step = t => {
      all.forEach(i => { at2[i] = path(i, ease(Math.min(1, Math.max(0, (t - t0 - delay[i]) / dur)))); place(i); });
      if (t - t0 < end) raf = requestAnimationFrame(step); else done?.();
    };
    raf = requestAnimationFrame(step);
  }
  function glide(delay = all.map(() => 0), dur = 900, bow = .16, done) {
    const from = at2.map(p => p.slice()), to = []; all.forEach(s => { to[at[s]] = xy(s); });
    move((i, u) => { const [a, b] = from[i], [c, d] = to[i], k = Math.sin(Math.PI * u) * bow; return [a + (c - a) * u - (d - b) * k, b + (d - b) * u + (c - a) * k]; }, delay, dur, done);
  }

  /* 盆の溝と糸 */
  let dished;
  function drawDishes() {
    const l = layout(); if (S[l].dishes === dished) return; dished = S[l].dishes;
    const old = [...$('#dishes').children], g = document.createElementNS(NS, 'g'); g.style.opacity = 0;
    g.innerHTML = dished.map(([x, y, r, d]) => d ? `<circle cx="${x}" cy="${y}" r="${d}" fill="var(--dish)"/>` : r ? `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="var(--dish)" stroke-width=".235"/>` : `<circle r=".15" fill="var(--dish)"/>`).join('');
    $('#dishes').append(g); g.getBoundingClientRect(); g.style.opacity = 1;
    old.forEach(o => { o.style.opacity = 0; setTimeout(() => o.remove(), 520); });
  }
  let fade = 0;
  function threads(p) {
    clearTimeout(fade);
    const cy = p ? cycles(p).filter(c => c.length > 1) : [];
    $('#threads').innerHTML = cy.some(c => c.length > 3) ? '' : cy.map(c => { const q = c.map(xy); return `<path d="M${q.map(v => v.join(' ')).join('L')}${c.length > 2 ? 'Z' : ''}" fill="none" stroke="var(--thread)" stroke-width=".014" stroke-linejoin="round" opacity=".75"/>`; }).join('');
  }
  const note = t => { $('#note').textContent = t; };
  let calmT = 0; const uncalm = () => { clearTimeout(calmT); beads.forEach(b => b.classList.remove('calm')); };

  /* 今の群で許された手 p を行う */
  function act(p, first) {
    const next = new Array(24); all.forEach(s => { next[p[s]] = at[s]; });
    const cy = cycles(p).filter(c => c.length > 1), delay = all.map(() => 0);
    if (first !== undefined) { cy.sort((a, b) => b.includes(first) - a.includes(first)); cy.forEach((c, i) => c.forEach(s => { delay[at[s]] = i ? 160 + i * 95 : 0; })); }
    at = next; threads(p); uncalm(); label2();
    glide(delay, 850, .2, () => { fade = setTimeout(threads, 900); });
    return 24 - fixed(p);
  }
  function rebuild() {
    base = mark === 'free' ? M24 : S[mark].gens.map(g => conj(g, h));
    chain = new Chain(base, pins); group = chain.order(pins.length);
    orb = chain.orbits(pins.length).filter(o => !pins.includes(o[0])).sort((a, b) => b.length - a.length);
    seatOf = []; orb.forEach((o, i) => o.forEach(s => { seatOf[s] = o.length > 1 ? i : -1; }));
  }
  const nodeNow = () => NODES.find(n => n.mark === mark && n.k === pins.length && (mark !== 'm12' || !pins.length || n.order === group && S.m12.mark.some(d => pins.every(p => d.includes(inv(h)[p])))));
  function label2() {
    all.forEach(s => {
      const b = beads[at[s]], pin = pins.includes(s), k = seatOf[s];
      b.className = 'bead' + (pin ? ' pin' : k < 0 ? ' still' : k === 1 ? ' k1' : k === 2 ? ' k2' : '');
      b.style.setProperty('--c', pin || k < 0 ? '' : COL[k % COL.length]);
      b.setAttribute('aria-pressed', pin); b.setAttribute('aria-label', `${label[at[s]]}番の玉${pin ? '、留めてある' : k < 0 ? '、動けない' : `、色${k + 1}`}`);
    });
  }
  function paint() {
    label2(); drawDishes();
    const n = nodeNow(), near = n || NODES.find(x => x.mark === mark && x.k === (mark === 'free' ? 5 : 0)), full = chain.order(0);
    $('#name').textContent = n ? (n.mark === 'free' && n.k || n.mark === 'm12' && n.k ? n.name.replace('留め', 'を留める') : n.name) : `${pins.length}個を留める`;
    $('#math').textContent = n ? n.math : group === 660 && mark === 'm12' ? 'L₂(11)' : '';
    $('#num').innerHTML = `${fmt(group)}<small>通りの動かし方</small>`;
    $('#calc').textContent = pins.length ? `${fmt(full)}${pins.map((p, i) => chain.lv[i].t.size).filter(x => x > 1).map(x => ' ÷ ' + x).join('')}` : mark !== 'free' ? `M₂₄ の ${fmt(244823040 / group)} 分の1` : '';
    $('#say').textContent = n ? n.say : group === 1 ? SAY.one : SAY.small;
    $('#deep').textContent = n ? n.deep : SAY.smallDeep;
    const up = new Set(); (function walk(x) { up.add(x.id); x.up.forEach(u => walk(NODES.find(y => y.id === u))); })(near);
    NODES.forEach(x => { x.el.setAttribute('aria-pressed', x === n); x.el.classList.toggle('near', !n && x === near); });
    document.querySelectorAll('#tree path').forEach(p => p.classList.toggle('on', up.has(p.dataset.a) && up.has(p.dataset.b)));
    $('#spin').disabled = !(S[layout()].spin && (mark === 'free' || !pins.length)); $('#unpin').disabled = !pins.length; $('#mix').disabled = group === 1;
    const as = $('#asSet button'), k = pins.length; as.hidden = !(mark === 'free' && k > 1 && k < 6);
    as.textContent = ['', '', 'この2個を、組として守る', 'この3個を、組として守る', 'この4個と残りを、皿として守る', 'この八つ組を、組として守る'][k] || '';
  }
  /* 見本の並びを今の席に合わせる。候補の中で玉の移動が少ないものを選ぶ */
  function align() {
    const l = layout(), pos = S[l].pos, k = Math.min(5, pins.length), std = mark === 'free' && k ? S[l].mark[0].slice(0, k) : [];
    if (mark === 'free' && !k) { h = id(); return; }
    const c = new Chain(M24, std), g0 = k && mark === 'free' ? mapping(M24, std, pins.slice(0, k)) : id();
    let best = 1 / 0;
    for (let t = 0; t < 160; t++) {
      const g = mul(c.random(std.length), g0); let d = 0;
      for (let s = 0; s < 24; s++) { const p = pos[s], q = at2[at[g[s]]]; d += Math.hypot(p[0] - q[0], p[1] - q[1]); }
      if (d < best) { best = d; h = g; }
    }
  }
  function go(newMark, newPins, keep) {
    const was = layout(), wasFirst = pins.slice(0, 5).join(); mark = newMark; pins = newPins;
    const same = keep || was === layout() && (mark !== 'free' || wasFirst === pins.slice(0, 5).join());
    if (!same) align();
    rebuild(); threads(); uncalm(); paint(); if (!same || at2[0][0] === 0) glide(undefined, 1000, .1);
  }
  function toggle(s) {
    if (pins.includes(s)) { go(mark, pins.filter(p => p !== s)); note('留めをはずしました。'); return; }
    if (seatOf[s] < 0) { note('この玉は、もう動けません。留めても何も変わりません。'); return; }
    const n = orb[seatOf[s]].length; go(mark, [...pins, s]);
    note(`${label[at[s]]}番を留めました。行けた席が${n}か所あったので、動かし方は${n}分の1に。`);
  }

  /* 玉 a を席 b へ移す手。動く玉がいちばん少ないものを探す */
  function moving(a, b) {
    if (a === b || seatOf[a] < 0 || seatOf[a] !== seatOf[b] || pins.includes(a) || pins.includes(b)) return null;
    const ok = SWAPS.filter(g => g[a] === b && pins.every(p => g[p] === p) && chain.has(g));
    if (ok.length) return ok[Math.floor(Math.random() * ok.length)];
    const c = new Chain(chain.gens(pins.length), [a]), u = c.lv[0].t.get(b); let best = null;
    for (let i = 0; i < 400; i++) { const g = mul(c.random(1), u); if (!best || fixed(g) > fixed(best)) best = g; }
    return best;
  }
  function told(p, n) {
    if (n === 16 && fixed(p) === 8) { note(pins.length ? `${n}個が動き、留めた玉を入れて8個が残りました。この8個も八つ組です。` : `動いたのは${n}個。動かなかった8個が「八つ組」です。`);
      const still = all.filter(s => p[s] === s).map(s => at[s]); calmT = setTimeout(() => { still.forEach(i => beads[i].classList.add('calm')); calmT = setTimeout(uncalm, 3200); }, calm.matches ? 0 : 1500); }
    else note(`いっしょに${n}個が動きました。${orb.filter(o => o.length > 1).length > 1 ? '違う色の席へ移った玉はありません。' : ''}`);
  }
  let held = null, picked = null;
  const near = (x, y) => { let b = null, d = .15; all.forEach(s => { const p = xy(s), e = Math.hypot(p[0] - x, p[1] - y); if (e < d) { d = e; b = s; } }); return b; };
  const point = e => { const r = stage.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2.2 - 1.1, (e.clientY - r.top) / r.height * 2.2 - 1.1]; };
  const lights = p => beads.forEach((b, i) => b.classList.toggle('go', !!p && p[at.indexOf(i)] !== at.indexOf(i)));
  stage.addEventListener('pointerdown', e => {
    const b = e.target.closest('.bead'); if (!b || held || e.button) return;
    const i = +b.dataset.b; if (goal) { cancelAnimationFrame(raf); goal(); }
    threads(); uncalm(); b.setPointerCapture(e.pointerId);
    held = { i, s: at.indexOf(i), id: e.pointerId, x: e.clientX, y: e.clientY, drag: false, to: null, p: null };
  });
  stage.addEventListener('pointermove', e => {
    if (!held || e.pointerId !== held.id) return;
    if (!held.drag) { if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < 7) return;
      if (pins.includes(held.s) || seatOf[held.s] < 0) { note(pins.includes(held.s) ? SAY.pinned : 'この玉は、もう動けません。'); held.no = true; return; }
      held.drag = true; beads[held.i].classList.add('held'); }
    const q = point(e); at2[held.i] = q; place(held.i);
    const to = near(...q); if (to === held.to) return; held.to = to;
    held.p = to === null ? null : moving(held.s, to); threads(held.p); lights(held.p);
    if (to !== null && to !== held.s) note(held.p ? `ここへ移すと、${24 - fixed(held.p)}個が動きます。` : pins.includes(to) ? 'この席の玉は、留まっています。' : SAY.no);
  });
  const drop = (e, cancel) => {
    if (!held || e.pointerId !== held.id) return; const d = held; held = null; beads[d.i].classList.remove('held'); lights();
    if (cancel) { threads(); glide(undefined, 250, 0); return; }
    if (!d.drag) { if (!d.no) toggle(d.s); return; }
    if (d.p) told(d.p, act(d.p, d.s)); else { threads(); glide(undefined, 350, 0); }
  };
  stage.addEventListener('pointerup', e => drop(e)); stage.addEventListener('pointercancel', e => drop(e, true));
  // キー操作: Enter で留める。M で玉を持ち、行き先の玉で M
  stage.addEventListener('keydown', e => {
    const b = e.target.closest('.bead'); if (!b) return; const s = at.indexOf(+b.dataset.b);
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(s); }
    if (e.key === 'm' || e.key === 'M') {
      if (picked === null) { picked = s; note(`${label[at[s]]}番を持ちました。行き先の玉でもう一度 M キーを押します。`); }
      else { const p = moving(picked, s), a = picked; picked = null; if (p) told(p, act(p, a)); else note(SAY.no); }
    }
  });

  $('#mix').onclick = () => { let p, n = 0; do p = chain.random(pins.length); while (isId(p) && n++ < 50); const k = act(p); note(`${k}個が動きました。${pins.length ? '留めた玉はそのままです。' : mark === 'free' ? '八つ組は、みな別の八つ組へ移りました。' : '守っている形は、くずれていません。'}`); };
  $('#spin').onclick = () => {
    if (goal) { cancelAnimationFrame(raf); goal(); } const l = S[layout()], p = conj(l.spin, h), from = at2.map(q => q.slice()), stay = all.map(i => p[at.indexOf(i)] === at.indexOf(i)), next = [];
    all.forEach(s => { next[p[s]] = at[s]; }); at = next; threads(); uncalm(); label2();
    move((i, u) => { const a = stay[i] ? 0 : TAU * l.turn * u, [x, y] = from[i]; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; }, all.map(() => 0), 900);
    note('この並びのまま回すのも、許された手のひとつです。');
  };
  $('#unpin').onclick = () => { go(mark, []); note('留めをはずしました。'); };
  $('#reset').onclick = () => { mark = 'free'; pins = []; h = id(); at = id(); rebuild(); threads(); uncalm(); paint(); glide(undefined, 1000, .1); note(SAY.start); };
  $('#asSet button').onclick = () => { const k = pins.length; go(['', '', 'pair', 'triple', 'sextet', 'octad'][k], [], true); note('留めをはずし、組の形だけを守ります。動かし方が増えました。'); };
  function visit(n) {
    let p = [];
    if (n.mark === 'free') { p = mark === 'free' ? pins.slice(0, n.k) : []; for (const s of all.map(i => S.m24.order[i * 5 % 24])) if (p.length < n.k && !p.includes(s)) p.push(s); }
    else if (n.k) { if (mark !== 'm12') { pins = []; mark = 'm12'; align(); } p = S.m12.mark[0].slice(0, n.k).map(s => h[s]); go('m12', p, true); glide(undefined, 1000, .1); }
    if (!(n.mark !== 'free' && n.k)) go(n.mark, p);
    note(n.k ? `${n.k}個を留めました。まぜても、留めた玉は動きません。` : n.id === 'm24' ? SAY.start : '席を組みかえました。まぜて、何が守られるか見てください。');
    if (innerWidth <= 820) stage.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
  }

  /* 家系図。行は動かし方の多い順 */
  const tree = $('#tree'), X = n => ({ m24: 50, pair: 28.6, triple: 20.5, octad: 37, sextet: 45, trio: 52.5, l23: 84.5, l7: 93 })[n.id] ?? (n.col ? 68 : 9.5), Y = n => 24 + n.row * 27.2;
  NODES.forEach(n => { const b = document.createElement('button'); n.el = b; if (n.big) { b.className = 'big'; const m = document.createElement('b'); m.textContent = n.math; b.append(m); } b.append(n.tag || n.name); b.style.cssText = `left:${X(n)}%;top:${Y(n)}px`; b.onclick = () => visit(n); b.setAttribute('aria-label', `${n.name}、${n.math}、${fmt(n.order)}通り`); tree.append(b); });
  const wires = () => { const w = tree.clientWidth; if (!w) return; $('#tree svg').innerHTML = NODES.flatMap(n => n.up.map(u => { const a = NODES.find(x => x.id === u), x1 = X(a) * w / 100, y1 = Y(a), x2 = X(n) * w / 100, y2 = Y(n); const r = 14, k = Math.sign(x2 - x1), d = Math.abs(x2 - x1) < 1 ? `V${y2}` : a.id === 'm24' ? `H${x2 - k * r}Q${x2} ${y1} ${x2} ${y1 + r}V${y2}` : `V${y2 - r}Q${x1} ${y2} ${x1 + k * r} ${y2}H${x2}`; // 線がほかの札の裏を通らないように折る
    return `<path data-a="${a.id}" data-b="${n.id}" d="M${x1} ${y1}${d}"/>`; })).join(''); if (chain) paint(); };

  rebuild(); all.forEach(s => { at2[at[s]] = xy(s).slice(); }); wires(); paint(); size(); note(SAY.start);
  const ro = new ResizeObserver(() => { size(); wires(); }); ro.observe(stage); ro.observe(tree);
}
