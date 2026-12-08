import { rows, parentCells, ancestryLayers, lucasNonzero, lucasFactors, lucasBlock } from './model.js';

const ROWS = 256;
const PALETTE = ['#eee6d5', '#30666a', '#b35939', '#6f5085', '#bf902c'];
const MARK = '#201a2d';
const SCALE_INK = '#874389';
const STEP = 2.52;
const MARGIN = 14;
const WIDTH = 680;
const HEIGHT = Math.ceil(ROWS * STEP + 2 * MARGIN);
const LENS_WIDTH = 356;
const LENS_HEIGHT = 294;
const LENS_STEP = 33;
const centered = (row, column) => column - row / 2;

export async function mount(root, { math = window.SiteMath } = {}) {
  root.classList.add('pascal-observatory');
  root.innerHTML = `
    <div class="pascal-figures">
      <figure>
        <figcaption>256段の剰余</figcaption>
        <canvas data-overview width="${WIDTH * 2}" height="${HEIGHT * 2}" tabindex="0"
          aria-label="剰余の三角形。押してマスを拡大し、矢印キーで移動" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Enter Home End"></canvas>
      </figure>
      <figure>
        <figcaption>枠の中 · 親をたどる</figcaption>
        <canvas data-lens width="${LENS_WIDTH * 2}" height="${LENS_HEIGHT * 2}" tabindex="0"
          aria-label="選んだマスと親を拡大した図。矢印キーで移動" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Enter Home End"></canvas>
        <p data-remainder role="status"></p>
        <p data-selected-coordinate></p>
        <a href="#pascal-digit-map" class="pascal-zoom-link">同じマスを桁で見る ↓</a>
      </figure>
    </div>
    <div class="pascal-controls">
      <label>割る数 <select data-mod aria-label="割る数"><option>2</option><option>3</option><option>5</option></select></label>
      <button type="button" data-reset>初めの模様</button>
    </div>
    <section class="pascal-lucas" id="pascal-digit-map">
      <div>
        <h2>同じマスを桁で読む</h2>
        <p>桁を押すと紫の区画が現れます。上の桁が決めた色の係数で、下の桁の模様が繰り返されます。</p>
        <p data-digits-coordinates></p>
        <div data-factors aria-label="段番号と列番号の桁">
          ${Array.from({ length: 8 }, (_, i) => `<button type="button" data-place="${7-i}" hidden><small data-weight></small><span data-factor></span></button>`).join('')}
        </div>
        <p data-digit-remainder role="status"></p>
      </div>
      <figure class="pascal-motif"><figcaption>紫の区画を再生成</figcaption><canvas width="400" height="360" data-motif role="img" aria-label="選んだ進法の桁が決める模様"></canvas></figure>
    </section>
    <details><summary>親の和と進法で生まれる模様</summary>
      <p>一つのマスを押すと、値を作った一段上の親まで線が伸びます。その親にも親がいるので、線がさらに分かれます。薄い生成り色は余りがゼロのマスです。色は余りの値を示します。端からはみ出す親はゼロとして扱います。</p>
      <p>矢印キーでマスを選び、Enterで親をたどり直せます。HomeとEndは同じ段の両端へ移ります。上の段へ進むときは同じ列を優先して選びます。</p>
      <p data-display="true" data-tex="a_{n,k}\\equiv a_{n-1,k-1}+a_{n-1,k}\\pmod{p}"></p>
      <p>割る数が素数のとき、Lucasの定理で段と列の対応する桁ごとの二項係数を掛けると、マスの余りになります。列の桁が段の桁を超えると、その因子はゼロになります。大きい桁を固定し、小さい桁だけ動かすと、同じ小さな三角形が拡大した区画に繰り返されます。</p>
      <p data-display="true" data-tex="\\binom{n}{k}\\equiv \\prod_i \\binom{n_i}{k_i}\\pmod{p}"></p>
      <p>段の番号が割る素数のべきになると、両端を除いて余りはゼロになります。割る数を変えて、どこで大きな空白が始まるか比べられます。</p>
    </details>`;
  await math.ready;
  await math.render(root);
  const overview = root.querySelector('[data-overview]');
  const lens = root.querySelector('[data-lens]');
  const control = root.querySelector('[data-mod]');
  const status = root.querySelector('[data-remainder]');
  const factorButtons = [...root.querySelectorAll('[data-place]')];
  const formula = root.querySelector('[data-digit-remainder]');
  const digitsCoordinate = root.querySelector('[data-digits-coordinates]');
  const selectedCoordinate = root.querySelector('[data-selected-coordinate]');
  const motif = root.querySelector('[data-motif]');
  const motifContext = motif.getContext('2d');
  const overviewContext = overview.getContext('2d');
  const lensContext = lens.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  let selected = { row: 128, column: 64 };
  let data = rows(ROWS, 2);
  let background;
  let layers = ancestryLayers(selected.row, selected.column, 5);
  let visible = layers.length;
  let timer = 0;
  let place = 4;
  let block;
  let showBlock = false;

  const overviewPoint = (row, column) => [
    WIDTH / 2 + STEP * centered(row, column),
    MARGIN + STEP * row,
  ];
  const lensPoint = (row, column) => [
    LENS_WIDTH / 2 + LENS_STEP * (centered(row, column) - centered(selected.row, selected.column)),
    LENS_HEIGHT * .65 + LENS_STEP * (row - selected.row),
  ];

  function cacheOverview() {
    background = document.createElement('canvas');
    background.width = overview.width;
    background.height = overview.height;
    const paint = background.getContext('2d');
    paint.setTransform(2, 0, 0, 2, 0, 0);
    paint.fillStyle = '#fbf8f0';
    paint.fillRect(0, 0, WIDTH, HEIGHT);
    for (const [row, values] of data.entries()) {
      for (const [column, value] of values.entries()) {
        const [x, y] = overviewPoint(row, column);
        paint.fillStyle = PALETTE[value];
        paint.fillRect(x - STEP / 2, y - STEP / 2, STEP + .04, STEP + .04);
      }
    }
  }

  function drawOverview() {
    overviewContext.resetTransform();
    overviewContext.drawImage(background, 0, 0);
    overviewContext.setTransform(2, 0, 0, 2, 0, 0);
    if (block && showBlock) {
      const paint = overviewContext;
      const { rowStart, columnStart, size } = block;
      const corners = [
        overviewPoint(rowStart, columnStart),
        overviewPoint(rowStart, columnStart + size),
        overviewPoint(rowStart + size, columnStart + size),
        overviewPoint(rowStart + size, columnStart),
      ];
      paint.save();
      paint.beginPath();
      paint.moveTo(...overviewPoint(0, 0));
      paint.lineTo(...overviewPoint(ROWS, 0));
      paint.lineTo(...overviewPoint(ROWS, ROWS));
      paint.closePath();
      paint.clip();
      paint.beginPath();
      paint.moveTo(...corners[0]);
      for (const corner of corners.slice(1)) paint.lineTo(...corner);
      paint.closePath();
      paint.lineWidth = 1.5;
      paint.strokeStyle = SCALE_INK;
      paint.fillStyle = '#763d7318';
      paint.fill();
      paint.stroke();
      paint.restore();
    }
    const [x, y] = overviewPoint(selected.row, selected.column);
    overviewContext.strokeStyle = '#fbf8f0';
    overviewContext.lineWidth = 5;
    overviewContext.strokeRect(x - 15, y - 15, 30, 30);
    overviewContext.strokeStyle = MARK;
    overviewContext.lineWidth = 1.6;
    overviewContext.strokeRect(x - 15, y - 15, 30, 30);
    overviewContext.fillStyle = MARK;
    overviewContext.beginPath();
    overviewContext.arc(x, y, 2.3, 0, 2 * Math.PI);
    overviewContext.fill();
  }

  function drawLens() {
    const paint = lensContext;
    paint.setTransform(2, 0, 0, 2, 0, 0);
    paint.fillStyle = '#f5eee2';
    paint.fillRect(0, 0, LENS_WIDTH, LENS_HEIGHT);
    const minRow = Math.max(0, selected.row - 6);
    const maxRow = Math.min(ROWS - 1, selected.row + 3);
    for (let row = minRow; row <= maxRow; row++) {
      const center = centered(selected.row, selected.column) + row / 2;
      for (let column = Math.max(0, Math.round(center) - 6); column <= Math.min(row, Math.round(center) + 6); column++) {
        const [x, y] = lensPoint(row, column);
        const value = data[row][column];
        paint.fillStyle = PALETTE[value];
        paint.fillRect(x - 14.5, y - 14.5, 29, 29);
      }
    }
    paint.lineCap = 'round';
    for (const [depth, layer] of layers.slice(0, visible).entries()) {
      for (const { child, parent } of layer) {
        const [cx, cy] = lensPoint(child.row, child.column);
        const [px, py] = lensPoint(parent.row, parent.column);
        paint.beginPath();
        paint.moveTo(cx, cy);
        paint.lineTo(px, py);
        paint.strokeStyle = '#fffaec';
        paint.lineWidth = 6;
        paint.stroke();
        paint.strokeStyle = depth === 0 ? MARK : '#586565';
        paint.lineWidth = depth === 0 ? 3 : 1.6;
        paint.stroke();
      }
    }
    const [x, y] = lensPoint(selected.row, selected.column);
    paint.strokeStyle = '#fff';
    paint.lineWidth = 5;
    paint.strokeRect(x - 14.5, y - 14.5, 29, 29);
    paint.strokeStyle = MARK;
    paint.lineWidth = 2;
    paint.strokeRect(x - 15, y - 15, 30, 30);
    if (visible > 0) {
      for (const parent of parentCells(selected.row, selected.column)) {
        const [px, py] = lensPoint(parent.row, parent.column);
        paint.fillStyle = PALETTE[data[parent.row][parent.column]];
        paint.strokeStyle = '#fffaf1';
        paint.lineWidth = 2.6;
        paint.beginPath();
        paint.arc(px, py, 7, 0, 2 * Math.PI);
        paint.fill();
        paint.stroke();
      }
    }
    root.dataset.traceDepth = String(visible);
  }

  function reveal() {
    clearTimeout(timer);
    const step = () => {
      drawLens();
      if (visible < layers.length) {
        timer = setTimeout(() => { visible++; step(); }, 115);
      }
    };
    visible = reduced.matches ? layers.length : 0;
    step();
  }

  function drawDigits() {
    const prime = Number(control.value);
    const factors = lucasFactors(selected.row, selected.column, prime);
    place = Math.min(place, factors.length - 1);
    block = lucasBlock(selected.row, selected.column, prime, place);
    const { size, rowStart, columnStart, multiplier } = block;
    const residue = data[selected.row][selected.column];
    const digit = factors[place];
    for (const button of factorButtons) {
      const index = Number(button.dataset.place);
      const factor = factors[index];
      button.hidden = !factor;
      if (!factor) continue;
      button.setAttribute('aria-pressed', String(index === place));
      button.setAttribute('aria-label', `${factor.weight}の位。段の桁${factor.n}、列の桁${factor.k}、余り${factor.value}`);
      button.dataset.zero = String(factor.value === 0);
      button.querySelector('[data-weight]').textContent = `${factor.weight}の位`;
      button.querySelector('[data-factor]').dataset.tex =
        String.raw`\binom{${factor.n}}{${factor.k}}\!\to\!${factor.value}`;
    }
    math.render(root.querySelector('[data-factors]')).catch(() => {});
    const asDigits = value => value.toString(prime);
    digitsCoordinate.textContent = `${prime}進法 · 段 ${asDigits(selected.row)} ／ 列 ${asDigits(selected.column)}（左端を0と数える）`;
    const why = digit.k > digit.n ? 'この桁で列の桁が段の桁を超えます。'
      : '桁ごとの余りを掛けるとこのマスの色が決まります。';
    const generated = multiplier === 0 ? '枠内では大きい桁の積がゼロなので、余りがすべてゼロです。'
      : `枠内では小さい桁の模様を ${multiplier} 倍し、${prime} で割った余りを色にします。`;
    formula.textContent = `${prime}進法 · ${size}の位。余り ${residue}。${why} ${generated}`;
    motifContext.fillStyle = '#f8f3e7';
    motifContext.fillRect(0, 0, motif.width, motif.height);
    const pitch = Math.min(motif.width / 1.5, motif.height) * 0.93 / size;
    const left = (motif.width - size * pitch / 2) / 2;
    const top = (motif.height - size * pitch) / 2;
    const small = rows(size, prime);
    for (let n = 0; n < size && n + rowStart < ROWS; n++) {
      for (let k = 0; k < size && k + columnStart <= n + rowStart; k++) {
        const value = (small[n][k] ?? 0) * multiplier % prime;
        motifContext.fillStyle = PALETTE[value];
        motifContext.fillRect(left + (k - n / 2) * pitch, top + n * pitch, pitch + 0.08, pitch + 0.08);
      }
    }
    motifContext.strokeStyle = SCALE_INK;
    motifContext.lineWidth = 2;
    motifContext.beginPath();
    motifContext.moveTo(left, top);
    motifContext.lineTo(left + size * pitch, top);
    motifContext.lineTo(left + size * pitch / 2, top + size * pitch);
    motifContext.lineTo(left - size * pitch / 2, top + size * pitch);
    motifContext.closePath();
    motifContext.stroke();
    root.dataset.blockShown = String(showBlock);
    root.dataset.digitWeight = String(size);
    root.dataset.digitMultiplier = String(multiplier);
    root.dataset.digitFactors = factors.map(factor => factor.value).join(',');
  }

  function select(row, column) {
    const knownRow = Math.max(0, Math.min(ROWS - 1, row));
    selected = { row: knownRow, column: Math.max(0, Math.min(knownRow, column)) };
    layers = ancestryLayers(selected.row, selected.column, 5);
    drawDigits();
    drawOverview();
    reveal();
    const value = data[selected.row][selected.column];
    const parents = parentCells(selected.row, selected.column);
    const values = parents.map((parent) => data[parent.row][parent.column]);
    const source = values.length === 2 ? `親の余り ${values[0]} と ${values[1]} を足します。`
      : values.length ? `端のマスは、一つの親 ${values[0]} を引き継ぎます。` : 'ここが出発点です。';
    status.textContent = `${selected.row} 段・左から ${selected.column + 1} 番。余り ${value}。 ${source}`;
    selectedCoordinate.textContent = `${Number(control.value)}進法の桁でも同じ場所を読み解けます。`;
    root.dataset.row = String(selected.row);
    root.dataset.column = String(selected.column);
    root.dataset.value = String(value);
    root.dataset.nonzero = String(lucasNonzero(selected.row, Number(control.value)));
  }

  function point(event, canvas, width, height) {
    const bounds = canvas.getBoundingClientRect();
    const style = getComputedStyle(canvas);
    const left = parseFloat(style.borderLeftWidth);
    const right = parseFloat(style.borderRightWidth);
    const top = parseFloat(style.borderTopWidth);
    const bottom = parseFloat(style.borderBottomWidth);
    return [
      (event.clientX - bounds.left - left) * width / (bounds.width - left - right),
      (event.clientY - bounds.top - top) * height / (bounds.height - top - bottom),
    ];
  }

  function choose(row, x) {
    const column = Math.round(x + row / 2);
    if (row >= 0 && row < ROWS && column >= 0 && column <= row) select(row, column);
  }
  overview.addEventListener('click', (event) => {
    const [x, y] = point(event, overview, WIDTH, HEIGHT);
    choose(Math.round((y - MARGIN) / STEP), (x - WIDTH / 2) / STEP);
  }, { signal: events.signal });
  lens.addEventListener('click', (event) => {
    const [x, y] = point(event, lens, LENS_WIDTH, LENS_HEIGHT);
    choose(Math.round((y - LENS_HEIGHT * .65) / LENS_STEP) + selected.row,
      (x - LENS_WIDTH / 2) / LENS_STEP + centered(selected.row, selected.column));
  }, { signal: events.signal });

  function key(event) {
    const { row, column } = selected;
    if (event.key === 'ArrowUp') select(row - 1, column);
    else if (event.key === 'ArrowDown') select(row + 1, column);
    else if (event.key === 'ArrowLeft') select(row, column - 1);
    else if (event.key === 'ArrowRight') select(row, column + 1);
    else if (event.key === 'Home') select(row, 0);
    else if (event.key === 'End') select(row, row);
    else if (event.key === 'Enter') reveal();
    else return;
    event.preventDefault();
  }

  overview.addEventListener('keydown', key, { signal: events.signal });
  lens.addEventListener('keydown', key, { signal: events.signal });
  control.addEventListener('change', () => {
    data = rows(ROWS, Number(control.value));
    cacheOverview();
    select(selected.row, selected.column);
  }, { signal: events.signal });
  root.querySelector('[data-reset]').addEventListener('click', () => {
    control.value = '2';
    place = 4;
    showBlock = false;
    data = rows(ROWS, 2);
    cacheOverview();
    select(128, 64);
  }, { signal: events.signal });
  reduced.addEventListener('change', () => { if (reduced.matches) reveal(); }, { signal: events.signal });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    clearTimeout(timer);
    visible = layers.length;
    drawLens();
  }, { signal: events.signal });
  for (const button of factorButtons) button.addEventListener('click', () => {
    place = Number(button.dataset.place);
    showBlock = true;
    drawDigits();
    drawOverview();
  }, { signal: events.signal });
  cacheOverview();
  select(128, 64);
  root.dataset.ready = 'true';

  return { destroy() { clearTimeout(timer); events.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
