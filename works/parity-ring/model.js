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
