{
  const { id, mul, inv, conj, isId, fixed, pow, cycles, Chain, mapping, orbitOf, M24 } = Mathieu, S = SCENES, all = id();
  const $ = q => document.querySelector(q), stage = $('#stage'), TAU = 2 * Math.PI, NS = 'http://www.w3.org/2000/svg';
  const COL = ['#1f4fb0', '#d23a24', '#0f8a78', '#8b3fa0', '#c2267a', '#4b7d1a', '#7a4a21', '#3d6f8f'];
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  const fmt = n => n.toLocaleString('en-US');
  // 16個だけが動く対合。M24 に11,385個ある
  let seed; do { const g = new Chain(M24).random(), n = [2, 4, 6, 8, 10, 12].find(k => isId(pow(g, k))); seed = n && pow(g, n / 2); } while (!seed || fixed(seed) !== 8);
  const SWAPS = orbitOf(M24, seed, conj, g => g.join());

  /* 八つ組の表。759組を席の番号の組で持ち、24ビットの数でも引けるようにする */
  const OCT = orbitOf(M24, S.octad.mark[0], Mathieu.actSet, Mathieu.setKey).map(o => o.slice()).sort((a, b) => a.map((x, i) => x - b[i]).find(x => x) || 0);
  const bits = o => o.reduce((n, s) => n | 1 << s, 0), OB = OCT.map(bits), CARD = new Map(OB.map((b, i) => [b, i]));
  const pop = n => { let c = 0; for (; n; n &= n - 1) c++; return c; };
  // 場面1: 選んだ席 picks。場面2: ref = 最後に表が無事だった並び、watch = 目で追う組
  let step = 1, picks = [], ref = id(), watch = null, moved = false;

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
  /* 場面2: ref からここまでの動きと、こわれた組 */
  const since = () => { const p = []; ref.forEach((b, s) => { p[s] = at.indexOf(b); }); return p; };
  const land = (p, i) => OCT[i].reduce((n, s) => n | 1 << p[s], 0);
  function label1() {
    const full = picks.length === 5 ? OCT.find(o => picks.every(s => o.includes(s))) : null, p = step === 2 ? since() : null;
    const seats = p && watch !== null ? OCT[watch].map(s => p[s]) : full, ok = !p || watch === null || CARD.has(land(p, watch)), want = ok ? null : nearestCard(land(p, watch));
    all.forEach(s => {
      const b = beads[at[s]], pick = step === 1 && picks.includes(s), mate = seats?.includes(s) && !pick, out = want !== null && mate && !OCT[want].includes(s);
      b.className = 'bead' + (pick || mate && !ok ? ' k1' : mate ? ' k2' : '') + (out ? ' out' : '');
      b.style.setProperty('--c', pick || mate && !ok ? COL[1] : mate ? COL[2] : COL[0]);
      if (step === 1) b.setAttribute('aria-pressed', pick); else b.removeAttribute('aria-pressed');
      b.setAttribute('aria-label', `${label[at[s]]}番の玉${pick ? '、選んだ' : mate ? '、注目している組' : ''}`);
    });
    shape(seats, ok, want === null ? [] : OCT[want].filter(s => !seats.includes(s)));
    drawWall();
  }
  const nearestCard = b => { let k = null, n = 0; OB.forEach((o, i) => { const c = pop(o & b); if (c > n) { n = c; k = i; } }); return k; };
  const turnOf = s => Math.atan2(S.m24.pos[s][1], S.m24.pos[s][0]), ringSort = o => o.slice().sort((a, b) => turnOf(a) - turnOf(b));
  function shape(o, ok, miss) {
    const c = ok ? 'var(--you)' : 'var(--bad)';
    $('#shape').innerHTML = (o ? `<path d="M${ringSort(o).map(s => xy(s).join(' ')).join('L')}Z" fill="${c}" fill-opacity=".16" stroke="${c}" stroke-width=".018" stroke-linejoin="round" ${ok ? '' : 'stroke-dasharray=".05 .03"'}/>` : '') + miss.map(s => `<circle cx="${xy(s)[0]}" cy="${xy(s)[1]}" r=".135" fill="none" stroke="var(--you)" stroke-width=".025" stroke-dasharray=".04 .03"/>`).join('');
  }
  /* 表の絵。一つの八角形が一つの八つ組。盆と同じ向きの小さな写し */
  const wall = $('#wall'); let CW = 33, CH = 23;
  function drawWall() {
    if (step === 3) return; const w = wall.clientWidth; CW = innerWidth <= 820 ? 60 : 33; CH = Math.ceil(759 / CW); wall.style.aspectRatio = CW + '/' + CH; const hh = w * CH / CW, k = Math.min(3, devicePixelRatio || 1); if (!w) return;
    wall.width = w * k; wall.height = hh * k; const g = wall.getContext('2d'), css = v => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; };
    const ok = css('--ok'), bad = css('--bad'), faint = css('--faint'), you = css('--you'), p = step === 2 ? since() : null, m = bits(picks), full = picks.length === 5;
    g.scale(k, k); g.lineJoin = 'round'; let live = 0, broke = 0; const c = w / CW, big = [];
    OCT.forEach((o, i) => {
      const x = (i % CW + .5) * c, y = ((i / CW | 0) + .5) * c, fit = p ? CARD.has(land(p, i)) : (OB[i] & m) === m; fit ? live++ : broke++;
      const path = (r, X = x, Y = y) => { g.beginPath(); ringSort(p ? o.map(s => p[s]) : o).forEach(s => { const q = S.m24.pos[s]; g.lineTo(X + q[0] / .9 * r, Y + q[1] / .9 * r); }); g.closePath(); };
      if (p ? watch === i : fit && full) big.push(() => { const R = Math.max(12, c * 1.5), X = Math.min(w - R - 2, Math.max(R + 2, x)), Y = Math.min(hh - R - 2, Math.max(R + 2, y)); g.fillStyle = css('--tray'); g.strokeStyle = fit ? you : bad; g.lineWidth = 2.5; g.beginPath(); g.arc(X, Y, R, 0, TAU); g.fill(); g.stroke(); path(R * .84, X, Y); g.fillStyle = fit ? you : bad; g.fill(); });
      path(c * .43);
      if (p && !fit) { g.strokeStyle = bad; g.lineWidth = 1; g.stroke(); } else { g.fillStyle = fit ? ok : faint; g.fill(); }
    });
    big.forEach(f => f());
    $('#tally').innerHTML = p ? `<b>${live}</b>組は無事${broke ? `<span class="bad"><b>${broke}</b>組がこわれた</span>` : '。ひとつもこわれていません'}` : picks.length ? `選んだ${picks.length}個がそろって入る組は<b style="margin-left:6px">${live}</b>組` : '<b>759</b>組';
    return broke;
  }
  const probe = document.createElement('i'); probe.hidden = true; document.body.append(probe);
  function label2() {
    if (step < 3) return label1();
    $('#shape').innerHTML = '';
    all.forEach(s => {
      const b = beads[at[s]], pin = pins.includes(s), k = seatOf[s];
      b.className = 'bead' + (pin ? ' pin' : k < 0 ? ' still' : k === 1 ? ' k1' : k === 2 ? ' k2' : '');
      b.style.setProperty('--c', pin || k < 0 ? '' : COL[k % COL.length]);
      b.setAttribute('aria-pressed', pin); b.setAttribute('aria-label', `${label[at[s]]}番の玉${pin ? '、留めてある' : k < 0 ? '、動けない' : `、色${k + 1}`}`);
    });
  }
  /* 守るものを一段ずつ足し、残る動かし方を対数の長さで並べる */
  function ladder(n) {
    const rows = [['何も守らない', 6.204484017332394e23, '', '約6204垓']]; let broke = false;
    if (step === 2) broke = since().some((_, i, p) => i === 0 && OCT.some((o, j) => !CARD.has(land(p, j))));
    rows.push(['八つ組の表', 244823040, 'M₂₄']);
    if (step === 3) {
      if (mark !== 'free') rows.push([KEEP[mark], chain.order(0), NODES.find(x => x.mark === mark && !x.k).math]);
      pins.forEach((s, i) => { const o = chain.order(i + 1), x = NODES.find(y => y.mark === mark && y.k === i + 1 && y.order === o); rows.push([`${label[at[s]]}番の玉を、動かさない`, o, mark !== 'free' && i + 1 === pins.length && !n ? '' : x?.math || '']); });
    }
    const now = broke ? 0 : rows.length - 1;
    $('#ladder').innerHTML = rows.map(([t, v, m, f], i) => `<li class="${i === now ? 'now' : ''}" style="--w:${Math.max(.8, Math.log10(v) / 23.8 * 100)}%"><span>${i > 1 ? '＋ ' : ''}${t}${m ? `<small>${m}</small>` : ''}</span><span><strong>${f || fmt(v)}</strong>通り</span></li>`).join('');
  }
  function paint() {
    label2(); drawDishes();
    if (step < 3) { ladder(); return; }
    const n = nodeNow(), near = n || NODES.find(x => x.mark === mark && x.k === (mark === 'free' ? 5 : 0));
    ladder(n);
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
  /* 場面1と2 */
  function show(k) {
    if (goal) { cancelAnimationFrame(raf); goal(); }
    if (step === 2) at = ref.slice();
    const was = step; step = k; document.body.dataset.step = k; document.querySelectorAll('#steps button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === k));
    if (k < 3) { mark = 'free'; pins = []; h = id(); picks = []; watch = null; ref = at.slice(); moved = false; }
    rebuild(); threads(); uncalm(); paint(); glide(undefined, 700, .1); buttons(); size(); wires();
    note(k === 1 ? SAY.pick : k === 2 ? SAY.break : SAY.start);
    $('#wallcap').textContent = `小さな八角形ひとつが、八つ組ひとつ。盆の8つの席を結んだ形です。押すと、${k === 1 ? 'その組が盆に出ます' : 'その組の8個を目で追えます'}。`;
    $('#rule').textContent = k === 2 ? 'ルールはひとつ。八つ組の席にいた8個は、動いた後も、そろって八つ組の席に着くこと。' : k === 3 ? '八つ組の表に加えて、守るものを足します。足すほど動かし方は減り、残った動かし方の集まりが部分群です。' : '八つ組の表には、ふしぎな性質があります。どの5個を選んでも、その5個が入る八つ組は、ちょうど1組です。';
  }
  const bad = () => { const p = since(); return OCT.map((_, i) => i).filter(i => !CARD.has(land(p, i))); };
  function buttons() {
    if (step === 1) { $('#again').disabled = !picks.length; document.querySelector('[data-for="1"] .next').classList.toggle('main', picks.length === 5); }
    if (step === 2) { const b = bad().length; $('#mend').disabled = !b; $('#undo').disabled = !b; $('#mend').classList.toggle('main', !moved || b > 0); document.querySelector('[data-for="2"] .next').classList.toggle('main', moved && !b); }
  }
  function pick(s) {
    if (picks.length === 5 && !picks.includes(s)) picks = [];
    picks = picks.includes(s) ? picks.filter(x => x !== s) : [...picks, s];
    label1(); buttons(); const k = picks.length, left = OB.filter(b => (b & bits(picks)) === bits(picks)).length;
    note(!k ? SAY.pick : k < 5 ? `${k}個目。${k > 1 ? 'そろって' : 'この玉が'}入る八つ組は、${left}組。あと${5 - k}個選んでください。` : 'たった1組に決まりました。緑の3個が仲間です。別の5個でも、必ず1組だけに決まります。');
  }
  function follow(i) { watch = i; label1(); }
  /* ルールを無視した動き q。こわれた組のうち、いちばん惜しいものを見せる */
  function wild(q, text) {
    const next = []; all.forEach(s => { next[q[s]] = at[s]; }); at = next; const b = bad(), p = since();
    if (b.length) { let best = -1; b.forEach(i => { const l = land(p, i), c = pop(OB[nearestCard(l)] & l); if (c > best) { best = c; watch = i; } }); }
    label2(); paint(); buttons(); glide(undefined, 700, .2); note(text(b.length, b.length && pop(OB[nearestCard(land(p, watch))] & land(p, watch))));
  }
  const told2 = (n, near) => !n ? 'もとの並びに戻り、ひとつもこわれていません。' : near === 7 ? `反則です。${n}組がこわれました。赤い8個は、1個だけ八つ組の席からはみ出しています。` : `反則です。${n}組がこわれました。赤い8個は、もうどの八つ組の席にも合いません。`;
  /* p に近い、ルールどおりの手。入れ替えた玉の行き先をなるべく変えない */
  function nearest(p) {
    const out = all.filter(s => p[s] !== s), same = g => all.reduce((n, s) => n + (g[s] === p[s]) + (p[s] !== s && g[s] === p[s] ? 3 : 0), 0);
    if (out.length === 2) return SWAPS.filter(g => g[out[0]] === out[1])[Math.random() * 330 | 0];
    let best = null, top = -1;
    for (let t = 0; t < 30; t++) {
      const rest = all.filter(s => !out.includes(s)).sort(() => Math.random() - .5), pts = [...out.slice().sort(() => Math.random() - .5), ...rest].slice(0, 5), g0 = mapping(M24, pts, pts.map(s => p[s])), c = new Chain(M24, pts);
      for (let j = 0; j < 40; j++) { const g = mul(c.random(5), g0), n = same(g); if (!isId(g) && n > top) { top = n; best = g; } }
    }
    return best;
  }
  function mend() {
    const p = since(), g = nearest(p), n = all.filter(s => p[s] !== g[s]).length, next = []; ref.forEach((b, s) => { next[g[s]] = b; });
    at = next; const w = watch; label1(); $('#shape').innerHTML = ''; moved = true;
    glide(undefined, 1300, .2, () => { if (step !== 2 || at !== next) return; if (w !== null) shape(OCT[w].map(s => g[s]), true, []); });
    note(`直りました。ほかの${n}個もいっしょに動くと、759組すべてが、また八つ組の席に着きます。`);
    // ここからの動きは、新しい並びを出発点にする。見ている組も、移った先の組に付けかえる
    if (w !== null) watch = CARD.get(land(g, w)); ref = at.slice(); paint(); $('#shape').innerHTML = ''; buttons();
  }
  function told(p, n) {
    if (n === 16 && fixed(p) === 8) { note(pins.length ? `${n}個が動き、留めた玉を入れて8個が残りました。この8個も八つ組です。759組はすべて無事。` : `動いたのは${n}個。動かなかった8個は、八つ組です。759組はすべて無事。`);
      const still = all.filter(s => p[s] === s).map(s => at[s]); calmT = setTimeout(() => { still.forEach(i => beads[i].classList.add('calm')); calmT = setTimeout(uncalm, 3200); }, calm.matches ? 0 : 1500); }
    else note(`いっしょに${n}個が動きました。${orb.filter(o => o.length > 1).length > 1 ? '違う色の席へ移った玉はありません。' : ''}`);
  }
  let held = null, picked = null;
  const near = (x, y) => { let b = null, d = .15; all.forEach(s => { const p = xy(s), e = Math.hypot(p[0] - x, p[1] - y); if (e < d) { d = e; b = s; } }); return b; };
  const point = e => { const r = stage.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2.2 - 1.1, (e.clientY - r.top) / r.height * 2.2 - 1.1]; };
  const lights = p => beads.forEach((b, i) => b.classList.toggle('go', !!p && p[at.indexOf(i)] !== at.indexOf(i)));
  stage.addEventListener('pointerdown', e => {
    const b = e.target.closest('.bead'); if (!b || held || e.button) return;
    const i = +b.dataset.b; if (step === 1) return; if (goal) { cancelAnimationFrame(raf); goal(); }
    threads(); uncalm(); b.setPointerCapture(e.pointerId);
    held = { i, s: at.indexOf(i), id: e.pointerId, x: e.clientX, y: e.clientY, drag: false, to: null, p: null };
  });
  stage.addEventListener('click', e => { const b = e.target.closest('.bead'); if (b && step === 1 && e.detail) pick(at.indexOf(+b.dataset.b)); });
  stage.addEventListener('pointermove', e => {
    if (!held || e.pointerId !== held.id) return;
    if (!held.drag) { if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < 7) return;
      if (step === 3 && (pins.includes(held.s) || seatOf[held.s] < 0)) { note(pins.includes(held.s) ? SAY.pinned : 'この玉は、もう動けません。'); held.no = true; return; }
      held.drag = true; $('#shape').innerHTML = ''; beads[held.i].classList.add('held'); }
    const q = point(e); at2[held.i] = q; place(held.i);
    const to = near(...q); if (to === held.to) return; held.to = to;
    if (step === 2) { beads.forEach((b, i) => b.classList.toggle('go', to !== null && to !== held.s && at[to] === i)); return; }
    held.p = to === null ? null : moving(held.s, to); threads(held.p); lights(held.p);
    if (to !== null && to !== held.s) note(held.p ? `ここへ移すと、${24 - fixed(held.p)}個が動きます。` : pins.includes(to) ? 'この席の玉は、留まっています。' : SAY.no);
  });
  const drop = (e, cancel) => {
    if (!held || e.pointerId !== held.id) return; const d = held; held = null; beads[d.i].classList.remove('held'); lights();
    if (step === 2) { if (!cancel && d.drag && d.to !== null && d.to !== d.s) { const q = id(); q[d.s] = d.to; q[d.to] = d.s; wild(q, told2); } else { label1(); glide(undefined, 250, 0); if (!d.drag) note(SAY.break); } return; }
    if (cancel) { threads(); glide(undefined, 250, 0); return; }
    if (!d.drag) { if (!d.no) toggle(d.s); return; }
    if (d.p) told(d.p, act(d.p, d.s)); else { threads(); glide(undefined, 350, 0); }
  };
  stage.addEventListener('pointerup', e => drop(e)); stage.addEventListener('pointercancel', e => drop(e, true));
  // キー操作: Enter で留める。M で玉を持ち、行き先の玉で M
  stage.addEventListener('keydown', e => {
    const b = e.target.closest('.bead'); if (!b) return; const s = at.indexOf(+b.dataset.b);
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (step === 1) pick(s); else if (step === 3) toggle(s); }
    if (step > 1 && (e.key === 'm' || e.key === 'M')) {
      if (picked === null) { picked = s; note(`${label[at[s]]}番を持ちました。行き先の玉でもう一度 M キーを押します。`); }
      else if (step === 2) { const q = id(); q[picked] = s; q[s] = picked; picked = null; wild(q, told2); }
      else { const p = moving(picked, s), a = picked; picked = null; if (p) told(p, act(p, a)); else note(SAY.no); }
    }
  });

  document.querySelectorAll('#steps button,.next').forEach(b => { b.onclick = () => { show(+b.dataset.s); if (innerWidth <= 820) $('#steps').scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' }); }; });
  $('#again').onclick = () => { picks = []; label1(); buttons(); note(SAY.pick); };
  $('#mend').onclick = mend;
  $('#wild').onclick = () => { const q = id(); for (let i = 23; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [q[i], q[j]] = [q[j], q[i]]; } wild(q, n => `でたらめにまぜると、759組のうち${n}組がこわれました。ルールを守るほうが、ずっとめずらしいのです。`); };
  $('#undo').onclick = () => { at = ref.slice(); watch = null; paint(); buttons(); glide(undefined, 700, .1); note(SAY.break); };
  wall.onclick = e => {
    const r = wall.getBoundingClientRect(), i = Math.floor((e.clientX - r.left) / r.width * CW) + CW * Math.floor((e.clientY - r.top) / r.height * CH); if (!OCT[i]) return;
    if (step === 1) { picks = OCT[i].slice(0, 5); label1(); buttons(); note('この八つ組を盆に出しました。赤い5個を選ぶと、緑の3個が決まります。'); }
    else { follow(i); const p = since(), l = land(p, i); note(CARD.has(l) ? 'この8個は無事です。そろって八つ組の席にいます。' : `この8個は、${pop(OB[nearestCard(l)] & l)}個までしか八つ組の席に合っていません。`); }
  };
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
    return `<path data-a="${a.id}" data-b="${n.id}" d="M${x1} ${y1}${d}"/>`; })).join(''); if (chain && step === 3) paint(); };

  rebuild(); all.forEach(s => { at2[at[s]] = xy(s).slice(); }); size(); show(1);
  const ro = new ResizeObserver(() => { size(); wires(); drawWall(); }); ro.observe(stage); ro.observe(wall);
  new MutationObserver(() => drawWall()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => drawWall()); addEventListener('pageshow', () => drawWall());
  ro.observe(tree);
}
