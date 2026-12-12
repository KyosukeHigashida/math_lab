export const dimensions = {
  wide: { width: 820, height: 520 },
  narrow: { width: 430, height: 550 }
};

const margin = 17;
const leaf = { width: 12, height: 12, children: [] };
const lattice = (index, across) => ({ x: index % across, y: Math.floor(index / across) });

export function templates(base, depth) {
  const result = [leaf];
  for (let level = 1; level <= depth; level++) {
    const child = result.at(-1);
    const gap = level === 1 ? 3 : 7;
    const rim = level === 1 ? 5 : 6;
    const horizontal = child.width <= child.height * 1.08;
    let across;
    if (base === 2) across = horizontal ? 2 : 1;
    else if (base === 10 && level === 1) across = 5;
    else across = Math.min(base, Math.max(1, Math.round(Math.sqrt(base * child.height / child.width))));

    const cells = Array.from({ length: base }, (_, i) => lattice(i, across));
    if (base === 10 && across === 4) {
      // Equal shoulders around the broad middle row keep ten children
      // countable without leaving two empty slots along one edge.
      const rows = [3, 4, 3];
      let index = 0;
      rows.forEach((count, y) => {
        for (let x = 0; x < count; x++) cells[index++] = { x: x + (4 - count) / 2, y };
      });
    } else if (base === 3 && level === 1) {
      cells[0] = { x: .5, y: 0 };
      cells[1] = { x: 0, y: .86 };
      cells[2] = { x: 1, y: .86 };
    } else {
      const last = base % across;
      if (last) for (const cell of cells.slice(-last)) cell.x += (across - last) / 2;
    }
    const w = child.width + gap, h = child.height + gap;
    const width = 2 * rim + child.width + w * Math.max(...cells.map(p => p.x));
    const height = 2 * rim + child.height + h * Math.max(...cells.map(p => p.y));
    result.push({ width, height, children: cells.map(p => ({
      x: rim + child.width / 2 + p.x * w - width / 2,
      y: rim + child.height / 2 + p.y * h - height / 2
    })) });
  }
  return result;
}

// The initial distribution is stratified along a serpentine traversal. A
// group gathers nearby particles without making their initial rows visible.
export function scatter(particles, { width, height }) {
  const origin = new Map();
  if (!particles.length) return origin;
  const n = particles.length;
  const spanX = width * .89, spanY = height * .76;
  const columns = Math.min(n, Math.max(1, Math.round(Math.sqrt(n * spanX / spanY))));
  const rows = Math.ceil(particles.length / columns);
  const hash = seed => {
    const value = Math.sin((seed + 1) * 189.367) * 14731.8941;
    return value - Math.floor(value);
  };
  particles.forEach((particle, i) => {
    const row = Math.floor(i / columns), col = i % columns;
    const size = Math.min(columns, n - row * columns);
    const x = ((row % 2 ? size - 1 - col : col) + .5 + (hash(i * 2) - .5) * .81) / columns;
    const y = (row + .5 + (hash(i * 2 + 1) - .5) * .83) / rows;
    origin.set(particle.id, { x: (width - spanX) / 2 + x * spanX + (columns - size) * spanX / (2 * columns),
      y: (height * .88 - spanY) / 2 + y * spanY });
  });
  return origin;
}

function grid(count, across, width, height, gap) {
  const cols = Math.min(count, across);
  const rows = Math.ceil(count / across);
  return { width: Math.max(0, cols * (width + gap) - gap), height: Math.max(0, rows * (height + gap) - gap),
    cells: Array.from({ length: count }, (_, index) => {
      const cell = lattice(index, across);
      const inRow = Math.min(across, count - cell.y * across);
      const offset = cell.y % 2 ? inRow - 1 - cell.x : cell.x;
      return { x: (offset - (inRow - 1) / 2) * (width + gap), y: cell.y * (height + gap) };
    }) };
}

function activeGrid(n, unit, areaWidth, areaHeight, scale) {
  const w = unit.width * scale, h = unit.height * scale;
  const gap = Math.max(6, 10 * scale);
  const desired = Math.max(1, Math.round(Math.sqrt(n * areaWidth * h / (areaHeight * w))));
  const across = Math.min(Math.max(1, Math.floor((areaWidth + gap) / (w + gap))), n, desired);
  const rows = Math.ceil(n / across);
  // Near-square 2-group stages have room for a little breathing space. The
  // sheet remains fixed when the last row is shorter than the others.
  const stepX = Math.min(areaWidth / across, w + Math.max(gap, areaWidth / (across + 2) - w));
  const stepY = Math.min(areaHeight / rows, h + Math.max(gap, areaHeight / (rows + 2) - h));
  const shape = grid(n, across, w, h, gap);
  return { fits: shape.width <= areaWidth && shape.height <= areaHeight, cells: shape.cells.map(cell => ({
    x: cell.x / (w + gap) * stepX,
    y: (cell.y / (h + gap) - (rows - 1) / 2) * stepY
  })) };
}

export function layout(forest, size) {
  const { width, height } = size;
  const shapes = templates(forest.base, forest.columns.length - 1);
  const latest = forest.stages.at(-1).level;
  const fieldHeight = height * .82;
  const left = margin, right = width - margin;

  function arrangements(scale) {
    const bands = forest.stages.slice(0, latest).map(stage => {
      const s = shapes[stage.level];
      return grid(stage.remainder.length, 3, s.width * scale, s.height * scale, 7);
    });
    const railWidth = Math.max(0, ...bands.map(band => band.width));
    const liveWidth = right - left - (railWidth ? railWidth + 27 : 0);
    const active = forest.stages.slice(0, latest).map(stage =>
      activeGrid(stage.quotient, shapes[stage.level + 1], liveWidth, fieldHeight, scale));

    const stacks = forest.columns.map(stage => {
      const s = shapes[stage.level];
      const across = stage.remainder.length >= 5 ? 3 : stage.remainder.length >= 3 ? 2 : 1;
      return grid(stage.remainder.length, across, s.width * scale, s.height * scale, Math.max(6, 8 * scale));
    });
    const widths = stacks.map((stack, i) => Math.max(
      23, stack.width + 8, String(forest.columns[i].weight).length * 7.4 + 5
    ));
    const total = widths.reduce((sum, value) => sum + value, 0);
    const bandsHeight = bands.reduce((sum, band) => sum + (band.height ? band.height + 19 : 0), 0);
    const fits = liveWidth > 0 && bandsHeight < fieldHeight && active.every(field => field.fits) &&
      stacks.every(stack => stack.height <= height - 122) && total <= right - left;
    return { fits, railWidth, liveWidth, active, stacks, widths, total, bands };
  }

  let lo = 0, hi = 2.2;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (arrangements(mid).fits) lo = mid;
    else hi = mid;
  }
  const scale = lo * .965;
  const { railWidth, liveWidth, active, stacks, widths, total, bands } = arrangements(scale);
  let top = height * .13;
  const activeEdge = Math.max(left, ...active.map((field, level) =>
    left + liveWidth / 2 + Math.max(...field.cells.map(cell => cell.x)) + shapes[level + 1].width * scale / 2));
  const railX = Math.min(right - railWidth / 2, activeEdge + Math.min(62, width * .1) + railWidth / 2);
  const remainder = bands.map((band, level) => {
    const y = top + shapes[level].height * scale / 2;
    if (band.height) top += band.height + 19;
    return band.cells.map(cell => ({ x: railX + cell.x, y: y + cell.y }));
  });
  const groups = active.map(field => field.cells.map(cell => ({
    x: left + liveWidth / 2 + cell.x, y: fieldHeight / 2 + cell.y
  })));

  const shelfY = height - 108;
  let edge = left + (right - left - total) / 2;
  const columns = forest.columns.map((stage, i) => {
    const stack = stacks[i], w = widths[i];
    const x = edge + w / 2;
    edge += w;
    const h = shapes[stage.level].height * scale;
    return { x, y: shelfY, weight: stage.weight, digit: stage.remainder.length, width: w, level: stage.level,
      positions: stack.cells.map(cell => ({ x: x + cell.x, y: shelfY - stack.height + h / 2 + cell.y })) };
  });

  return { scale, shapes, groups, remainder, columns };
}
