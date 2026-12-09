import assert from 'node:assert/strict';
import test from 'node:test';
import { key, moves, shortestDistance, shortestRoute, states } from './model.js';
import * as hanoi from "./model.js";
import { position } from "./view.js";

test('弧を一手ずつたどる最短路と同長経路の個数', () => {
  const all = states(3);
  for (const start of all) for (const goal of all) {
    const { route, ways } = shortestRoute(start,goal);
    assert.deepEqual(route[0],start);
    assert.deepEqual(route.at(-1),goal);
    assert.equal(route.length-1,shortestDistance(start,goal));
    assert(ways >= 1);
    for(let i=1;i<route.length;i++) assert(moves(route[i-1]).some(next=>key(next)===key(route[i])));
  }
  assert.equal(shortestRoute([0,0,1],[0,1,0]).ways,2);
});

test('固定した大円盤の下には同じ小グラフが三つ現れ、境界をつなぐ合法手は各組一本', async () => {
  const { edges, subgraph } = await import('./model.js');
  for (let n = 2; n <= 5; n++) for (const suffix of [[], ...states(n-2 || 1).slice(0,3)]) {
    if (suffix.length > n-2) continue;
    const { free, states: full, arcs } = subgraph(n, suffix);
    assert.equal(full.length, 3 ** free);
    const expected = new Set(edges(free - 1).map(pair => pair.join(':')));
    for (let peg = 0; peg < 3; peg++) {
      const local = subgraph(n, [peg, ...suffix]);
      assert.equal(local.states.length, 3 ** (free - 1));
      assert.deepEqual(new Set(local.arcs.map(({start,end}) =>
        [start,end].map(s => key(s.slice(0,free-1))).join(':'))), expected);
    }
    const crossings = arcs.filter(arc => arc.disk === free - 1);
    assert.equal(crossings.length, 3);
    assert.equal(new Set(crossings.map(({start,end,disk}) => [start[disk],end[disk]].sort().join(':'))).size,3);
    for (const { start, end, disk } of crossings) {
      const third = 3 - start[disk] - end[disk];
      assert(start.slice(0,disk).every(p => p===third));
    }
  }
});

test("a distant small triangle consists exactly of its stated fixed disks", async () => {
  const { subgraph } = await import("./model.js");
  const copy = subgraph(5, [1, 2, 1]);
  assert.equal(copy.states.length, 9);
  assert(copy.states.every(state => key(state).endsWith("121")));
  assert(copy.arcs.every(({start,end,disk}) => disk < 2 && moves(start).some(v=>key(v)===key(end))));
  const current = [0,0,0,0,0];
  const target = copy.states.at(-1);
  const { route } = shortestRoute(current, target);
  assert.deepEqual(route.at(-1), target);
  assert(route.slice(0,-1).some(state=>!key(state).endsWith("121")));
});

test("1〜5枚で、固定した外側三頂点と同じ向きの正三角形が再帰する", async () => {
  const { position } = await import("./view.js");
  const { edges } = await import("./model.js");
  const near = (a, b) => assert(Math.abs(a - b) < 1e-8, `${a} vs ${b}`);
  const corners = [0, 1, 2].map(peg => position([peg]));
  assert(corners[0][0] < corners[1][0] && corners[1][0] < corners[2][0]);
  assert.equal(corners[0][1], corners[2][1]);
  assert(corners[1][1] < corners[0][1]);
  const length = corners[2][0] - corners[0][0];
  for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) near(Math.hypot(...corners[a].map((v, axis) => v - corners[b][axis])), length);
  for (let n = 1; n <= 5; n++) {
    const all = states(n);
    assert.equal(all.length, 3 ** n);
    assert.equal(new Set(all.map(state => position(state).join(","))).size, all.length);
    for (const [peg, corner] of corners.entries()) {
      position(Array(n).fill(peg)).forEach((v, axis) => near(v, corner[axis]));
      if (n === 1) continue;
      for (const previous of states(n - 1)) {
        const scale = (2 ** (n - 1) - 1) / (2 ** n - 1);
        position([...previous, peg]).forEach((v, axis) =>
          near(v, scale * position(previous)[axis] + (1 - scale) * corner[axis]));
      }
    }
    const links = edges(n);
    assert.equal(links.length, (3 ** (n + 1) - 3) / 2);
    assert.equal(new Set(links.map(link => link.join(":"))).size, links.length);
    for (const [a, b] of links) {
      const left = [...a].map(Number), right = [...b].map(Number);
      assert(moves(left).some(next => key(next) === b));
      const step = Math.hypot(...position(left).map((v, axis) => v - position(right)[axis]));
      near(step, 2 ** left.findIndex((peg, i) => peg !== right[i]) * length / (2 ** n - 1));
    }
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

test("同じ配置への最短経路は0手で、その配置だけを含む", () => {
  for (const size of [1, 2, 3, 4, 5]) {
    for (const state of states(size)) {
      assert.equal(shortestDistance(state, state), 0);
      assert.deepEqual(shortestRoute(state, state), { route: [state], ways: 1 });
    }
  }
});

test("往路と復路の最短距離と最短経路の本数は等しい", () => {
  const configurations = states(3);
  for (const [index, start] of configurations.entries()) {
    for (const goal of configurations.slice(index + 1)) {
      const forward = shortestRoute(start, goal);
      const backward = shortestRoute(goal, start);
      assert.equal(forward.route.length, backward.route.length);
      assert.equal(forward.route.length - 1, shortestDistance(start, goal));
      assert.equal(backward.route.length - 1, shortestDistance(goal, start));
      assert.equal(forward.ways, backward.ways);
    }
  }
});
