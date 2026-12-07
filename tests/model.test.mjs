import assert from "node:assert/strict";
import test from "node:test";
import * as robot from "../works/robot-space/model.js";
import * as hanoi from "../works/hanoi/model.js";
import { position } from "../works/hanoi/view.js";
import { motions, sample } from "../works/motion-functions/model.js";

test("配置空間の壁・角への接触、半径と許容領域の単調性", () => {
  assert(robot.isAllowed(robot.initial));
  assert(!robot.isAllowed({ x: 0.4, y: 1, r: 0.4 }));
  assert(robot.isAllowed({ x: 0.40001, y: 1, r: 0.4 }));
  assert(!robot.isAllowed({ x: 1.4, y: 2, r: 0.4 }));
  assert(robot.isAllowed({ x: 1.39999, y: 2, r: 0.4 }));
  const o = robot.obstacles[0];
  assert(
    !robot.isAllowed({
      x: o.x - 0.4 / Math.sqrt(2),
      y: o.y - 0.4 / Math.sqrt(2),
      r: 0.4,
    }),
  );
  assert(
    robot.isAllowed({
      x: o.x - 0.401 / Math.sqrt(2),
      y: o.y - 0.401 / Math.sqrt(2),
      r: 0.4,
    }),
  );
  for (let x = 0; x <= 6; x += 0.1)
    for (let y = 0; y <= 5; y += 0.1)
      for (let r = 0.1; r < 0.8; r += 0.1) {
        if (robot.isAllowed({ x, y, r: r + 0.1 }))
          assert(robot.isAllowed({ x, y, r }));
      }
  for (const r of [0.1, 0.4, 0.8])
    for (const [i, box] of robot.forbiddenGeometry(r).rounded.entries()) {
      assert.equal(box.radius, r);
      assert.equal(box.width, robot.obstacles[i].width + 2 * r);
    }
});
test("ハノイの合法手・連結性・最短距離と描画位置", () => {
  for (const n of [1, 2, 3]) {
    const all = hanoi.states(n);
    assert.equal(all.length, 3 ** n);
    assert.equal(hanoi.edges(n).length, (3 ** (n + 1) - 3) / 2);
    assert.equal(
      new Set(all.map((s) => position(s).join(","))).size,
      all.length,
      "drawing positions must be distinct",
    );
    const seen = new Set(),
      pending = [Array(n).fill(0)];
    for (let i = 0; i < pending.length; i++) {
      const s = pending[i];
      if (seen.has(hanoi.key(s))) continue;
      seen.add(hanoi.key(s));
      for (const t of hanoi.moves(s)) {
        const changed = s
          .map((p, j) => (p !== t[j] ? j : -1))
          .filter((j) => j >= 0);
        assert.equal(changed.length, 1);
        const disk = changed[0];
        assert(!s.slice(0, disk).includes(s[disk]));
        assert(!s.slice(0, disk).includes(t[disk]));
        assert(hanoi.moves(t).some((u) => hanoi.key(u) === hanoi.key(s)));
        pending.push(t);
      }
    }
    assert.equal(seen.size, 3 ** n);
    assert.equal(
      hanoi.shortestDistance(Array(n).fill(0), Array(n).fill(2)),
      2 ** n - 1,
    );
  }
});
test("運動の初期位置・停止・帰還と描画サンプリング", () => {
  for (const m of motions) {
    assert.equal(m.value(0), 0);
    assert.equal(sample(m).length, 81);
    assert(sample(m).every(([t, x]) => t >= 0 && t <= 1 && x >= 0 && x <= 1));
  }
  assert.equal(motions[2].value(0.5), 1);
  assert.equal(motions[2].value(0.8), 1);
  assert.equal(motions[3].value(1), 0);
  assert.equal(motions[3].value(0.5), 1);
});
