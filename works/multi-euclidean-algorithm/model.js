export const EXAMPLES = Object.freeze([
  Object.freeze([42, 30, 18]),
  Object.freeze([48, 32, 20]),
  Object.freeze([45, 28, 16]),
  Object.freeze([36, 28, 12, 20]),
]);

export function makeRods(lengths) {
  if (lengths.length < 3 || lengths.some(length => !Number.isSafeInteger(length) || length <= 0)) {
    throw new RangeError("At least three positive integer lengths are required");
  }
  return lengths.map((length, index) => ({
    length,
    coefficients: lengths.map((_, column) => Number(index === column)),
  }));
}

export function canCut(rods, source, target) {
  return source !== target && rods[source]?.length > 0 && rods[target]?.length >= rods[source].length;
}

export function cutRod(rods, source, target) {
  if (!canCut(rods, source, target)) return null;
  const knife = rods[source];
  const stock = rods[target];
  const remainder = {
    length: stock.length - knife.length,
    coefficients: stock.coefficients.map((coefficient, index) => coefficient - knife.coefficients[index]),
  };
  return rods.map((rod, index) => index === target ? remainder : rod);
}

export function commonUnit(rods) {
  const positive = rods.find(rod => rod.length > 0);
  return positive && rods.every(rod => rod.length === 0 || rod.length === positive.length)
    ? positive : null;
}

export function makeWalk() {
  return { position: 0, visited: new Set([0]), last: null };
}

export function walkStep(walk, signedLength) {
  const position = walk.position + signedLength;
  return {
    position,
    visited: new Set(walk.visited).add(position),
    last: { start: walk.position, end: position, change: signedLength },
  };
}
