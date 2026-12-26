{
  const { range, sort, edge, sides, open, finish, turned, reseat, possible, make, fano, eight, octads } = Steiner;
  const $ = q => document.querySelector(q), TAU = 2 * Math.PI, KANA = 'あいうえおかきくけこさしすせそたちつてとなにぬね', fmt = n => n.toLocaleString('en-US');
  const COL = ['#e03131', '#1971c2', '#f08c00', '#2f9e44', '#9c36b5', '#0c8599', '#e64980', '#5c4a00', '#4263eb', '#d9480f', '#66a80f', '#862e9c'], LEN = [['短い線', '#1971c2'], ['中くらいの線', '#f08c00'], ['長い線', '#2f9e44']];
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), stage = $('#stage');
  const name = p => `「${KANA[p]}」`, names = b => b.map(p => KANA[p]).join('・'), quote = b => `「${names(b)}」`;
  const ring = (n, r = .97) => range(n).map(i => [r * Math.sin(TAU * i / n), -r * Math.cos(TAU * i / n)]), withMid = n => [...ring(n - 1), [0, 0]];
  let step = 1, P = [], who = [], W = 1;
  const note = t => { $('#note').textContent = t; };
  const ln = (a, b, c, w, x = '') => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${x}/>`;
  const poly = (pts, c, x = '') => `<path d="M${pts.map(p => p.join(' ')).join('L')}Z" fill="${c}" stroke="${c}" stroke-linejoin="round" ${x}/>`;

  /* 席にすわる人。cls(p) が見た目を決める */
  function seats(n, d) {
    who.forEach(b => b.remove()); stage.style.setProperty('--d', d * 100 / 2.4 + '%');
    who = range(n).map(p => { const b = document.createElement('button'); b.textContent = KANA[p]; b.dataset.p = p; b.onclick = () => tap(p); stage.append(b); return b; }); stage.dataset.d = d; place();
  }
  function place() { W = stage.clientWidth; stage.style.setProperty('--d', stage.dataset.d / 2.4 * W + 'px'); who.forEach((b, p) => { b.style.transform = `translate(${(P[p][0] + 1.2) / 2.4 * W}px,${(P[p][1] + 1.2) / 2.4 * W}px)`; }); }
  const dress = (cls, on) => who.forEach((b, p) => { b.className = 'who ' + (cls(p) || ''); b.setAttribute('aria-label', KANA[p] + 'さん'); if (on) b.setAttribute('aria-pressed', on(p)); });
  let raf = 0;
  function run(ms, f, done) {
    cancelAnimationFrame(raf); if (calm.matches || document.hidden) { f(1); done?.(); return; }
    const t0 = performance.now(), go = t => { const u = Math.min(1, Math.max(0, (t - t0) / ms)); f(u < .5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2); if (u < 1) raf = requestAnimationFrame(go); else done?.(); }; raf = requestAnimationFrame(go);
  }
  function acts(list) { $('#acts').innerHTML = ''; list.forEach(([t, f, c, off]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = f; b.disabled = !!off; if (c === 'main') b.className = 'main'; else if (c !== undefined && c !== '') b.setAttribute('aria-pressed', c); $('#acts').append(b); }); }
  const side = h => { $('#side').innerHTML = h; };

  /* 1 組んでみる */
  let n1 = 7, teas = [], sel = [], hint = null, tidy = false, clash = null;
  const total = n => n * (n - 1) / 6, colorOf = i => COL[i % COL.length], met = (a, b) => teas.findIndex(t => t.includes(a) && t.includes(b));
  function draw1(fresh) {
    const used = new Set(teas.flatMap(t => sides(n1, t)));
    let g = ''; range(n1).forEach(a => { for (let b = a + 1; b < n1; b++) if (!used.has(edge(n1, a, b))) g += ln(P[a], P[b], '#b9aca7', .014, 'stroke-dasharray=".03 .035"'); });
    if (sel.length === 2) g += ln(P[sel[0]], P[sel[1]], '#2b0d08', .03);
    $('#lines').innerHTML = g;
    $('#shapes').innerHTML = teas.map((t, i) => poly(t.map(p => P[p]), colorOf(i), `fill-opacity=".2" stroke-width=".034" ${fresh === i && !calm.matches ? 'pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"><animate attributeName="stroke-dashoffset" from="1" to="0" dur=".6s" fill="freeze"/></path' : ''}`).replace('</path/>', '</path>')).join('');
    $('#top').innerHTML = clash ? ln(P[clash[0]], P[clash[1]], '#c81e1e', .06) : '';
  }
  function look1() {
    const done = teas.length === total(n1), left = open(n1, teas);
    dress(p => clash?.includes(p) ? 'bad' : sel.includes(p) ? 'sel' : hint?.includes(p) ? 'hint' : sel.length && sel.some(q => met(p, q) >= 0) ? 'dim' : '', p => sel.includes(p));
    const rest = n1 * (n1 - 1) / 2 - teas.length * 3, all = n1 * (n1 - 1) / 2;
    side(`<h2>のこりの線</h2><p><span class="big">${rest}</span>本 / ${all}本</p><div class="bar"><i style="width:${100 - rest / all * 100}%"></i></div>
      <h2>開いたお茶会 ${teas.length}回</h2><div class="chips">${teas.map((t, i) => `<button data-t="${i}" aria-label="${names(t)}の会を取り消す"><i style="--c:${colorOf(i)}"></i>${names(t)}</button>`).join('') || '<p>まだありません。3人が決まると、ここに並びます。</p>'}</div>${teas.length ? '<p>押すと、その会を取り消せます。</p>' : ''}
      <details><summary>くわしく</summary><p class="copy">線1本が「二人の出会い」です。3人でお茶をすると、出会いが3つ、つまり線が3本いっぺんに塗れます。${n1}人なら線は全部で${all}本。${possible(n1) ? `${all} ÷ 3 = ${total(n1)}回で、ぴったり塗りつぶせるはずです。` : 'ぴったり塗りつぶせるかどうか、試してみてください。'}</p></details>`);
    $('#side').querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { teas.splice(+b.dataset.t, 1); sel = []; hint = clash = null; if (tidy) home(); say1(); draw1(); look1(); }; });
    if (done) acts([tidy ? ['もう一度組む', start1, ''] : ['席を並べかえて、形を見る', neat, 'main'], ['次へ：回してみる', () => show(2), tidy ? 'main' : '']]);
    else acts([['ひとつ戻す', () => { if (sel.length) sel.pop(); else teas.pop(); hint = clash = null; draw1(); look1(); say1(); }, '', !teas.length && !sel.length], possible(n1) ? ['ヒント', help, !left.length ? 'main' : ''] : ['なぜできない？', () => show(3), !left.length ? 'main' : ''], ['最初から', start1, '', !teas.length && !sel.length], ...(n1 !== 7 ? [['7人に戻る', () => { n1 = 7; start1(); }, '']] : [])]);
  }
  const say1 = () => note(sel.length ? `${quote(sel)}。あと${3 - sel.length}人選んでください。うすい人とは、もう会っています。` : teas.length ? '次の3人を選んでください。' : '最初のお茶会です。円卓の3人を、順に押してください。');
  function start1() { cancelAnimationFrame(raf); teas = []; sel = []; hint = clash = null; tidy = false; P = ring(n1); seats(n1, n1 > 7 ? .24 : .27); goal1(); draw1(); look1(); say1(); }
  const goal1 = () => { $('#goal').textContent = `${n1}人が、3人ずつでお茶をします。どの二人も、ちょうど一度だけ同じ会に入るように、組み合わせを決めてください。`; };
  function home() { tidy = false; P = ring(n1); place(); }
  function tap1(p) {
    if (teas.length === total(n1)) return; hint = null; clash = null;
    if (sel.includes(p)) { sel = sel.filter(x => x !== p); draw1(); look1(); say1(); return; }
    const q = sel.find(q => met(p, q) >= 0);
    if (q !== undefined) { clash = [p, q]; draw1(); look1(); note(`${name(p)}と${name(q)}は、もう${quote(teas[met(p, q)])}の会で会っています。二度目はなしです。`); return; }
    sel.push(p);
    if (sel.length < 3) { draw1(); look1(); say1(); return; }
    teas.push(sort(sel)); sel = []; draw1(teas.length - 1); look1();
    if (teas.length === total(n1)) note(`完成です！ ${teas.length}回のお茶会で、どの二人もちょうど一度ずつ会えました。線は1本も余らず、重なりもありません。`);
    else if (!open(n1, teas).length) note(`ゆきどまりです。灰色の線が${n1 * (n1 - 1) / 2 - teas.length * 3}本のこりましたが、もう三角形を作れません。${possible(n1) ? '戻すか、ヒントを使ってください。' : `実は${n1}人では、どう組んでも完成しません。`}`);
    else note(`${quote(teas.at(-1))}の会で、線を3本塗りました。次の3人を選んでください。`);
  }
  function help() {
    sel = []; clash = null; let f = finish(n1, teas), cut = [];
    while (!f) { cut.unshift(teas.pop()); f = finish(n1, teas); }
    if (cut.length) { hint = null; note(`いまの組み方では完成しないので、後から足した会を${cut.length}つはずしました。ここからなら最後まで行けます。`); }
    else { hint = f[0]; note(`緑の点線の3人、${quote(hint)}はどうでしょう。`); }
    draw1(); look1();
  }
  /* 完成した表を、回転の見える席に並べかえる */
  function neat() {
    const to = reseat(n1, teas), from = P.map(p => p.slice()), goal = n1 === 7 ? ring(7) : withMid(9); tidy = true; acts([]);
    run(1600, u => { P = from.map((p, i) => p.map((v, k) => v + (goal[to[i]][k] - v) * u)); place(); draw1(); }, () => { look1(); note(n1 === 7 ? '組み合わせは変えず、席だけ並べかえました。7つとも、同じ形の三角形です。ひとつを7回まわしただけだったのです。' : '組み合わせは変えず、席だけ並べかえました。同じ形の三角形が8つと、真ん中を通る会が4つです。'); });
  }

  /* 2 回してみる */
  let tri = [0, 1, 2], turns = 0, ang = 0;
  const len = (a, b) => { const d = Math.abs(a - b); return Math.min(d, 7 - d) - 1; }, spun = k => tri.map(x => (x + k) % 7);
  const turnPt = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  function draw2() {
    const cnt = new Map(); range(turns).forEach(k => sides(7, spun(k)).forEach(e => cnt.set(e, (cnt.get(e) || 0) + 1)));
    let g = '', top = ''; range(7).forEach(a => { for (let b = a + 1; b < 7; b++) { const c = cnt.get(edge(7, a, b)) || 0; if (!c) g += ln(P[a], P[b], '#b9aca7', .014, 'stroke-dasharray=".03 .035"'); else if (c === 1) top += ln(P[a], P[b], LEN[len(a, b)][1], .036); else top += ln(P[a], P[b], '#c81e1e', .085) + ln(P[a], P[b], '#fff', .03); } });
    $('#lines').innerHTML = g; $('#shapes').innerHTML = range(turns).map(k => poly(spun(k).map(p => P[p]), LEN[0][1], 'stroke="none" fill-opacity=".07" stroke-width="0"')).join('');
    if (tri.length === 3 && turns < 7) { const q = tri.map(p => turnPt(P[p], ang)); top += poly(q, '#2b0d08', 'fill-opacity=".12" stroke-width="0"') + [[0, 1], [1, 2], [0, 2]].map(([i, j]) => ln(q[i], q[j], LEN[len(tri[i], tri[j])][1], .05)).join(''); }
    else if (tri.length === 2) top += ln(P[tri[0]], P[tri[1]], LEN[len(...tri)][1], .05);
    $('#top').innerHTML = top;
  }
  const kinds = () => { const c = [0, 0, 0]; if (tri.length === 3) [[0, 1], [1, 2], [0, 2]].forEach(([i, j]) => c[len(tri[i], tri[j])]++); return c; };
  function look2(busy) {
    const c = kinds(), ok = c.every(x => x === 1);
    dress(p => turns ? '' : tri.includes(p) ? 'sel' : '', p => !turns && tri.includes(p));
    side(`<h2>この三角形の3辺</h2><div class="gauge">${LEN.map(([t, k], i) => `<span>${t}</span><span style="--c:${k};--w:${[43, 78, 97][i]}%"></span><span>${c[i]}本</span>`).join('')}</div>
      <p>円卓の21本の線は、長さで見ると3種類。どの長さも7本ずつあります。</p>
      <details><summary>くわしく</summary><p class="copy">三角形をひとつずつ7回まわすと、辺も同じ長さのまま7か所をまわります。短い辺が1本あれば、短い線7本をちょうど一度ずつ塗ることになります。だから、3辺の長さが3種類そろった三角形なら、21本をもれなく、だぶりなく塗れます。</p></details>`);
    const full = turns === 7;
    acts(full ? [['ほかの三角形で試す', () => { turns = 0; ang = 0; tri = []; draw2(); look2(); note('3人を選んで、三角形を作ってください。'); }, ok ? '' : 'main'], ['次へ：何人なら？', () => show(3), ok ? 'main' : '']] : [['ひとつ回す', () => spin(1), '', busy || tri.length < 3], ['7回まわす', () => spin(7 - turns), 'main', busy || tri.length < 3]]);
  }
  function spin(k) {
    if (!turns) turns = 1; if (k > 6) k = 6; look2(true);
    const one = () => run(520, u => { ang = TAU / 7 * (turns - 1 + u); draw2(); }, () => { if (step !== 2) return; turns++; draw2(); if (--k > 0 && turns < 7) one(); else end(); });
    const end = () => {
      look2(); if (turns < 7) { note(`${turns}か所に置きました。`); return; }
      const c = kinds(), twice = c.reduce((s, x) => s + (x > 1 ? 7 : 0), 0), none = c.reduce((s, x) => s + (x ? 0 : 7), 0);
      note(twice ? `赤い線${twice}本が重なり、灰色の線${none}本が塗れませんでした。3辺の長さに目をつけて、別の三角形を試してください。` : 'ぴったりです。21本すべてを、一度ずつ塗れました。短い・中くらい・長い線が1本ずつの三角形だから、うまくいきます。');
    };
    one();
  }
  function tap2(p) {
    if (turns === 7) { turns = 0; ang = 0; tri = []; } if (turns) return;
    tri = tri.includes(p) ? tri.filter(x => x !== p) : tri.length === 3 ? [p] : [...tri, p]; draw2(); look2();
    note(tri.length < 3 ? `あと${3 - tri.length}人選ぶと、三角形になります。` : kinds().every(x => x === 1) ? '3辺の長さが、みな違います。回すとどうなるでしょう。' : '3辺の中に、同じ長さがあります。回すとどうなるでしょう。');
  }

  /* 3 人数を変える */
  let n3 = 7, memo = {};
  function draw3() {
    const T = possible(n3) ? memo[n3] ??= make(n3) : null, thin = n3 > 13;
    let g = ''; range(n3).forEach(a => { for (let b = a + 1; b < n3; b++) if (!T) g += ln(P[a], P[b], '#b9aca7', thin ? .008 : .012, 'stroke-dasharray=".03 .035"'); });
    const mine = T ? T.filter(t => t[0] === 0) : range((n3 - 1) >> 1).map(i => [0, 2 * i + 1, 2 * i + 2]);
    $('#lines').innerHTML = g; $('#shapes').innerHTML = (T || []).filter(t => t[0]).map((t, i) => poly(t.map(p => P[p]), COL[(i + 3) % COL.length], `fill-opacity="${thin ? .05 : .1}" stroke-width="${thin ? .007 : .014}"`)).join('') + mine.map((t, i) => poly(t.map(p => P[p]), COL[i % COL.length], `fill-opacity="${T ? .3 : .22}" stroke-width=".03"`)).join('');
    $('#top').innerHTML = n3 % 2 ? '' : ln(P[0], P[n3 - 1], '#c81e1e', .055);
    dress(p => p === 0 ? 'sel' : !(n3 % 2) && p === n3 - 1 ? 'bad' : ''); stage.classList.add('still');
  }
  function set3(k) {
    k = Math.max(3, Math.min(21, k)); n3 = k; P = ring(k); seats(k, k < 10 ? .24 : k < 15 ? .19 : .155); draw3();
    const L = k * (k - 1) / 2, a = k % 2 === 1, b = L % 3 === 0, ok = a && b; $('#n').value = k; $('#nn').textContent = k + '人';
    $('#res').innerHTML = `<div class="check"><span class="v ${a ? 'yes' : 'no'}">${a ? '○ 分かれる' : '× 1人余る'}</span><b>${name(0)}の相手 ${k - 1}人</b><br>一度の会で2人ずつ会うので、2人ずつに分かれないと困ります。</div><div class="check"><span class="v ${b ? 'yes' : 'no'}">${b ? '○ 割り切れる' : '× 余る'}</span><b>線は全部で ${L}本</b><br>一度の会で3本ずつ塗るので、3で割り切れないと困ります。</div>`;
    note(ok ? `${k}人なら、${L / 3}回のお茶会で完成します。円卓にあるのは、その組み方のひとつです。` : !a ? `${k}人ではできません。${name(0)}が2人ずつと会っていくと、赤い線の${name(k - 1)}だけが余ります。` : `${k}人ではできません。${L}本の線は、3本ずつに分けきれません。`);
    acts([...(k > 3 && k < 10 ? [[`${k}人で組んでみる`, () => { n1 = k; show(1); }, '']] : []), ['次へ：24人へ', () => show(4), 'main']]);
  }

  /* 4 24人へ */
  let sys = 0, pick = [], BL;
  const SYS = [{ n: 7, t: 2, k: 3, seat: () => ring(7), d: .27, blocks: () => fano }, { n: 8, t: 3, k: 4, seat: () => withMid(8), d: .26, blocks: () => eight }, { n: 24, t: 5, k: 8, seat: () => withMid(24), d: .19, blocks: octads }];
  const choose = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; }, fits = b => pick.every(p => b.includes(p));
  const hull = b => { const c = [0, 0], o = b.filter(p => Math.hypot(...P[p]) > .1); return { o: o.sort((x, y) => x - y).map(p => P[p]), mid: o.length < b.length ? c : null }; };
  function draw4() {
    const S = SYS[sys], hit = BL.filter(fits), one = pick.length === S.t ? hit[0] : null;
    $('#lines').innerHTML = ''; $('#shapes').innerHTML = one ? poly(hull(one).o, '#0a8f6c', 'fill-opacity=".16" stroke-width=".024"') : ''; $('#top').innerHTML = one && hull(one).mid ? hull(one).o.map(q => ln([0, 0], q, '#0a8f6c', .012)).join('') : '';
    dress(p => pick.includes(p) ? 'sel' : one?.includes(p) ? 'mate' : one ? 'dim' : '', p => pick.includes(p)); wall(hit, one);
    $('#left').innerHTML = `<span class="big">${hit.length}</span>組 / ${BL.length}組`;
  }
  function wall(hit, one) {
    const cv = $('#wall'), w = cv.clientWidth, n = BL.length, C = n < 20 ? 7 : innerWidth <= 820 ? 48 : 33, R = Math.ceil(n / C), c = w / C, k = Math.min(3, devicePixelRatio || 1), on = new Set(hit); if (!w) return;
    cv.width = w * k; cv.height = c * R * k; cv.style.aspectRatio = `${C}/${R}`; const g = cv.getContext('2d'); g.scale(k, k); g.lineJoin = 'round'; let last;
    BL.forEach((b, i) => {
      const H = hull(b), shape = (x, y, r) => { g.beginPath(); H.o.forEach(q => g.lineTo(x + q[0] * r, y + q[1] * r)); g.closePath(); g.fill(); if (H.mid && r > 5) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r * .16, 0, TAU); g.fill(); } }, x = (i % C + .5) * c, y = ((i / C | 0) + .5) * c;
      if (n < 20) { g.strokeStyle = '#e3d9d5'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, c * .42, 0, TAU); g.stroke(); }
      g.fillStyle = b === one ? '#0a8f6c' : on.has(b) ? '#e03131' : '#e6deda'; shape(x, y, c * .42);
      if (b === one && n > 20) last = () => { const r = 15, X = Math.min(w - r - 2, Math.max(r + 2, x)), Y = Math.min(c * R - r - 2, Math.max(r + 2, y)); g.fillStyle = '#fff'; g.strokeStyle = '#0a8f6c'; g.lineWidth = 2.5; g.beginPath(); g.arc(X, Y, r, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#0a8f6c'; shape(X, Y, r * .8); };
    }); last?.();
  }
  const ask4 = () => `円卓から、好きな${SYS[sys].t}人を選んでください。`;
  function set4(i) {
    sys = i; pick = []; const S = SYS[i]; BL = S.list ??= S.blocks(); P = S.seat(); seats(S.n, S.d);
    side(`<h2>${S.n}人を${S.k}人組にした表</h2><p id="left"></p><canvas id="wall" role="img" aria-label="${BL.length}組の表。小さな形ひとつが1組"></canvas>
      <p class="eq">${S.t}人の選び方 ${fmt(choose(S.n, S.t))}通り<br>÷ 1組に入る ${choose(S.k, S.t)}通り ＝ ${fmt(BL.length)}組</p>
      <div class="check"><b>シュタイナーシステム S(${S.t}, ${S.k}, ${S.n})</b><br>どの${S.t}人も、${S.k}人組、全部で${S.n}人、と読みます。</div>
      <details><summary>くわしく</summary><p class="copy">${['3人組7つの表です。二人を選ぶと、同じ会の3人目が必ず一人に決まります。', '4人組14の表です。二人だけでは3組が残りますが、三人まで選ぶと、4人目が一人に決まります。', '8人組759の表です。5人を選ぶと、残りの3人が一通りに決まります。まわりの23人をひとつずつ回しても、表は変わりません。33種類の形を、23回ずつまわしてできています。'][i]}</p></details>`);
    $('#wall').onclick = e => { const r = e.target.getBoundingClientRect(), C = BL.length < 20 ? 7 : innerWidth <= 820 ? 48 : 33, c = r.width / C, b = BL[Math.floor((e.clientX - r.left) / c) + C * Math.floor((e.clientY - r.top) / c)]; if (b) { pick = b.slice(0, S.t); draw4(); done4(); } };
    acts(SYS.map((s, j) => [`${s.n}人`, () => set4(j), j === i])); draw4(); note(ask4());
  }
  const done4 = () => { const S = SYS[sys], b = BL.find(fits), m = b.filter(p => !pick.includes(p)); note(`${quote(pick)}が全員入る組は、${BL.length}組のうちたった1組。残りの${quote(m)}が決まりました。`); };
  function tap4(p) {
    const S = SYS[sys]; pick = pick.includes(p) ? pick.filter(x => x !== p) : pick.length === S.t ? [p] : [...pick, p]; draw4();
    if (pick.length === S.t) done4(); else note(pick.length ? `${quote(pick)}が入る組は、あと${BL.filter(fits).length}組。もう${S.t - pick.length}人選んでください。` : ask4());
  }

  const tap = p => { if (step === 1) tap1(p); else if (step === 2) tap2(p); else if (step === 4) tap4(p); };
  function show(k) {
    cancelAnimationFrame(raf); step = k; stage.classList.remove('still'); $('#knob').innerHTML = ''; document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === k)); $('#top').innerHTML = '';
    if (k === 1) start1();
    if (k === 2) { tri = [0, 1, 2]; turns = 0; ang = 0; P = ring(7); seats(7, .27); $('#goal').textContent = '三角形をひとつ選んで、円卓を7回まわすだけで完成することがあります。どんな三角形ならよいでしょう。'; draw2(); look2(); note('まず、この三角形を7回まわしてみてください。別の3人を選んでもかまいません。'); }
    if (k === 3) { $('#goal').textContent = '人数によっては、どんなに工夫しても完成しません。できるかどうかは、組む前に、二つの割り算で分かります。'; $('#knob').innerHTML = '<div id="count"><button id="less" aria-label="1人減らす">−</button><input id="n" type="range" min="3" max="21" aria-label="人数"><button id="plus" aria-label="1人増やす">＋</button><span id="nn" class="big"></span></div>'; side('<div id="res" style="display:grid;gap:8px"></div><details><summary>くわしく</summary><p class="copy">二つとも○になるのは、3、7、9、13、15、19、21人。6で割ると1か3余る人数です。割り切れるだけで必ず組めるとは限らないはずですが、3人組の場合は、いつでも組めることが証明されています。</p></details>'); $('#n').oninput = e => set3(+e.target.value); $('#less').onclick = () => set3(n3 - 1); $('#plus').onclick = () => set3(n3 + 1); set3(6); }
    if (k === 4) { $('#goal').textContent = '「どの二人も」を「どの三人も」「どの五人も」に強めます。選んだ人が全員入る組は、いつでも、ちょうど1組だけ。これがシュタイナーシステムです。'; set4(0); }
  }
  document.querySelectorAll('nav button').forEach(b => { b.onclick = () => { if (+b.dataset.s === 1) n1 = 7; show(+b.dataset.s); }; });
  document.addEventListener('click', e => { if (innerWidth <= 820 && e.target.closest('#acts button') && /次へ|組んでみる|なぜ/.test(e.target.textContent)) $('nav').scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' }); }, true);
  show(1); const ro = new ResizeObserver(() => { place(); if (step === 4) draw4(); }); ro.observe(stage);
}
