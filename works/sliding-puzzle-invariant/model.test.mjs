import assert from "node:assert/strict";
import test from "node:test";
import { arrowSource, examples, goal, inversionChanges, inversions, neighbors, reading, readingTrace, slide } from "./model.js";

test("隣接するタイルだけが動き、行の左右はつながらない", () => {
  for (const [blank, expected] of [[0, [1, 3]], [2, [1, 5]], [4, [1, 3, 5, 7]], [8, [5, 7]]]) {
    assert.deepEqual(neighbors(blank), expected);
  }
  assert.equal(arrowSource(2, "ArrowRight"), null);
  assert.equal(arrowSource(3, "ArrowLeft"), null);
  assert.equal(arrowSource(4, "ArrowDown"), 7);
  assert.equal(slide(examples[0], 0), null);
  assert.equal(slide(examples[0], 4), null);
});

test("二枚の交換で偶奇が反転し、縦手の反転対が追跡できる", () => {
  const [even, odd] = examples;
  assert.deepEqual(reading(even), [1, 2, 3, 4, 6, 7, 5, 8]);
  assert.deepEqual(inversions(even), [65, 75]);
  assert.deepEqual(inversions(odd), [65, 85, 87]);
  const up = slide(even, 7);
  assert.deepEqual(inversionChanges(even, up), {added: [], removed: [65, 75]});
  assert.deepEqual(inversionChanges(up, even), {added: [65, 75], removed: []});
  assert.deepEqual(inversionChanges(even, slide(even, 3)), {added: [], removed: []});
  assert.deepEqual(inversionChanges(even, slide(even, 1)), {added: [32, 42], removed: []});
  assert.deepEqual(slide(up, 4), even);
  assert.deepEqual(slide(up, 8), goal);
  const mixed = slide([1, 2, 3, 6, 0, 4, 8, 5, 7], 7);
  assert.deepEqual(inversionChanges([1, 2, 3, 6, 0, 4, 8, 5, 7], mixed), {added: [54], removed: [85]});
});

test("空白を右下に戻す四つの手順は、それぞれ三位置の循環", () => {
  for (const [path, affected] of [
    [[5, 4, 7, 8], [5, 6, 8]],
    [[7, 4, 3, 6, 7, 8], [4, 5, 7]],
    [[5, 2, 1, 4, 5, 8], [2, 3, 5]],
    [[7, 4, 1, 0, 3, 4, 7, 8], [1, 2, 4]],
  ]) {
    const after = path.reduce((board, source) => slide(board, source), goal);
    const locations = goal.filter((tile, index) => after[index] !== tile);
    assert.equal(after[8], 0);
    assert.deepEqual(locations, affected);
    assert(affected.every(position => affected.includes(after[position - 1])));
  }
});

test("標準目標から到達できる全配置は偶置換181440個にちょうど一致する", () => {
  const seen = new Set([goal.join("")]), queue = [goal];
  for (let head = 0; head < queue.length; head++) {
    const board = queue[head];
    assert.equal(inversions(board).length % 2, 0);
    const blank = board.indexOf(0);
    for (const source of neighbors(blank)) {
      const after = slide(board, source), id = after.join("");
      if (!seen.has(id)) {
        seen.add(id);
        queue.push(after);
      }
    }
  }
  assert.equal(seen.size, 181440);
  assert(seen.has(examples[0].join("")));
  assert(!seen.has(examples[1].join("")));
});


test("合法な一手だけを、実際の読み順の隣接交換へ分解する", () => {
  const trace = readingTrace(examples[0], 7);
  assert.deepEqual(trace.start, [1, 2, 3, 4, 6, 7, 5, 8]);
  assert.deepEqual(trace.exchanges, [
    { withTile: 7, order: [1, 2, 3, 4, 6, 5, 7, 8], changes: { added: [], removed: [75] } },
    { withTile: 6, order: [1, 2, 3, 4, 5, 6, 7, 8], changes: { added: [], removed: [65] } },
  ]);
  const mixed = readingTrace([1, 3, 6, 4, 0, 2, 7, 5, 8], 7);
  assert.deepEqual(mixed.exchanges.map(step => step.changes), [
    { added: [], removed: [75] }, { added: [52], removed: [] },
  ]);
  assert.deepEqual(readingTrace(examples[0], 3).exchanges, []);
  assert.equal(readingTrace(examples[0], 0), null);
});

test("確認用の全配置で横手は0回、縦手は2回の交換になり一回ずつ偶奇が反転する", () => {
  const checked = new Set();
  function verify(board, depth) {
    if (!depth || checked.has(board.join(""))) return;
    checked.add(board.join(""));
    const blank = board.indexOf(0);
    for (const source of neighbors(blank)) {
      const trace = readingTrace(board, source);
      assert.equal(trace.exchanges.length, Math.abs(source - blank) === 3 ? 2 : 0);
      let previous = trace.start;
      for (const step of trace.exchanges) {
        const first = previous.indexOf(trace.tile), second = previous.indexOf(step.withTile);
        assert.equal(Math.abs(first - second), 1);
        assert.equal(Math.abs(inversions(previous).length - inversions(step.order).length), 1);
        previous = step.order;
      }
      assert.deepEqual(previous, reading(trace.next));
      verify(trace.next, depth - 1);
    }
  }
  for (const board of examples) verify(board, 8);
  assert(checked.size > 100);
});
