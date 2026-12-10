import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  adjacentFaces, attempt, emptyBox, expectedVolume, faceVertices, interfaceFaces,
  isIdeal, latticeProjection, legalFlip, randomAttempt, randomStream, staircase, volume,
} from './model.js';

function allIdeals(size) {
  const result = [];
  for (let encoding = 0; encoding < (size + 1) ** (size ** 2); encoding++) {
    const heights = Uint8Array.from({ length: size ** 2 }, (_, j) =>
      Math.floor(encoding / (size + 1) ** j) % (size + 1),
    );
    if (isIdeal(heights, size)) result.push(heights);
  }
  return result;
}

const sites = [];
for (let z = 0; z < 2; z++) for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
  sites.push({ x, y, z });
}

test('all 20 ideals of the two-cube box have reversible legal flips', () => {
  const ideals = allIdeals(2);
  assert.equal(ideals.length, 20);
  for (const state of ideals) {
    for (const site of sites) {
      const proposal = attempt(state, 2, 1, site, 0);
      if (!proposal.legal) {
        assert.equal(proposal.heights, state);
        continue;
      }
      assert(isIdeal(proposal.heights, 2));
      assert.equal(volume(proposal.heights) - volume(state), proposal.delta);
      assert.deepEqual(attempt(proposal.heights, 2, 1, site, 0).heights, state);
    }
  }
  assert.deepEqual(legalFlip(emptyBox(2), 2, 1, 0, 0), { delta: 1, legal: false });
  assert.deepEqual(legalFlip(emptyBox(2), 2, -1, 0, 0), { delta: 0, legal: false });
});

test('all individual transition probabilities satisfy detailed balance', () => {
  for (const q of [0.61, 1, 1.43]) {
    for (const state of allIdeals(2)) {
      let row = 0;
      for (const site of sites) {
        const proposal = attempt(state, 2, q, site, 0);
        row += proposal.acceptance / sites.length;
        if (!proposal.accepted) continue;
        const reverse = attempt(proposal.heights, 2, q, site, 0);
        const forwardWeight = q ** volume(state) * proposal.acceptance / sites.length;
        const reverseWeight = q ** volume(proposal.heights) * reverse.acceptance / sites.length;
        assert(Math.abs(forwardWeight - reverseWeight) < 1e-14);
      }
      assert(row <= 0.5);
    }
  }
});

test('expected volume agrees with weighted enumeration', () => {
  for (const q of [0.7, 0.98, 1, 1.02, 1.4]) {
    let z = 0;
    let moment = 0;
    for (const state of allIdeals(2)) {
      const v = volume(state);
      z += q ** v;
      moment += v * q ** v;
    }
    assert(Math.abs(expectedVolume(2, q) - moment / z) < 1e-10);
  }
});

function vertexID(point) {
  return point.join(',');
}

function silhouette(vertices) {
  return [...new Set(vertices.map(vertexID))].sort();
}

test('every ideal tiles the fixed hexagon and each flip changes exactly three faces', () => {
  const boundary = [[0, 0], [2, 2], [2, 6], [0, 8], [-2, 6], [-2, 2]];
  const normalize = ([x, y]) => [x, y + 4];
  for (const heights of allIdeals(2)) {
    const faces = interfaceFaces(heights, 2);
    for (const axis of ['x', 'y', 'z']) assert.equal(faces.filter(face => face.axis === axis).length, 4);
    const edgeMultiplicity = new Map();

    for (const face of faces) {
      const points = faceVertices(face).map(latticeProjection);
      for (let i = 0; i < 4; i++) {
        const segment = silhouette([points[i], points[(i + 1) % 4]]).join(';');
        edgeMultiplicity.set(segment, (edgeMultiplicity.get(segment) ?? 0) + 1);
      }
    }
    assert([...edgeMultiplicity.values()].every(count => count === 1 || count === 2));
    const outer = [...edgeMultiplicity].filter(([, count]) => count === 1);
    assert.equal(outer.length, 12);
    const endpoints = outer.flatMap(([segment]) => segment.split(';').map(p => normalize(p.split(',').map(Number))));
    for (const p of boundary) assert(endpoints.some(q => vertexID(p) === vertexID(q)));

    for (const site of sites) {
      const move = attempt(heights, 2, 1, site, 0);
      if (!move.accepted) continue;
      const next = new Map(interfaceFaces(move.heights, 2).map(face => [face.id, face]));
      const changed = faces.filter(face => JSON.stringify(face) !== JSON.stringify(next.get(face.id)));
      assert.equal(changed.length, 3);
      const beforeBoundary = silhouette(adjacentFaces(site, move.delta === -1).flat().map(latticeProjection));
      const afterBoundary = silhouette(adjacentFaces(site, move.delta === 1).flat().map(latticeProjection));
      assert.deepEqual(beforeBoundary, afterBoundary);
    }
  }
});

test('seeded trajectories are reproducible and remain valid after 1000 proposals', () => {
  function trajectory(seed) {
    const random = randomStream(seed);
    let state = staircase(7);
    const signatures = [];
    for (let k = 0; k < 1000; k++) {
      const step = randomAttempt(state, 7, 0.89, random);
      state = step.heights;
      assert(isIdeal(state, 7));
      signatures.push([step.site, step.roll, volume(state)]);
    }
    return signatures;
  }
  assert.deepEqual(trajectory(314159), trajectory(314159));
  assert.notDeepEqual(trajectory(314159), trajectory(314160));
});
