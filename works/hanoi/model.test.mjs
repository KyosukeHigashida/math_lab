import assert from 'node:assert/strict';
import test from 'node:test';
import { key, moves, shortestDistance, shortestRoute, states } from './model.js';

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
