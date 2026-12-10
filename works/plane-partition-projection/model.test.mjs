import assert from 'node:assert/strict';
import { test } from 'node:test';
import { box, specimen, isIdeal, legal, edit, volume, surface, movedFaceIds, diagonal } from './model.js';

const pairs = corners => corners.map((point, i) => [point, corners[(i + 1) % corners.length]]);
const ident = point => point.join(',');
const small = [2, 2, 2];

function littleIdeals() {
  return Array.from({ length: 81 }, (_, code) =>
    Array.from({ length: 4 }, (_, index) => Math.floor(code / 3 ** index) % 3))
    .filter(heights => isIdeal(heights, small));
}

test('2×2×2 has 20 ideals, and the 5³ specimen is one legitimate ideal', () => {
  assert.equal(littleIdeals().length, 20);
  assert(isIdeal(specimen, box));
  assert(!isIdeal([0, 1, 0, 0], small));
  assert(!isIdeal([1, 0, 2, 0], small));
});

test('a legal corner adds exactly one cube and moves precisely its three exposed faces', () => {
  let edges = 0;
  for (const heights of littleIdeals()) {
    for (let index = 0; index < 4; index++) {
      for (const change of [1, -1]) {
        const changed = edit(heights, index, change, small);
        const expected = heights.with(index, heights[index] + change);
        assert.equal(legal(heights, index, change, small), isIdeal(expected, small));
        if (changed === heights) continue;
        assert.equal(volume(changed) - volume(heights), change);
        assert.deepEqual(edit(changed, index, -change, small), heights);
        const before = surface(heights, small);
        const after = new Map(surface(changed, small).map(face => [face.id, face.height]));
        assert.deepEqual(before.filter(face => face.height !== after.get(face.id)).map(face => face.id).sort(),
          movedFaceIds(heights, index, change, small).sort());
        edges++;
      }
    }
  }
  assert(edges > 0);
});

test('all interfaces tile the same hexagon without overlapping unit triangles', () => {
  let sharedBoundary;
  for (const heights of littleIdeals()) {
    const tiles = surface(heights, small);
    assert.deepEqual(['x', 'y', 'z'].map(axis => tiles.filter(face => face.axis === axis).length), [4, 4, 4]);
    const elementaryTriangles = new Set();
    const perimeter = new Map();
    for (const face of tiles) {
      const points = face.corners.map(diagonal);
      const [a, b, c, d] = points;
      const distance = ([x, y], [u, v]) => (x - u) ** 2 + (y - v) ** 2 - (x - u) * (y - v);
      const triangles = distance(a, c) === 1 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
      for (const triangle of triangles) {
        assert(triangle.every((p, i) => distance(p, triangle[(i + 1) % 3]) === 1));
        const key = triangle.map(ident).sort().join('|');
        assert(!elementaryTriangles.has(key));
        elementaryTriangles.add(key);
      }
      for (const side of pairs(points)) {
        const key = side.map(ident).sort().join('|');
        perimeter.set(key, (perimeter.get(key) ?? 0) + 1);
      }
    }
    assert.equal(elementaryTriangles.size, 24);
    assert([...perimeter.values()].every(count => count === 1 || count === 2));
    const boundary = [...perimeter].filter(([, count]) => count === 1).map(([key]) => key).sort();
    assert.equal(boundary.length, 12);
    sharedBoundary ??= boundary;
    assert.deepEqual(boundary, sharedBoundary);
  }
});
