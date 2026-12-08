export function orbit(n, mirror, radius, angle) {
  if (!Number.isInteger(n) || n < 2 || n > 24 || !Number.isFinite(radius) || radius < 0 || !Number.isFinite(angle)) throw new RangeError("Invalid seed");
  const images = [];
  for (const sign of mirror ? [1, -1] : [1]) for (let k = 0; k < n; k++) {
    const a = sign * angle + 2 * Math.PI * k / n;
    const point = { x: radius * Math.cos(a), y: radius * Math.sin(a), k, reflected: sign < 0, multiplicity: 1 };
    const same = images.find(p => Math.hypot(p.x - point.x, p.y - point.y) < 1e-7);
    if (same) same.multiplicity++; else images.push(point);
  }
  return { images, order: n * (mirror ? 2 : 1), stabilizer: images[0].multiplicity };
}
export function petal({x,y}) {
  return `M 0 0 Q ${x*.5-y*.24} ${y*.5+x*.24} ${x} ${y} Q ${x*.5+y*.24} ${y*.5-x*.24} 0 0 Z`;
}

// Reflect in the horizontal axis first, then rotate counterclockwise.
export function transformStroke(points, n, turn, reflected) {
  const angle = 2 * Math.PI * turn / n;
  const cosine = Math.cos(angle), sine = Math.sin(angle);
  return points.map(([x, originalY]) => {
    const y = reflected ? -originalY : originalY;
    return [cosine * x - sine * y, sine * x + cosine * y];
  });
}

export const fundamentalRegion = [[0, 0], [.5, 0], [.5, .5]];

export function projectFundamental(point) {
  const [x, y] = point;
  if (0 <= y && y <= x && x <= .5) return [...point];
  let best = null, distance = Infinity;
  for (let i = 0; i < fundamentalRegion.length; i++) {
    const [a, b] = [fundamentalRegion[i], fundamentalRegion[(i + 1) % fundamentalRegion.length]];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
    const nearest = [a[0] + u * dx, a[1] + u * dy];
    const d = (x - nearest[0]) ** 2 + (y - nearest[1]) ** 2;
    if (d < distance) { best = nearest; distance = d; }
  }
  return best;
}

export function wallpaperStroke(points, turn, reflected, column, row) {
  return transformStroke(points, 4, turn, reflected).map(([x, y]) => [x + column, y + row]);
}

export const p4Region = [[0, 0], [.5, 0], [.5, .5], [0, .5]];

export function foldWallpaperStroke(points) {
  const fold = ([x, y]) => [Math.max(x, y), Math.min(x, y)];
  return points.flatMap((point, i) => {
    if (!i) return [fold(point)];
    const previous = points[i - 1];
    const d0 = previous[0] - previous[1], d1 = point[0] - point[1];
    if (d0 * d1 >= 0) return [fold(point)];
    const t = d0 / (d0 - d1);
    const crossing = previous[0] + (point[0] - previous[0]) * t;
    return [[crossing, crossing], fold(point)];
  });
}

export function wallpaperStrokeDistance(points, point) {
  let distance = Math.hypot(point[0] - points[0][0], point[1] - points[0][1]);
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const norm = dx * dx + dy * dy;
    if (!norm) continue;
    const t = Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / norm));
    distance = Math.min(distance, Math.hypot(point[0] - a[0] - dx * t, point[1] - a[1] - dy * t));
  }
  return distance;
}
