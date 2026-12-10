const range32 = 2 ** 32;

export function randomStream(seed) {
  let state = seed >>> 0;

  function nextUint() {
    state = (state + 0x6d2b79f5) >>> 0;
    let n = Math.imul(state ^ (state >>> 15), state | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return (n ^ (n >>> 14)) >>> 0;
  }

  return {
    unit: () => nextUint() / range32,
    index(bound) {
      const threshold = range32 - range32 % bound;
      let n = nextUint();
      while (n >= threshold) n = nextUint();
      return n % bound;
    },
  };
}

export function emptyBox(size) {
  return new Uint8Array(size ** 2);
}

export function staircase(size) {
  return Uint8Array.from({ length: size ** 2 }, (_, i) =>
    Math.max(0, Math.min(size, Math.floor((size * 1.5) - (i % size) - Math.floor(i / size)))),
  );
}

export function isIdeal(heights, size) {
  if (heights.length !== size ** 2) return false;
  return heights.every((h, i) =>
    Number.isInteger(h) && h >= 0 && h <= size &&
    (i % size === 0 || h <= heights[i - 1]) &&
    (i < size || h <= heights[i - size]),
  );
}

export function volume(heights) {
  return heights.reduce((sum, value) => sum + value, 0);
}

export function legalFlip(heights, size, x, y, z) {
  if ([x, y, z].some(c => !Number.isInteger(c) || c < 0 || c >= size)) {
    return { legal: false, delta: 0 };
  }

  const index = y * size + x;
  const top = heights[index];
  const delta = z < top ? -1 : 1;
  if (delta === 1) {
    return {
      delta,
      legal: z === top && (x === 0 || heights[index - 1] > z) &&
        (y === 0 || heights[index - size] > z),
    };
  }
  return {
    delta,
    legal: z === top - 1 && (x === size - 1 || heights[index + 1] <= z) &&
      (y === size - 1 || heights[index + size] <= z),
  };
}

export function attempt(heights, size, q, site, roll) {
  const { x, y, z } = site;
  const { delta, legal } = legalFlip(heights, size, x, y, z);
  const acceptance = legal ? Math.min(1, q ** delta) / 2 : 0;
  const accepted = roll < acceptance;
  if (!accepted) return { heights, site, delta, legal, acceptance, accepted, roll };

  const next = heights.slice();
  next[y * size + x] += delta;
  return { heights: next, site, delta, legal, acceptance, accepted, roll };
}

export function randomAttempt(heights, size, q, random) {
  const i = random.index(size ** 3);
  const site = { x: i % size, y: Math.floor(i / size) % size, z: Math.floor(i / size ** 2) };
  return attempt(heights, size, q, site, random.unit());
}

// A projected tile is the face separating the initial occupied segment of
// each axis-parallel line from the rest of the line. Include faces at both
// box boundaries, even when the occupied segment has length zero or size.
export function interfaceFaces(heights, size) {
  const faces = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const z = heights[y * size + x];
      faces.push({ id: `z:${x},${y}`, axis: 'z', x, y, z });
    }
  }
  for (let z = 0; z < size; z++) {
    for (let t = 0; t < size; t++) {
      let x = 0;
      let y = 0;
      while (x < size && heights[t * size + x] > z) x++;
      while (y < size && heights[y * size + t] > z) y++;
      faces.push({ id: `x:${t},${z}`, axis: 'x', x, y: t, z });
      faces.push({ id: `y:${t},${z}`, axis: 'y', x: t, y, z });
    }
  }
  return faces;
}

export function faceSites(face) {
  const { x, y, z, axis } = face;
  const add = { x, y, z };
  return [add, { ...add, [axis]: add[axis] - 1 }];
}

export function expectedVolume(size, q) {
  if (q === 1) return size ** 3 / 2;
  const log = Math.log(q);
  const derivative = m => -m * Math.exp(m * log) / Math.expm1(m * log);
  let answer = 0;
  for (let i = 1; i <= size; i++) {
    for (let j = 1; j <= size; j++) {
      // The k factors telescope in the weighted MacMahon product.
      answer += derivative(i + j - 1) - derivative(i + j + size - 1);
    }
  }
  return answer;
}

export function faceVertices(face) {
  const { x, y, z, axis } = face;
  const a = [axis === 'x' ? 0 : 1, axis === 'x' ? 1 : 0, 0];
  const b = [0, axis === 'z' ? 1 : 0, axis === 'z' ? 0 : 1];
  return [[x, y, z], [x + a[0], y + a[1], z], [x + a[0], y + a[1] + b[1], z + b[2]], [x, y + b[1], z + b[2]]];
}

export function latticeProjection([x, y, z]) {
  return [x - y, x + y - 2 * z];
}

const cubeFaces = [
  { axis: 'x', x: 0, y: 0, z: 0 },
  { axis: 'y', x: 0, y: 0, z: 0 },
  { axis: 'z', x: 0, y: 0, z: 0 },
];

export function adjacentFaces(site, far) {
  return cubeFaces.map(face => faceVertices({
    axis: face.axis,
    x: site.x + (far && face.axis === 'x' ? 1 : 0),
    y: site.y + (far && face.axis === 'y' ? 1 : 0),
    z: site.z + (far && face.axis === 'z' ? 1 : 0),
  }));
}
