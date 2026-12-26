const { chromium, devices } = require('playwright'), out = process.argv[2] || '/tmp';
(async () => { const b = await chromium.launch(); await Promise.all([['pc', { viewport: { width: 1280, height: 860 } }], ['sp', { ...devices['iPhone 13'], deviceScaleFactor: 1 }], ['mid', { viewport: { width: 720, height: 900 }, colorScheme: 'dark' }]].map(async ([n, o]) => {
  delete o.defaultBrowserType; const c = await b.newContext(o), g = await c.newPage(); g.on('pageerror', e => console.log(n, 'ERR', e.message));
  await g.goto('file://' + (process.argv[3] || __dirname + '/index.html')); await g.waitForTimeout(700); const shot = s => g.screenshot({ path: `${out}/${n}-${s}.png` });
  const T = q => g.textContent(q), say = async k => console.log(n, k, '|', await T('#num'), '|', await T('#calc'), '|', await T('#note'), '| spin', await g.isEnabled('#spin'));
  console.log(n, 'overflow', await g.evaluate(() => document.documentElement.scrollWidth - innerWidth)); await g.screenshot({ path: `${out}/${n}-full.png`, fullPage: true });
  const mid = async i => { const r = await g.locator(`[data-b="${i}"]`).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const drag = async (i, j, hold) => { const [a, d] = [await mid(i), await mid(j)]; await g.mouse.move(...a); await g.mouse.down(); await g.mouse.move((a[0] + d[0]) / 2, (a[1] + d[1]) / 2, { steps: 6 }); await g.mouse.move(...d, { steps: 6 }); if (hold) { await g.waitForTimeout(150); await shot(hold); } await g.mouse.up(); await g.waitForTimeout(2300); };
  await g.locator('#stage').scrollIntoViewIfNeeded(); const h0 = await g.evaluate(() => document.documentElement.scrollHeight);
  await drag(3, 15, 'preview'); await say('drag'); await shot('calm');
  for (const i of [3, 8, 14, 20, 1]) { const p = await mid(i); await g.mouse.click(...p); await g.waitForTimeout(1200); await say('pin ' + i); } await shot('pin5');
  const col = await g.evaluate(() => [...document.querySelectorAll('.bead')].map(b => [b.dataset.b, b.style.getPropertyValue('--c')])); const a = col.find(x => x[1] === '#1f4fb0')[0], r = col.find(x => x[1] === '#d23a24')[0];
  await drag(a, r); await say('refuse'); await drag(a, col.filter(x => x[1] === '#1f4fb0')[5][0]); await say('ok');
  await g.click('#asSet button'); await say('asSet'); await g.click('#mix'); await g.waitForTimeout(1200); await say('mix'); await shot('octad');
  for (const i of [...Array(19).keys()]) { await g.locator('#tree button').nth(i).click(); await g.waitForTimeout(1300); await say('node ' + i + ' ' + await T('#name')); if ([4, 6, 9, 10, 11, 15].includes(i)) await shot('node' + i);
    if (await g.isEnabled('#spin')) { await g.click('#spin'); await g.waitForTimeout(1050); }
    // 見えている位置が、席の位置と一致しているか
    const bad = await g.evaluate(() => { const l = [...document.querySelectorAll('.bead')].map(b => b.getBoundingClientRect()); let m = 1e9; l.forEach((p, i) => l.forEach((q, j) => { if (i < j) m = Math.min(m, Math.hypot(p.x - q.x, p.y - q.y) / p.width); })); return m; }); if (bad < .98) console.log(n, 'OVERLAP', i, bad); }
  console.log(n, 'select', await g.evaluate(() => getComputedStyle(document.querySelector('.bead')).userSelect)); await g.click('#reset'); await g.waitForTimeout(1200); await say('reset');
  const btn = await g.locator('#tree').boundingBox(), hit = await g.evaluate(() => { const l = [...document.querySelectorAll('#tree button')].map(b => [b.textContent, b.getBoundingClientRect()]); const o = []; l.forEach(([a, p], i) => l.forEach(([b, q], j) => { if (i < j && p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom) o.push(a + '/' + b); })); return o; }); console.log(n, 'tree overlap', hit);
  console.log(n, 'wires behind', await g.evaluate(() => { const T = document.querySelector('#tree').getBoundingClientRect(), o = new Set(); document.querySelectorAll('#tree path').forEach(p => { const L = p.getTotalLength(); for (let t = 0; t < L; t += 2) { const q = p.getPointAtLength(t); NODES.forEach(x => { const r = x.el.getBoundingClientRect(); if (x.id !== p.dataset.a && x.id !== p.dataset.b && q.x + T.x > r.left && q.x + T.x < r.right && q.y + T.y > r.top && q.y + T.y < r.bottom) o.add(p.dataset.a + '>' + p.dataset.b + ' through ' + x.id); }); } }); return [...o]; }));
  await g.locator('#map').screenshot({ path: `${out}/${n}-map.png` });
})); await b.close(); })();
