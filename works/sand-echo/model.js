// A 3x3 square grid, four outgoing directions per vertex; missing neighbors are sinks.
export const SIZE = 3;
export const initial = () => [3, 3, 3, 3, 8, 3, 3, 3, 3];
export const unstable = (board) => board.flatMap((v, i) => v >= 4 ? [i] : []);
export function neighbors(i) {
  const r = Math.floor(i / SIZE), c = i % SIZE;
  return [[r-1,c],[r+1,c],[r,c-1],[r,c+1]].filter(([y,x]) => y>=0 && y<SIZE && x>=0 && x<SIZE).map(([y,x]) => y*SIZE+x);
}
export function topple(board, i) {
  if (!Number.isInteger(i) || i < 0 || i >= 9 || board[i] < 4) throw new Error('Choose an unstable cell');
  const next = [...board], adjacent = neighbors(i);
  next[i] -= 4;
  for (const j of adjacent) next[j]++;
  return { board: next, lost: 4 - adjacent.length };
}
export function stabilize(board, reverse = false) {
  let current = [...board], lost = 0;
  const counts = Array(9).fill(0), history = [];
  for (;;) {
    const choices = unstable(current);
    if (!choices.length) return { board: current, lost, counts, history };
    const i = reverse ? choices.at(-1) : choices[0];
    const result = topple(current, i);
    current = result.board; lost += result.lost; counts[i]++; history.push(i);
  }
}

// A snapshot wave is a valid firing order: firing one unstable cell can
// only add grains to other unstable cells in the snapshot.
export function firingWave(board, side) {
  const next = board.slice();
  const fired = unstable(board);
  let lost = 0;
  for (const index of fired) {
    const row = Math.floor(index / side);
    const column = index % side;
    next[index] -= 4;
    if (row > 0) next[index - side]++;
    else lost++;
    if (row < side - 1) next[index + side]++;
    else lost++;
    if (column > 0) next[index - 1]++;
    else lost++;
    if (column < side - 1) next[index + 1]++;
    else lost++;
  }
  return { board: next, fired, lost };
}
