import { test } from "node:test";
import assert from "node:assert/strict";
import {
  densityPoint, entropy, enumerateHeights, isotropic, lobachevsky,
  macMahon, maxEntropy, nearestGroup, pointDensity, specimenCatalog, surface,
} from "./model.js";

function close(value, expected, tolerance = 1e-10) {
  assert.ok(Math.abs(value - expected) < tolerance, value + " differs from " + expected);
}

test("Lobachevsky integral agrees with its Fourier expansion and vanishes on a simplex edge", () => {
  for (const theta of [0, .12, .37, 1.2, Math.PI / 2, 1.9, 3.04, Math.PI]) {
    let fourier = 0;
    for (let n = 1; n <= 24000; n++) fourier += Math.sin(2 * n * theta) / (2 * n * n);
    close(lobachevsky(theta), fourier, 1e-8);
  }
  for (let i = 0; i <= 20; i++) {
    const density = [i / 20, 1 - i / 20, 0];
    close(entropy(density), 0);
    close(entropy([density[1], density[2], density[0]]), 0);
  }
});

test("equal slopes maximize entropy on the sampled simplex and direction permutations agree", () => {
  close(maxEntropy, 0.32306594721945);
  for (let i = 1; i < 30; i++) {
    for (let j = 1; i + j < 30; j++) {
      const [p, q, r] = [i / 30, j / 30, (30 - i - j) / 30];
      assert.ok(entropy([p, q, r]) > 0);
      assert.ok(entropy([p, q, r]) <= maxEntropy + 1e-12);
      close(entropy([p, q, r]), entropy([q, r, p]));
    }
  }
});

test("the control inverts barycentric coordinates, clamping outside to the nearest side", () => {
  const triangle = [[0, 1], [2, 1], [1, 1 - Math.sqrt(3)]];
  for (const density of [isotropic, [.12, .44, .44], [1, 0, 0], [0, .28, .72]]) {
    const recovered = pointDensity(densityPoint(density, triangle), triangle);
    recovered.forEach((value, i) => close(value, density[i]));
  }
  assert.deepEqual(pointDensity([1, 5], triangle), [.5, .5, 0]);
  assert.deepEqual(pointDensity([-6, 1], triangle), [1, 0, 0]);
});

test("all 980 order ideals tile the same hexagon with nine tiles per direction", () => {
  assert.equal(enumerateHeights(1).length, 2);
  assert.equal(enumerateHeights(2).length, 20);
  const ideals = enumerateHeights(3);
  assert.equal(ideals.length, 980);
  assert.equal(ideals.length, macMahon(3));
  assert.equal(new Set(ideals.map(heights => heights.join(","))).size, 980);
  for (const heights of ideals) {
    heights.forEach((height, i) => {
      assert.ok(height >= 0 && height <= 3);
      assert.ok(i % 3 === 0 || height <= heights[i - 1]);
      assert.ok(i < 3 || height <= heights[i - 3]);
    });
    const projection = surface(heights);
    assert.equal(new Set(projection.map(tile => tile.id)).size, 27);
    assert.deepEqual([0, 1, 2].map(axis => projection.filter(tile => tile.axis === axis).length), [9, 9, 9]);
    const pieces = new Set();
    for (const tile of projection) {
      for (const indices of tile.triangles) {
        const vertices = indices.map(i => tile.vertices[i]);
        const [[ax, ay], [bx, by], [cx, cy]] = vertices;
        assert.equal(Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)), 1);
        assert.ok(vertices.every(([x, y]) => Math.max(Math.abs(x), Math.abs(y), Math.abs(x - y)) <= 3));
        pieces.add(vertices.map(vertex => vertex.join(",")).sort().join(";"));
      }
    }
    assert.equal(pieces.size, 54);
  }
});

test("all three fixed windows count area exactly, with the outer boundary fixing the global slope", () => {
  const catalog = specimenCatalog();
  assert.deepEqual(catalog.map(groups => groups.length), [10, 70, 1]);
  catalog.forEach((groups, i) => {
    const area = 6 * (i + 1) ** 2;
    const ids = groups.flatMap(group => group.specimens.map(specimen => specimen.id));
    assert.equal(ids.length, 980);
    assert.equal(new Set(ids).size, 980);
    assert.ok(groups.every(group => group.counts.reduce((sum, count) => sum + count) === area));
    const symmetry = new Map(groups.map(group => [group.counts.join(","), group.specimens.length]));
    for (const { counts: [a, b, c], specimens } of groups) {
      assert.equal(symmetry.get([a, c, b].join(",")), specimens.length);
      assert.equal(symmetry.get([b, a, c].join(",")), specimens.length);
    }
  });
  const samplesAtCenter = catalog.map(groups => nearestGroup(groups, isotropic));
  assert.deepEqual(samplesAtCenter.map(group => group.specimens.length), [416, 80, 980]);
  assert.deepEqual(samplesAtCenter.map(group => group.counts), [[2, 2, 2], [8, 8, 8], [18, 18, 18]]);
  assert.equal(nearestGroup(catalog[0], [1, 0, 0]).specimens.length, 20);
  assert.deepEqual(nearestGroup(catalog[0], [0, 1, 0]).density, [0, 1, 0]);
  assert.deepEqual(nearestGroup(catalog[2], [1, 0, 0]).density, isotropic);
});
