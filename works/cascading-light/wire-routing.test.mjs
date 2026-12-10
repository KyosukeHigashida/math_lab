import assert from "node:assert/strict";
import { test } from "node:test";
import { routeLength, wirePath, wirePoint, wireRoutes } from "./media/wire-routing.js";

test("a crossing is a break in the underpass only, with no change to either route", () => {
  const points = [[0, 50], [100, 50], [50, 0], [50, 100]];
  const edges = [[0, 1], [2, 3]];
  const [over, under] = wireRoutes(edges, points, true);
  assert(over.every(segment => segment.gaps.length === 0));
  assert(under.some(segment => segment.gaps.length > 0));
  assert.equal(routeLength(under), 89);
  const crossing = wirePoint(under, 44.5);
  assert.deepEqual(crossing.point, [50, 50]);
  assert.equal(crossing.visible, false);
  assert.equal(wirePoint(under, 55).visible, true);
  assert.equal(wirePath(under, 40, 48), "");
  assert.match(wirePath(under), /^M[^M]+M[^M]+$/);
  assert.deepEqual(edges, [[0, 1], [2, 3]]);
  assert.deepEqual(points, [[0, 50], [100, 50], [50, 0], [50, 100]]);
});

test("a pulse at constant distance follows every bend of an orthogonal route", () => {
  const [route] = wireRoutes([[0, 1]], [[10, 20], [90, 50]], true);
  assert.equal(route.length, 3);
  const [start, bend, end] = route;
  assert.deepEqual(wirePoint(route, 0).point, [16, 20]);
  const down = wirePoint(route, start.length + bend.length * 0.5);
  assert.equal(down.angle, 90);
  assert.equal(down.point[1], 35);
  assert.deepEqual(wirePoint(route, routeLength(route)).point, end.end);
  assert.match(wirePath(route, start.length - 1, start.length + 1), /^M[^ML]+L[^ML]+L[^ML]+$/);
});

test("independent edges leaving the same side take distinct ports", () => {
  const [a, b] = wireRoutes([[0, 1], [0, 2]], [[0, 0], [100, 20], [70, 5]], true);
  assert.notDeepEqual(a[0].start, b[0].start);
  const [straight] = wireRoutes([[0, 1]], [[1, 1], [4, 5]], false);
  assert.equal(wirePath(straight), "M1 1L4 5");
  assert.equal(routeLength(straight), 5);
});
