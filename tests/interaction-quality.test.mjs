import test from 'node:test';
import assert from 'node:assert/strict';
import { checkBoundary, summarizeInteraction } from './interaction-quality.mjs';

test('separate repeated stalls from isolated jitter and missing input', () => {
  const measure = (intervals, response = []) => summarizeInteraction({ intervals, response });
  assert.equal(measure([16, 120, 16]).review, false);
  assert.equal(measure([16, 120, 16]).inputToRafMs.p95, null);
  assert.equal(measure([140, 16, 125]).review, true);
  assert.equal(measure([16], [130]).review, true);
  assert.equal(measure([12, ...Array(18).fill(16), 170]).frameMs.p95, 16);
});

test('a marker that is restored on release still fails the gesture', () => {
  assert.throws(() => summarizeInteraction({ mismatch: { frame: 3, count: 2, expected: 1 } }), /marker count/);
});

test('a smooth span can bend in 3D, a kink or a strict planar crossing fails', () => {
  const limits = { maxTurnDeg: 30 };
  checkBoundary([[0,0,0],[1,0,.1],[2,0,.3]], limits);
  assert.throws(() => checkBoundary([[0,0],[1,1],[2,0]], limits), /sharp turn/);
  assert.throws(() => checkBoundary([[0,0],[0,0],[2,0]], limits), /collapsed/);
  assert.throws(() => checkBoundary([[0,0],[1,NaN],[2,0]], limits), /invalid/);
  const bow = [[0,0],[2,2],[0,2],[2,0]];
  checkBoundary(bow, { maxTurnDeg: 170 });
  assert.throws(() => checkBoundary(bow, { maxTurnDeg: 170, simple2D: true }), /crossing/);
});
