import test from "node:test";
import assert from "node:assert/strict";
import {
  dot,
  norm,
  unit,
  cross,
  transport,
  area,
  holonomy,
  wrap,
} from "./model.js";
const close = (a, b) => assert(Math.abs(a - b) < 1e-10);
test("octant area, signed holonomy, reversed loop and edge roundtrip", () => {
  const p = [1, 0, 0],
    q = [0, 1, 0],
    r = [0, 0, 1],
    v = [0, 1, 0];
  close(area([p, q, r]), Math.PI / 2);
  close(holonomy([p, q, r], v), Math.PI / 2);
  close(holonomy([p, r, q], v), -Math.PI / 2);
  transport(q, p, transport(p, q, v)).forEach((x, i) => close(x, v[i]));
});
test("tangency and norm at every intermediate point; Gauss–Bonnet for varied triangles", () => {
  for (let i = 1; i <= 80; i++) {
    const p = unit([1, 0.01 * i, 0.2]),
      q = unit([0.1, 1, 0.003 * i]),
      r = unit([0.002 * i, 0.2, 1]),
      v = unit(cross(p, [0, 0, 1]));
    for (let t = 0; t <= 1; t += 0.1) {
      const at = transport(p, q, p, t),
        w = transport(p, q, v, t);
      close(dot(at, w), 0);
      close(norm(w), 1);
    }
    close(wrap(holonomy([p, q, r], v) - area([p, q, r])), 0);
  }
  assert.throws(() => transport([1, 0, 0], [-1, 0, 0], [0, 1, 0]));
});
