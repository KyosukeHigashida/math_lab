import { rows, parentCells, ancestryLayers, lucasNonzero } from './model.js';

const ROWS = 256;
const PALETTE = ['#eee6d5', '#30666a', '#b35939', '#6f5085', '#bf902c'];
const MARK = '#201a2d';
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
        <figcaption>三角形全体</figcaption>
        <canvas data-overview width="${WIDTH * 2}" height="${HEIGHT * 2}" tabindex="0"
          aria-label="剰余の三角形。押してマスを拡大し、矢印キーで移動" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Enter Home End"></canvas>
      </figure>
      <figure>
        <figcaption>選んだマスの周り</figcaption>
        <canvas data-lens width="${LENS_WIDTH * 2}" height="${LENS_HEIGHT * 2}" tabindex="0"
          aria-label="選んだマスと親を拡大した図。矢印キーで移動" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Enter Home End"></canvas>
        <p data-remainder role="status"></p>
      </figure>
    </div>
    <div class="pascal-controls">
      <label>割る数 <select data-mod aria-label="割る数"><option>2</option><option>3</option><option>5</option></select></label>
      <button type="button" data-reset>初めの模様</button>
    </div>
    <details><summary>親の和から模様ができる理由</summary>
      <p>一つのマスを押すと、値を作った一段上の親まで線が伸びます。その親にも親がいるので、線がさらに分かれます。薄い生成り色は余りがゼロのマスです。色は余りの値を示します。端からはみ出す親はゼロとして扱います。</p>
      <p>矢印キーでマスを選び、Enterで親をたどり直せます。HomeとEndは同じ段の両端へ移ります。上の段へ進むときは同じ列を優先して選びます。</p>
      <p data-display="true" data-tex="a_{n,k}\\equiv a_{n-1,k-1}+a_{n-1,k}\\pmod{p}"></p>
      <p>段の番号が割る素数のべきになると、両端を除いて余りはゼロになります。割る数を変えて、どこで大きな空白が始まるか比べられます。</p>
    </details>`;
  await math.ready;
  await math.render(root);
  const overview = root.querySelector('[data-overview]');
  const lens = root.querySelector('[data-lens]');
  const control = root.querySelector('[data-mod]');
  const status = root.querySelector('[data-remainder]');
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
    const [x, y] = overviewPoint(selected.row, selected.column);
    overviewContext.strokeStyle = '#fbf8f0';
    overviewContext.lineWidth = 5;
    overviewContext.strokeRect(x - 15, y - 15, 30, 30);
    overviewContext.strokeStyle = MARK;
    overviewContext.lineWidth = 1.6;
    overviewContext.strokeRect(x - 15, y - 15, 30, 30);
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
    for (const layer of layers.slice(0, visible)) {
      for (const { child, parent } of layer) {
        const [cx, cy] = lensPoint(child.row, child.column);
        const [px, py] = lensPoint(parent.row, parent.column);
        paint.beginPath();
        paint.moveTo(cx, cy);
        paint.lineTo(px, py);
        paint.strokeStyle = '#fffaec';
        paint.lineWidth = 6;
        paint.stroke();
        paint.strokeStyle = MARK;
        paint.lineWidth = 2;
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

  function select(row, column) {
    const knownRow = Math.max(0, Math.min(ROWS - 1, row));
    selected = { row: knownRow, column: Math.max(0, Math.min(knownRow, column)) };
    layers = ancestryLayers(selected.row, selected.column, 5);
    drawOverview();
    reveal();
    const value = data[selected.row][selected.column];
    const parents = parentCells(selected.row, selected.column);
    const values = parents.map((parent) => data[parent.row][parent.column]);
    const source = values.length === 2 ? `親の余り ${values[0]} と ${values[1]} を足します。`
      : values.length ? `端のマスは、一つの親 ${values[0]} を引き継ぎます。` : 'ここが出発点です。';
    status.textContent = `${selected.row} 段・左から ${selected.column + 1} 番。余り ${value}。 ${source}`;
    root.dataset.row = String(selected.row);
    root.dataset.column = String(selected.column);
    root.dataset.value = String(value);
    root.dataset.nonzero = String(lucasNonzero(selected.row, Number(control.value)));
  }

  function point(event, canvas, width, height) {
    const bounds = canvas.getBoundingClientRect();
    return [(event.clientX - bounds.left) * width / bounds.width, (event.clientY - bounds.top) * height / bounds.height];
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
  cacheOverview();
  select(128, 64);
  root.dataset.ready = 'true';

  return { destroy() { clearTimeout(timer); events.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
