export const BASE = [{ x: 2, y: 0 }, { x: 8, y: 0 }];
export const START = { x: 4, y: 4 };
export const LIMITS = { left: 1, right: 9, bottom: 1, top: 5 };
export const GRID = { width: 10, height: 5 };

const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

export function snapApex(x, y) {
  return {
    x: Math.max(LIMITS.left, Math.min(LIMITS.right, Math.round(x))),
    y: Math.max(LIMITS.bottom, Math.min(LIMITS.top, Math.round(y))),
  };
}

export function measureTriangle(apex) {
  const [a, b] = BASE;
  let interior = 0;
  let boundary = 0;
  const points = [];
  for (let y = 0; y <= GRID.height; y++) {
    for (let x = 0; x <= GRID.width; x++) {
      const p = { x, y };
      const sides = [cross(a, b, p), cross(b, apex, p), cross(apex, a, p)];
      let kind = "outside";
      if (sides.every(value => value >= 0)) {
        if (sides.includes(0)) {
          kind = "boundary";
          boundary++;
        } else {
          kind = "interior";
          interior++;
        }
      }
      points.push({ x, y, kind });
    }
  }
  return { area: cross(a, b, apex) / 2, interior, boundary, points };
}
