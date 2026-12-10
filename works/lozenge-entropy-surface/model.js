// Lobachevsky integral. Subtract its logarithmic singularity at zero before
// applying the 16-point Gauss–Legendre rule to the remaining smooth function.
const quadrature = [
  [0.0950125098376374, 0.189450610455069],
  [0.281603550779259, 0.182603415044924],
  [0.458016777657227, 0.169156519395003],
  [0.617876244402644, 0.149595988816577],
  [0.755404408355003, 0.124628971255534],
  [0.865631202387832, 0.095158511682493],
  [0.944575023073233, 0.062253523938648],
  [0.989400934991650, 0.027152459411754],
];
const logSinc = t => (t < 1e-3 ? Math.log1p(-t * t / 6 + t ** 4 / 120) : Math.log(Math.sin(t) / t));

export function lobachevsky(theta) {
  if (theta <= 0 || theta >= Math.PI) return 0;
  if (theta > Math.PI / 2) return -lobachevsky(Math.PI - theta);
  const half = theta / 2;
  const correction = quadrature.reduce((sum, [x, w]) => sum + w * (
    logSinc(half * (1 - x)) + logSinc(half * (1 + x))
  ), 0);
  return theta * (1 - Math.log(2 * theta)) - half * correction;
}

export function entropy(density) {
  return Math.max(0, density.reduce((sum, fraction) => sum + lobachevsky(Math.PI * fraction), 0) / Math.PI);
}

export const isotropic = Object.freeze([1 / 3, 1 / 3, 1 / 3]);
export const maxEntropy = entropy(isotropic);

export function densityPoint(density, vertices) {
  return [0, 1].map(axis => density.reduce((sum, fraction, i) => sum + fraction * vertices[i][axis], 0));
}

export function pointDensity([x, y], vertices) {
  const [[ax, ay], [bx, by], [cx, cy]] = vertices;
  const determinant = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
  const left = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / determinant;
  const right = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / determinant;
  const inside = [left, right, 1 - left - right];
  if (inside.every(value => value >= 0)) return inside;
  // Orthogonal projection to the closest side of an equilateral triangle.
  let best = null;
  let distance = Infinity;
  for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
    const [px, py] = vertices[i];
    const [dx, dy] = [vertices[j][0] - px, vertices[j][1] - py];
    const t = Math.max(0, Math.min(1, ((x - px) * dx + (y - py) * dy) / (dx * dx + dy * dy)));
    const nextDistance = (x - px - t * dx) ** 2 + (y - py - t * dy) ** 2;
    if (nextDistance < distance) {
      distance = nextDistance;
      best = [0, 0, 0];
      best[i] = 1 - t;
      best[j] = t;
    }
  }
  return best;
}

export const size = 3;
export const windowRadius = 1;
export const project = (x, y, z) => [x - z, y - z];
export const windowVertices = radius => [[-radius, -radius], [0, -radius], [radius, 0], [radius, radius], [0, radius], [-radius, 0]];

export function enumerateHeights(n = size) {
  const heights = Array(n * n).fill(0);
  const states = [];
  function visit(i) {
    if (i === heights.length) {
      states.push([...heights]);
      return;
    }
    const left = i % n ? heights[i - 1] : n;
    const back = i >= n ? heights[i - n] : n;
    for (let height = 0; height <= Math.min(left, back); height++) {
      heights[i] = height;
      visit(i + 1);
    }
  }
  visit(0);
  return states;
}

function face(axis, x, y, z) {
  const vertices = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => {
    if (axis === 0) return project(x, y + u, z + v);
    if (axis === 1) return project(x + u, y, z + v);
    return project(x + u, y + v, z);
  });
  // Pick the short diagonal, which is also a unit edge of the triangular grid.
  const diagonal = (a, b) => {
    const u = vertices[a][0] - vertices[b][0];
    const v = vertices[a][1] - vertices[b][1];
    return u * u - u * v + v * v;
  };
  const triangles = diagonal(0, 2) < diagonal(1, 3)
    ? [[0, 1, 2], [0, 2, 3]]
    : [[0, 1, 3], [1, 2, 3]];
  return { axis, vertices, triangles, id: `${axis}:${vertices[0].join(',')}` };
}

export function surface(heights, n = size) {
  const tiles = [];
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) tiles.push(face(2, x, y, heights[y * n + x]));
  }
  for (let z = 0; z < n; z++) {
    for (let y = 0; y < n; y++) {
      let x = 0;
      while (x < n && heights[y * n + x] > z) x++;
      tiles.push(face(0, x, y, z));
    }
    for (let x = 0; x < n; x++) {
      let y = 0;
      while (y < n && heights[y * n + x] > z) y++;
      tiles.push(face(1, x, y, z));
    }
  }
  return tiles;
}

export function localCounts(tiles, radius = windowRadius) {
  const counts = [0, 0, 0];
  for (const tile of tiles) {
    for (const indices of tile.triangles) {
      const [u, v] = [0, 1].map(axis => indices.reduce((sum, index) => sum + tile.vertices[index][axis], 0));
      if (Math.max(Math.abs(u), Math.abs(v), Math.abs(u - v)) < 3 * radius) counts[tile.axis]++;
    }
  }
  return counts;
}

export function specimenCatalog(n = size) {
  const radii = [1, 2, 3].filter(radius => radius <= n);
  const partitions = radii.map(() => new Map());
  enumerateHeights(n).forEach((heights, id) => {
    const tiles = surface(heights, n);
    radii.forEach((radius, i) => {
      const groups = partitions[i];
      const counts = localCounts(tiles, radius);
      const key = counts.join(',');
      if (!groups.has(key)) groups.set(key, {
        counts,
        density: counts.map(count => count / (6 * radius * radius)),
        specimens: [],
      });
      groups.get(key).specimens.push({ id, heights });
    });
  });
  return partitions.map(groups => [...groups.values()]);
}

export function nearestGroup(groups, target) {
  return groups.reduce((best, next) => {
    const distance = candidate => candidate.density.reduce(
      (sum, fraction, i) => sum + (fraction - target[i]) ** 2, 0,
    );
    return distance(next) < distance(best) - 1e-12 ? next : best;
  });
}

export function macMahon(n = size) {
  let numerator = 1n;
  let denominator = 1n;
  for (let x = 1; x <= n; x++) {
    for (let y = 1; y <= n; y++) {
      for (let z = 1; z <= n; z++) {
        numerator *= BigInt(x + y + z - 1);
        denominator *= BigInt(x + y + z - 2);
      }
    }
  }
  return Number(numerator / denominator);
}
