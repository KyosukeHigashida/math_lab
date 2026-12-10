import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  box, specimen, isIdeal, edit, canEdit, pathsFromHeights, heightsFromPaths, nudgePath,
  pathMatrix, determinant, macMahon, surface, project,
} from './model.js';

function* ideals(size, prefix = []) {
  const { rows, columns, ceiling } = size;
  if (prefix.length === rows * columns) {
    yield prefix;
    return;
  }
  const index = prefix.length;
  const left = index % columns === 0 ? ceiling : prefix[index - 1];
  const above = index < columns ? ceiling : prefix[index - columns];
  for (let h = 0; h <= Math.min(left, above); h++) yield* ideals(size, [...prefix, h]);
}

function* singlePaths(columns, ceiling, points) {
  if (!columns && !ceiling) {
    yield points;
    return;
  }
  const [x, y] = points.at(-1);
  if (columns) yield* singlePaths(columns - 1, ceiling, [...points, [x + 1, y]]);
  if (ceiling) yield* singlePaths(columns, ceiling - 1, [...points, [x, y + 1]]);
}

function* families(size, paths = []) {
  const row = paths.length;
  if (row === size.rows) {
    yield paths;
    return;
  }
  const used = new Set(paths.flat().map(point => point.join(',')));
  for (const candidate of singlePaths(size.columns, size.ceiling, [[row, -row]])) {
    if (candidate.every(point => !used.has(point.join(',')))) yield* families(size, [...paths, candidate]);
  }
}

test('small boxes: independent exhaustive ideals, disjoint NE paths and both exact count formulas coincide', () => {
  const cases = [
    [{ rows: 1, columns: 1, ceiling: 0 }, 1n],
    [{ rows: 1, columns: 2, ceiling: 2 }, 6n],
    [{ rows: 2, columns: 2, ceiling: 2 }, 20n],
    [{ rows: 3, columns: 2, ceiling: 2 }, 50n],
  ];
  for (const [size, count] of cases) {
    const all = [...ideals(size)];
    const independent = [...families(size)];
    const codes = new Set(independent.map(paths => heightsFromPaths(paths, size).join(',')));
    assert.equal(BigInt(all.length), count);
    assert.equal(BigInt(independent.length), count);
    assert.equal(codes.size, independent.length);
    for (const heights of all) {
      const paths = pathsFromHeights(heights, size).map(path => path.points);
      assert.deepEqual(heightsFromPaths(paths, size), heights);
      assert(codes.has(heights.join(',')));
    }
    assert.equal(determinant(pathMatrix(size)), count);
    assert.equal(macMahon(size), count);
  }
  assert.equal(determinant(pathMatrix(box)), 1_646_568n);
  assert.equal(macMahon(box), 1_646_568n);
});

test('an east or north step cuts through the center of its own projected rhombus', () => {
  assert(isIdeal(specimen));
  const faces = surface(specimen);
  const paths = pathsFromHeights(specimen);
  assert.deepEqual(['x', 'y', 'z'].map(axis => faces.filter(face => face.axis === axis).length), [16, 20, 20]);
  const faceById = new Map(faces.map(face => [face.id, face]));
  const visited = new Set();
  for (const path of paths) {
    path.steps.forEach((step, i) => {
      assert(!visited.has(step.face));
      visited.add(step.face);
      const [a, b] = [path.points[i], path.points[i + 1]];
      const stepMid = [(a[0] + b[0]) / 2 + .5, (a[1] + b[1]) / 2 - .5];
      const corners = faceById.get(step.face).corners.map(point => project(point));
      const cellMid = [(corners[0][0] + corners[2][0]) / 2, (corners[0][1] + corners[2][1]) / 2];
      assert.deepEqual(stepMid, cellMid);
    });
  }
  assert.equal(visited.size, 36);
});

test('local corner swaps accept exactly the legal cube edits and retain all other paths', () => {
  const size = { rows: 3, columns: 2, ceiling: 2 };
  for (const heights of ideals(size)) {
    const paths = pathsFromHeights(heights, size);
    for (const index of heights.keys()) {
      for (const delta of [-1, 1]) {
        const next = nudgePath(paths, index, delta, size);
        assert.equal(next !== null, canEdit(heights, index, delta, size));
        if (!next) continue;
        assert.deepEqual(next, edit(heights, index, delta, size));
        const changed = pathsFromHeights(next, size);
        const row = Math.floor(index / size.columns);
        for (const path of paths) {
          if (path.row === row) assert.equal(path.points.filter((point, i) => point.join(',') !== changed[row].points[i].join(',')).length, 1);
          else assert.deepEqual(path, changed[path.row]);
        }
      }
    }
  }
});

test('inverse rejects intersections and invalid steps', () => {
  const size = { rows: 2, columns: 1, ceiling: 1 };
  assert.throws(() => heightsFromPaths([[[0, 0], [1, 0], [1, 1]], [[1, -1], [1, 0], [2, 0]]], size), /intersect/);
  assert.throws(() => heightsFromPaths([[[0, 0], [1, 1], [1, 1]], [[1, -1], [2, -1], [2, 0]]], size), /steps/);
});
