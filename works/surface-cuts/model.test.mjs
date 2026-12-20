import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { decodeGeometry, makeGenus, edgeInfo, edgePoint, pointCopies, pairCount, pose } from "./model.js";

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
