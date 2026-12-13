import assert from "node:assert/strict";
import { test } from "node:test";
import { filamentRoutes, routeLength, wirePath, wirePoint, wireRoutes } from "./media/wire-routing.js";

test("a bridge passes above an unrelated wire without changing either attachment", () => {
  const points = [[0, 50], [100, 50], [50, 0], [50, 100]];
  const edges = [[0, 1], [2, 3]];
  const [under, over] = filamentRoutes(edges, points, a => a === 2);
  assert.equal(over[0].gaps.length, 0);
  assert.equal(under[0].gaps.length, 1);
  const [a, b] = under[0].gaps[0];
  assert.equal(wirePoint(under, (a + b) / 2).visible, false);
  assert.equal(wirePath(under, a, b), "");
  assert.match(wirePath(under), /^M[^M]+M[^M]+$/);
  assert.deepEqual(wirePoint(under, 0).point, points[0]);
  assert.deepEqual(wirePoint(under, routeLength(under)).point, points[1]);
  assert.deepEqual(edges, [[0, 1], [2, 3]]);
});

test("the moving point and its cropped quadratic tail meet at the same coordinate", () => {
  const [route] = filamentRoutes([[0, 1]], [[10, 20], [90, 50]], () => false);
  const length = routeLength(route);
  assert(length > Math.hypot(80, 30));
  assert.match(wirePath(route), /^M[^Q]+Q[^M]+$/);
  for (const progress of [.01, .15, .34, .8, .98]) {
    const distance = progress * length;
    const { point, angle } = wirePoint(route, distance);
    const tail = wirePath(route, Math.max(0, distance - 9), distance);
    assert.deepEqual(tail.split(" ").slice(-2).map(Number), point);
    const ahead = wirePoint(route, distance + .01).point;
    const nextAngle = Math.atan2(ahead[1] - point[1], ahead[0] - point[0]) * 180 / Math.PI;
    assert(Math.abs(nextAngle - angle) < .1);
  }
});

test("incident wires meet without an artificial gap and historical straight wires are unchanged", () => {
  const [a, b] = filamentRoutes([[0, 1], [0, 2]], [[0, 0], [100, 20], [45, 70]], () => false);
  assert.deepEqual(wirePoint(a, 0).point, wirePoint(b, 0).point);
  assert.equal(a[0].gaps.length + b[0].gaps.length, 0);
  const [straight] = wireRoutes([[0, 1]], [[1, 1], [4, 5]]);
  assert.equal(wirePath(straight), "M1 1L4 5");
  assert.equal(routeLength(straight), 5);
});

test("passing behind an unrelated node does not add a visible attachment", () => {
  const [route] = filamentRoutes([[0, 1]], [[0, 0], [100, 0], [50, -23]], () => true);
  const length = routeLength(route);
  assert.equal(wirePoint(route, length / 2).visible, false);
  assert.equal(wirePoint(route, 0).visible, true);
  assert.equal(wirePoint(route, length).visible, true);
  assert.match(wirePath(route), /^M[^M]+M[^M]+$/);
});
