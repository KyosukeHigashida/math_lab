export const subset = (left, right) => (left & right) === left;
export const size = mask => {
  let count = 0;
  for (let bits = mask; bits; bits &= bits - 1) count++;
  return count;
};
export const booleanLattice = variables => ({ universe: (1 << (2 ** variables)) - 1, order: [] });
export const chain = { universe: 3, order: [[0, 1]] };
export const fork = { universe: 7, order: [[0, 1], [0, 2]] };
export const includes = (lattice, mask) => subset(mask, lattice.universe) &&
  lattice.order.every(([lower, upper]) => !(mask & (1 << lower)) || Boolean(mask & (1 << upper)));

export function elements(lattice) {
  return Array.from({ length: lattice.universe + 1 }, (_, mask) => mask).filter(mask => includes(lattice, mask));
}

export const meet = (a, b) => a & b;
export const join = (a, b) => a | b;

export function implication(lattice, a, b) {
  let result = lattice.universe & (~a | b);
  for (const [lower, upper] of lattice.order) {
    if (!(result & (1 << upper))) result &= ~(1 << lower);
  }
  return result;
}

export function covers(lattice, mask) {
  return Array.from({ length: size(lattice.universe) }, (_, index) => mask | (1 << index))
    .filter(candidate => candidate !== mask && includes(lattice, candidate));
}

export function neighborhood(lattice, a, b) {
  return [...new Set([0, lattice.universe, a, b, meet(a, b), join(a, b), implication(lattice, a, b),
    implication(lattice, a, 0), join(a, implication(lattice, a, 0)),
    implication(lattice, implication(lattice, a, 0), 0), ...covers(lattice, a), ...covers(lattice, b),
    ...Array.from({ length: size(lattice.universe) }, (_, i) => a & ~(1 << i)).filter(mask => includes(lattice, mask))])];
}
