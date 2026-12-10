export const SIZE = 24;
export const EMPTY = 0;
export const VERTICAL = 1;
export const HORIZONTAL = 2;
export const VACANCIES = Math.round(SIZE * SIZE * 0.15);
export const EXAMPLE_SEED = 71;
export const DEFAULT_THRESHOLD = 0.40;

export const neighbors = Array.from({ length: SIZE * SIZE }, (_, index) => {
  const x = index % SIZE;
  const y = Math.floor(index / SIZE);
  const adjacent = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if ((dx || dy) && x + dx >= 0 && x + dx < SIZE && y + dy >= 0 && y + dy < SIZE) {
        adjacent.push((y + dy) * SIZE + x + dx);
      }
    }
  }
  return adjacent;
});

function random(seed) {
  let current = seed >>> 0;
  return {
    next() {
      current = (current + 0x6d2b79f5) >>> 0;
      let value = Math.imul(current ^ current >>> 15, current | 1);
      value ^= value + Math.imul(value ^ value >>> 7, value | 61);
      return ((value ^ value >>> 14) >>> 0) / 4294967296;
    },
    get seed() { return current; },
  };
}

function shuffle(array, rng) {
  for (let index = array.length - 1; index > 0; index--) {
    const pick = Math.floor(rng.next() * (index + 1));
    [array[index], array[pick]] = [array[pick], array[index]];
  }
  return array;
}

export function initialTown(seed = EXAMPLE_SEED, layout = "mixed") {
  const rng = random(seed);
  const board = new Uint8Array(SIZE * SIZE);
  const occupied = shuffle([...board.keys()], rng).slice(VACANCIES);
  if (layout === "divided") {
    occupied.sort((a, b) => a % SIZE - b % SIZE);
  }
  const split = Math.floor(occupied.length / 2);
  occupied.forEach((index, order) => { board[index] = order < split ? VERTICAL : HORIZONTAL; });
  return { board, seed: rng.seed, moves: 0 };
}

export function composition(board, index, group = board[index], removed = -1) {
  let occupied = 0;
  let same = 0;
  for (const other of neighbors[index]) {
    if (other === removed || board[other] === EMPTY) continue;
    occupied++;
    if (board[other] === group) same++;
  }
  return { occupied, same, ratio: occupied ? same / occupied : 1 };
}

export function measure(board, threshold) {
  let count = 0;
  let satisfied = 0;
  let sameRateSum = 0;
  let nonisolated = 0;
  const unhappy = [];
  const vacancies = [];
  for (let index = 0; index < board.length; index++) {
    if (board[index] === EMPTY) {
      vacancies.push(index);
      continue;
    }
    count++;
    const { occupied, ratio } = composition(board, index);
    if (occupied) {
      sameRateSum += ratio;
      nonisolated++;
    }
    if (ratio >= threshold) satisfied++;
    else unhappy.push(index);
  }
  return { count, satisfied, satisfiedRate: count ? satisfied / count : 1,
    meanSameRate: nonisolated ? sameRateSum / nonisolated : null, unhappy, vacancies };
}

export function acceptableDestination(board, from, to, threshold) {
  return board[from] > EMPTY && board[to] === EMPTY &&
    composition(board, to, board[from], from).ratio >= threshold;
}

export function moveResident(state, from, to) {
  if (!(state.board[from] > EMPTY) || state.board[to] !== EMPTY) return state;
  const board = state.board.slice();
  board[to] = board[from];
  board[from] = EMPTY;
  return { ...state, board, moves: state.moves + 1 };
}

export function advance(state, threshold) {
  const { unhappy, vacancies } = measure(state.board, threshold);
  if (!unhappy.length) return { state, status: "satisfied" };

  // Shuffle all unhappy residents, then take the first with a legal destination.
  // This samples uniformly among eligible residents without weighting by vacancy count.
  const rng = random(state.seed);
  for (const from of shuffle(unhappy, rng)) {
    const candidates = vacancies.filter(to => acceptableDestination(state.board, from, to, threshold));
    if (!candidates.length) continue;
    const to = candidates[Math.floor(rng.next() * candidates.length)];
    return { state: moveResident({ ...state, seed: rng.seed }, from, to), status: "moved", from, to };
  }
  return { state, status: "blocked" };
}

export function stopReason(board, threshold, measurements = measure(board, threshold)) {
  if (!measurements.unhappy.length) return "satisfied";
  return measurements.unhappy.some(from =>
    measurements.vacancies.some(to => acceptableDestination(board, from, to, threshold))) ? "ready" : "blocked";
}
