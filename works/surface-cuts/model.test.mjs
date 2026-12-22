import { test } from "node:test";
import { checkBoundary } from "../../tests/interaction-quality.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import {
  rotateView,
  viewMatrix,
  blendView,
  decodeGeometry,
  makeGenus,
  edgeInfo,
  edgePoint,
  pointCopies,
  pairCount,
  pose,
} from "./model.js";

for (let g = 0; g <= 4; g++)
  test("genus " + g + " | directed edge pairs, partial welds and Euler characteristic", () => {
    const d =
      g < 2
        ? null
        : decodeGeometry(
            Uint8Array.from(gunzipSync(readFileSync(new URL("./media/genus-" + g + ".bin", import.meta.url))))
              .buffer,
          );
    const mesh = makeGenus(g, d),
      n = pairCount(g),
      p = new Float32Array(3 * mesh.n);
    const distance = (a, b) => Math.hypot(...[0, 1, 2].map((i) => p[a * 3 + i] - p[b * 3 + i]));
    assert.equal(mesh.sides.length, n * 2);
    for (let j = 0; j <= n * 12; j++) {
      const stage = j / 12;
      pose(mesh, g, stage, p);
      assert(p.every(Number.isFinite));
      mesh.sides.forEach((line, i) => {
        const { mate, k, rev } = edgeInfo(g, i),
          other = mesh.sides[mate];
        assert.equal(edgeInfo(g, mate).mate, i);
        assert.equal(rev, !edgeInfo(g, mate).rev);
        assert.equal(other.length, line.length);
        const gap = Math.max(...line.map((v, t) => distance(v, other.at(-1 - t))));
        assert.equal(gap < 1e-6, stage >= k + 1);
      });
    }
    const copies = pointCopies(mesh, g, edgePoint(mesh, 0, 1, 0.3));
    assert.equal(copies.length, 2);
    assert(distance(copies[0].a, copies[1].b) < 1e-6);
    assert(distance(copies[0].b, copies[1].a) < 1e-6);
    const corners = mesh.sides.map((l) => l[0]);
    const vertexCount = corners.filter(
      (a, i) => !corners.slice(0, i).some((b) => distance(a, b) < 1e-6),
    ).length;
    assert.equal(vertexCount - n + 1, 2 - 2 * g);
    assert.equal(pointCopies(mesh, g, edgePoint(mesh, 0, 0, 0)).length, g ? 4 * g : 1);
  });

// Include the newly joined seams, which have separate indices in the flat mesh.
function adjacentFaces(mesh, g) {
  const { f, n, sides } = mesh;
  const pending = new Map(),
    neighbors = [];
  const key = (a, b) => Math.min(a, b) * n + Math.max(a, b);
  for (let j = 0; j < f.length; j += 3) {
    for (let i = 0; i < 3; i++) {
      const id = key(f[j + i], f[j + ((i + 1) % 3)]);
      if (pending.has(id)) neighbors.push([pending.get(id), j, 0]);
      else pending.set(id, j);
    }
  }
  sides.forEach((line, i) => {
    const { k, mate, rev } = edgeInfo(g, i);
    if (rev) return;
    const other = sides[mate];
    for (let j = 1; j < line.length; j++) {
      neighbors.push([
        pending.get(key(line[j - 1], line[j])),
        pending.get(key(other.at(-j), other.at(-j - 1))),
        k + 1,
      ]);
    }
  });
  return neighbors;
}
for (const g of [3, 4])
  test("genus " + g + " | no sharp creases during folding in either direction", () => {
    const data = gunzipSync(readFileSync(new URL("./media/genus-" + g + ".bin", import.meta.url)));
    const mesh = makeGenus(g, decodeGeometry(Uint8Array.from(data).buffer)),
      { f, n, sides } = mesh;
    const neighbors = adjacentFaces(mesh, g),
      p = new Float32Array(3 * n),
      normal = new Float64Array(f.length);
    function check(welded, label) {
      for (let j = 0; j < f.length; j += 3) {
        const a = 3 * f[j],
          b = 3 * f[j + 1],
          c = 3 * f[j + 2];
        const x = p[b] - p[a],
          y = p[b + 1] - p[a + 1],
          z = p[b + 2] - p[a + 2];
        const u = p[c] - p[a],
          v = p[c + 1] - p[a + 1],
          w = p[c + 2] - p[a + 2];
        const X = y * w - z * v,
          Y = z * u - x * w,
          Z = x * v - y * u;
        const length = Math.sqrt(X * X + Y * Y + Z * Z);
        assert(length > 1e-8, label);
        normal[j] = X / length;
        normal[j + 1] = Y / length;
        normal[j + 2] = Z / length;
      }
      let lowest = 1;
      for (const [a, b, required] of neighbors)
        if (required <= welded) {
          lowest = Math.min(
            lowest,
            normal[a] * normal[b] + normal[a + 1] * normal[b + 1] + normal[a + 2] * normal[b + 2],
          );
        }
      assert(lowest > 0.5, label + " | adjacent triangles turn by 60° or more");
      // True polygon corners are intentionally excluded from the tangent bound.
      for (const side of sides) {
        let a = 3 * side[0],
          dx = 0,
          dy = 0,
          dz = 0,
          prev = 0;
        for (let j = 1; j < side.length; j++) {
          const b = 3 * side[j],
            x = p[b] - p[a],
            y = p[b + 1] - p[a + 1],
            z = p[b + 2] - p[a + 2];
          const len = Math.sqrt(x * x + y * y + z * z);
          if (j > 1)
            assert(
              x * dx + y * dy + z * dz > Math.cos(Math.PI / 6) * len * prev,
              label + " | cut turns by 30° or more",
            );
          dx = x;
          dy = y;
          dz = z;
          prev = len;
          a = b;
        }
      }
    }
    for (let i = 0; i <= 100; i++) {
      mesh.at(i / 100, p);
      check(i === 0 ? 2 * g : 0, "open " + i + "%");
    }
    for (let i = 0; i <= 2 * g * 20; i++) {
      pose(mesh, g, i / 20, p);
      check(Math.floor(i / 20), "pair " + i / 20);
    }
  });

test("dragging follows the screen axes after a quarter or half turn", () => {
  const initial = [1, 0, 0, 0];
  for (const yaw of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const q = rotateView(initial, yaw, 0);
    const front = viewMatrix(q).slice(6);
    for (const [dx, dy] of [
      [0, 0.15],
      [0.15, 0],
      [-0.1, 0.2],
    ]) {
      const turned = rotateView(q, dx, dy);
      const m = viewMatrix(turned);
      const project = (row) => front.reduce((sum, a, i) => sum + a * m[3 * row + i], 0);
      const angle = Math.hypot(dx, dy);
      assert(Math.abs(project(0) - (dx * Math.sin(angle)) / angle) < 1e-12);
      assert(Math.abs(project(1) - (dy * Math.sin(angle)) / angle) < 1e-12);
      assert(rotateView(turned, -dx, -dy).every((v, i) => Math.abs(v - q[i]) < 1e-12));
    }
  }
  const fullTurn = rotateView(initial, 2 * Math.PI, 0);
  assert(Math.abs(blendView(fullTurn, initial, 0.5)[0]) > 0.999999);
});

test("torus | each cut stays smooth through opening and closing", () => {
  const mesh = makeGenus(1);
  const p = new Float32Array(3 * mesh.n);
  for (let i = 0; i <= 200; i++) {
    mesh.at(1 - Math.abs(i - 100) / 100, p);
    for (const side of mesh.sides) {
      const points = side.map(k => p.subarray(3 * k, 3 * k + 3));
      checkBoundary(points, { maxTurnDeg: 30 });
    }
  }
});
