import test from "node:test";
import assert from "node:assert/strict";
import {
  acceptableDestination, advance, composition, DEFAULT_THRESHOLD, EMPTY, EXAMPLE_SEED,
  HORIZONTAL, initialTown, measure, moveResident, neighbors, SIZE, stopReason, VACANCIES, VERTICAL,
} from "./model.js";

const counts = board => [EMPTY, VERTICAL, HORIZONTAL].map(group => board.filter(value => value === group).length);

test("the initial town fixes vacancy positions and counts across layouts, with no wrapping at the boundaries", () => {
  const mixed = initialTown(EXAMPLE_SEED, "mixed");
  const divided = initialTown(EXAMPLE_SEED, "divided");
  assert.deepEqual(initialTown(), mixed);
  assert.deepEqual(counts(mixed.board), [VACANCIES, 245, 245]);
  assert.deepEqual(counts(divided.board), counts(mixed.board));
  assert.deepEqual(mixed.board.map(value => value === EMPTY), divided.board.map(value => value === EMPTY));
  assert.deepEqual(neighbors[0], [1, SIZE, SIZE + 1]);
  assert.equal(neighbors[SIZE + 1].length, 8);
});

test("a candidate vacancy is evaluated with the resident's old home vacant", () => {
  const board = new Uint8Array(SIZE * SIZE);
  board[0] = VERTICAL;
  board[2] = HORIZONTAL;
  assert.equal(composition(board, 1, VERTICAL).ratio, .5);
  assert.equal(acceptableDestination(board, 0, 1, .4), false);
  assert.equal(acceptableDestination(board, 0, SIZE, 1), true);
  assert.equal(composition(board, 0).ratio, 1);
});

test("asynchronous moves affect exactly two cells and conserve every group and the number of vacancies", () => {
  let state = initialTown();
  const before = counts(state.board);
  for (let step = 0; step < 25; step++) {
    const current = advance(state, DEFAULT_THRESHOLD);
    assert.deepEqual(advance(state, DEFAULT_THRESHOLD), current);
    assert.equal(current.status, "moved");
    assert.equal(state.board[current.to], EMPTY);
    assert.equal(current.state.board[current.from], EMPTY);
    assert.equal(current.state.board[current.to], state.board[current.from]);
    assert.equal(current.state.board.filter((value, index) => value !== state.board[index]).length, 2);
    assert(composition(state.board, current.from).ratio < DEFAULT_THRESHOLD);
    assert(composition(current.state.board, current.to).ratio >= DEFAULT_THRESHOLD);
    state = current.state;
    assert.deepEqual(counts(state.board), before);
  }
  assert.equal(moveResident(state, 0, -1), state);
});

test("the two terminal statuses differ, and zero threshold preserves the original configuration", () => {
  const initial = initialTown();
  assert.deepEqual(advance(initial, 0), { status: "satisfied", state: initial });
  const board = Uint8Array.from({ length: SIZE * SIZE }, (_, index) => index % 2 ? HORIZONTAL : VERTICAL);
  board[0] = EMPTY;
  const blocked = { ...initial, board };
  assert.equal(measure(board, 1).satisfiedRate, 0);
  assert.deepEqual(advance(blocked, 1), { status: "blocked", state: blocked });
  assert.equal(stopReason(board, 1), "blocked");
});

test("a fixed weak preference produces a large measured increase in clustering", () => {
  let state = initialTown();
  const initialSame = measure(state.board, DEFAULT_THRESHOLD).meanSameRate;
  for (let index = 0; index < 174; index++) state = advance(state, DEFAULT_THRESHOLD).state;
  assert.equal(state.moves, 174);
  assert.equal(stopReason(state.board, DEFAULT_THRESHOLD), "satisfied");
  assert(initialSame > .50 && initialSame < .52);
  assert(measure(state.board, DEFAULT_THRESHOLD).meanSameRate > .84);
});

test("manual moves will not consume the random draw or insist on autonomous preferences", () => {
  const start = initialTown();
  const from = start.board.findIndex(value => value === VERTICAL);
  const to = start.board.findIndex((value, index) => value === EMPTY
    && !acceptableDestination(start.board, from, index, 1));
  const town = moveResident(start, from, to);
  assert.notEqual(town, start);
  assert.equal(town.moves, 1);
  assert.equal(town.seed, start.seed);
  assert.deepEqual(counts(start.board), counts(town.board));
});
