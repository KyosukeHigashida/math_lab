/* 「どの t 人も、ちょうど1組に」を満たす組み合わせの計算。人は 0 から数える。 */
(function (root) {
  const range = n => Array.from({ length: n }, (_, i) => i), sort = b => b.slice().sort((x, y) => x - y);
  const edge = (n, a, b) => a < b ? a * n + b : b * n + a;
  const sides = (n, [a, b, c]) => [edge(n, a, b), edge(n, b, c), edge(n, a, c)];
  /* まだ使っていない線だけでできる三角形 */
  function open(n, blocks) {
    const used = new Set(blocks.flatMap(b => sides(n, b))), out = [];
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (!used.has(edge(n, a, b))) for (let c = b + 1; c < n; c++) if (!used.has(edge(n, a, c)) && !used.has(edge(n, b, c))) out.push([a, b, c]);
    return out;
  }
  /* 残りの線を三角形で埋めきる。できなければ null。n は9まで */
  function finish(n, blocks) {
    const used = new Set(blocks.flatMap(b => sides(n, b))), add = [];
    const go = () => {
      let a = 0, b = 0; found: for (a = 0; a < n; a++) for (b = a + 1; b < n; b++) if (!used.has(edge(n, a, b))) break found;
      if (a >= n) return true;
      for (let c = 0; c < n; c++) if (c !== a && c !== b) {
        const s = sides(n, [a, b, c]); if (s.some(e => used.has(e))) continue;
        s.forEach(e => used.add(e)); add.push(sort([a, b, c])); if (go()) return true; s.forEach(e => used.delete(e)); add.pop();
      }
      return false;
    };
    return go() ? add : null;
  }
  /* まわすだけで作れる見本。7人は輪、9人は8人の輪と真ん中 */
  const turned = n => n === 7 ? range(7).map(i => [i, (i + 1) % 7, (i + 3) % 7]) : n === 9 ? [...range(8).map(i => [i, (i + 1) % 8, (i + 3) % 8]), ...range(4).map(i => [i, i + 4, 8])] : null;
  const third = (blocks, a, b) => blocks.find(t => t.includes(a) && t.includes(b)).find(x => x !== a && x !== b);
  /* 完成した組を見本に重ねる席がえ。to[人] = 見本の席 */
  function reseat(n, blocks) {
    const T = turned(n), key = new Set(T.map(t => sort(t).join())), [a, b] = [0, 1], c = range(n).find(x => x > 1 && x !== third(blocks, 0, 1));
    for (const x of range(n)) for (const y of range(n)) for (const z of range(n)) {
      if (x === y || y === z || x === z || z === third(T, x, y)) continue;
      const to = new Map([[a, x], [b, y], [c, z]]); let ok = true, grew = true;
      while (grew && ok) { grew = false; for (const p of [...to.keys()]) for (const q of [...to.keys()]) if (p < q) { const r = third(blocks, p, q), s = third(T, to.get(p), to.get(q)); if (!to.has(r)) { to.set(r, s); grew = true; } else if (to.get(r) !== s) ok = false; } }
      if (ok && to.size === n && blocks.every(t => key.has(sort(t.map(p => to.get(p))).join()))) return range(n).map(p => to.get(p));
    }
    return null;
  }
  const possible = n => n % 6 === 1 || n % 6 === 3;
  /* 山登りで一つ作る (Stinson)。同じ n では同じ答え */
  function make(n) {
    if (!possible(n)) return null; let s = n; const rnd = k => { s = (Math.imul(s, 48271) >>> 0) % 2147483647; return s % k; };
    const mate = range(n).map(() => new Map()), total = n * (n - 1) / 6; let count = 0;
    const put = (a, b, c) => { [[a, b, c], [b, a, c], [c, a, b]].forEach(([x, y, z]) => { mate[x].set(y, z); mate[x].set(z, y); }); count++; };
    const cut = (a, b, c) => { [[a, b, c], [b, a, c], [c, a, b]].forEach(([x, y, z]) => { mate[x].delete(y); mate[x].delete(z); }); count--; };
    while (count < total) {
      const L = range(n).filter(x => mate[x].size < n - 1), x = L[rnd(L.length)], F = range(n).filter(y => y !== x && !mate[x].has(y)), y = F[rnd(F.length)], G = F.filter(z => z !== y), z = G[rnd(G.length)];
      if (mate[y].has(z)) cut(y, z, mate[y].get(z)); put(x, y, z);
    }
    const out = []; for (let a = 0; a < n; a++) for (const [b, c] of mate[a]) if (a < b && b < c) out.push([a, b, c]); return out;
  }
  /* 7人・8人・24人の見本。最後の一人は真ん中の席 (7人だけは全員が輪) */
  const fano = turned(7).map(sort);
  const eight = [...fano.map(b => [...b, 7]), ...fano.map(b => range(7).filter(x => !b.includes(x)))];
  const qr = new Set(range(22).map(i => (i + 1) ** 2 % 23)), pop = n => { let c = 0; for (; n; n &= n - 1) c++; return c; };
  function golay() {
    const rows = range(23).map(s => range(23).reduce((w, x) => x === s || qr.has((x - s + 23) % 23) ? w | 1 << x : w, 0)), basis = [];
    for (let w of [...rows, (1 << 24) - 1]) { for (const b of basis) w = Math.min(w, w ^ b); if (w) basis.push(w); }
    let all = [0]; for (const b of basis) all = all.concat(all.map(w => w ^ b)); return all;
  }
  const octads = () => golay().filter(w => pop(w) === 8).map(w => range(24).filter(i => w >> i & 1)).sort((a, b) => { for (let i = 0; i < 8; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; });
  root.Steiner = { range, sort, edge, sides, open, finish, turned, reseat, possible, make, fano, eight, octads };
})(typeof module !== 'undefined' ? module.exports : window);
