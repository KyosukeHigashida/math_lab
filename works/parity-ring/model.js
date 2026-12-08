// Bits on vertices of C6; edge i constrains x[i] XOR x[i+1] = edges[i].
export const SIZE = 6;
export const initial = () => ({ edges: [0, 0, 1, 0, 0, 0], bits: [0, 0, 0, 0, 0, 0] });
export const parity = (edges) => edges.reduce((a, b) => a ^ b, 0);
export const defects = ({ edges, bits }) => edges.map((e, i) => (bits[i] ^ bits[(i + 1) % SIZE]) !== e);
export function flip(state, i) {
  return { edges: [...state.edges], bits: state.bits.map((b, j) => b ^ Number(i === j)) };
}
export function toggleEdge(state, i) {
  return { bits: [...state.bits], edges: state.edges.map((b, j) => b ^ Number(i === j)) };
}
// Propagate around a cut ring, leaving only the closing edge unchecked.
export function propagate(state) {
  const bits = [state.bits[0]];
  for (let i = 0; i < SIZE - 1; i++) bits.push(bits[i] ^ state.edges[i]);
  return { edges: [...state.edges], bits };
}
export function walk(edges) {
  return edges.reduce((xs, edge) => [...xs, xs.at(-1) ^ edge], [0]);
}

// Fixed edges leave two possible colorings when the constraints are consistent.
// Hamming distance is the cost of reaching a coloring by single-vertex flips.
export function minimumRepair(state) {
  if (parity(state.edges)) return null;
  const solution = propagate(state).bits;
  const inverse = solution.map(value => 1 - value);
  const changed = target => target.flatMap((value, i) => value === state.bits[i] ? [] : [i]);
  const alternatives = [changed(solution), changed(inverse)];
  const cost = Math.min(...alternatives.map(indices => indices.length));
  return { cost, next: [...new Set(alternatives.filter(indices => indices.length === cost).flat())] };
}

export function puzzle(index = 0) {
  const start = initial();
  const pairs = [[0,3],[1,3],[0,1,3,4],[0,1,2,3],[3,5]];
  start.edges = start.edges.map((_, i) => Number(pairs[index % pairs.length].includes(i)));
  return start;
}
