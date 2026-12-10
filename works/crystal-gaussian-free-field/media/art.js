const levels = [-2.25, -1.55, -1.1, -.74, -.43, -.17, .17, .43, .74, 1.1, 1.55, 2.25];
const gainLevels = [.07, .13, .19, .25, .31, .38, .45, .54, .65, .76, .86, .94];

export const palettes = {
  mineral: {
    paper: '#f1ede4', ink: '#282e30',
    negative: '#365f65', positive: '#b56a47', highlight: '#e3c999',
  },
  obsidian: {
    paper: '#f2efe7', ink: '#161b20',
    negative: '#243c4c', positive: '#cf492d', highlight: '#d2cdbe',
  },
  botanical: {
    paper: '#f1eddf', ink: '#343630',
    negative: '#414e3c', positive: '#c58d99', highlight: '#a8ad79',
  },
};

function rgb(hex) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
}

function mix(a, b, amount) {
  const start = rgb(a);
  const end = rgb(b);
  return `rgb(${start.map((v, i) => Math.round(v + amount * (end[i] - v))).join(' ')})`;
}

export function colors(palette, response) {
  if (response) {
    return Array.from({ length: 13 }, (_, i) => mix(palette.paper, palette.negative, i / 12));
  }
  return [
    mix(palette.negative, palette.ink, .32), palette.negative,
    mix(palette.negative, palette.paper, .24), mix(palette.negative, palette.paper, .44),
    mix(palette.negative, palette.paper, .64), mix(palette.negative, palette.paper, .84),
    palette.paper,
    mix(palette.highlight, palette.paper, .68), mix(palette.highlight, palette.paper, .36),
    mix(palette.positive, palette.highlight, .55), mix(palette.positive, palette.highlight, .24),
    palette.positive, mix(palette.positive, palette.ink, .35),
  ];
}

function clip(polygon, level, above) {
  const result = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const aIn = above ? a[2] >= level : a[2] < level;
    const bIn = above ? b[2] >= level : b[2] < level;
    if (aIn) result.push(a);
    if (aIn !== bIn) {
      const amount = (level - a[2]) / (b[2] - a[2]);
      result.push([a[0] + amount * (b[0] - a[0]), a[1] + amount * (b[1] - a[1]), level]);
    }
  }
  return result;
}

function addPolygon(path, polygon) {
  if (!polygon.length) return;
  path.moveTo(...polygon[0].slice(0, 2));
  for (const [x, y] of polygon.slice(1)) path.lineTo(x, y);
  path.closePath();
}

export function paintBasin(canvas, side, values, palette, response) {
  const context = canvas.getContext('2d');
  const size = canvas.width;
  const margin = size * .024;
  const step = (size - 2 * margin) / (side + 1);
  const thresholds = response ? gainLevels : levels;
  const fills = colors(palettes[palette], response);
  const paths = fills.map(() => new Path2D());
  const vertices = Array.from({ length: side + 2 }, (_, row) =>
    Array.from({ length: side + 2 }, (_, column) => [
      margin + column * step,
      margin + row * step,
      row === 0 || row > side || column === 0 || column > side ? 0 : values[(row - 1) * side + column - 1],
    ]),
  );

  function contour(triangle) {
    const minimum = Math.min(...triangle.map(vertex => vertex[2]));
    const maximum = Math.max(...triangle.map(vertex => vertex[2]));
    let lower = 0;
    while (lower < thresholds.length && thresholds[lower] <= minimum) lower++;
    for (let i = lower; i <= thresholds.length; i++) {
      const remaining = i > lower ? clip(triangle, thresholds[i - 1], true) : triangle;
      const last = i === thresholds.length || maximum < thresholds[i];
      addPolygon(paths[i], last ? remaining : clip(remaining, thresholds[i], false));
      if (last) break;
    }
  }

  for (let y = 0; y <= side; y++) for (let x = 0; x <= side; x++) {
    const a = vertices[y][x];
    const b = vertices[y][x + 1];
    const c = vertices[y + 1][x + 1];
    const d = vertices[y + 1][x];
    if ((x + y) % 2 === 0) {
      contour([a, b, c]);
      contour([a, c, d]);
    } else {
      contour([a, b, d]);
      contour([b, c, d]);
    }
  }

  context.clearRect(0, 0, size, size);
  fills.forEach((color, index) => {
    context.fillStyle = color;
    context.strokeStyle = color;
    context.lineWidth = Math.max(1, size / 600);
    context.stroke(paths[index]);
    context.fill(paths[index]);
  });
  context.strokeStyle = context.fillStyle = palettes[palette].ink;
  context.globalAlpha = .38;
  context.lineWidth = size / 1000;
  context.strokeRect(margin, margin, size - 2 * margin, size - 2 * margin);
  context.globalAlpha = 1;
}
