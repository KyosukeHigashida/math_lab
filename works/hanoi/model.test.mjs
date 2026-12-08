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
