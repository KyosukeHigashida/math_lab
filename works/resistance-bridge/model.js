export const INITIAL_RESISTANCE = [2, 3, 4, 5];
export const SUPPLY = 10;
export const BRIDGE_RESISTANCE = 2;
export const SETTINGS = [1, 2, 3, 4, 5, 6, 7, 8];

// Currents are positive from the supply down each side, and left to right on the bridge.
export function solveBridge([a, b, c, d], closed) {
  const leftOpen = SUPPLY * b / (a + b);
  const rightOpen = SUPPLY * d / (c + d);
  const leftEquivalent = a * b / (a + b);
  const rightEquivalent = c * d / (c + d);
  // The integer numerator keeps a true balance distinguishable from a tiny current.
  const difference = SUPPLY * (b * c - a * d) / ((a + b) * (c + d));
  const across = closed ? difference / (leftEquivalent + rightEquivalent + BRIDGE_RESISTANCE) : 0;
  const left = leftOpen - across * leftEquivalent;
  const right = rightOpen + across * rightEquivalent;
  return {
    left,
    right,
    current: [(SUPPLY - left) / a, left / b, (SUPPLY - right) / c, right / d, across],
  };
}
