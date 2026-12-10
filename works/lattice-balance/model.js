export const BASE = [{ x: 2, y: 0 }, { x: 8, y: 0 }];
export const START = { x: 4, y: 4 };
export const OBSERVATION_GRID = { width:10,height:5 };
export const FREE_GRID = { width:10,height:6 };
export const LIMITS = { left:0,right:OBSERVATION_GRID.width,bottom:1,top:OBSERVATION_GRID.height };
export const LEMMA_RANGES = [3,8];

export function gridPoints({width,height}) {
  return Array.from({length:(width+1)*(height+1)},(_,i)=>({x:i%(width+1),y:Math.floor(i/(width+1))}));
}

export function snapLemma({x,y},radius) {
  const clamp=n=>Math.max(-radius,Math.min(radius,Math.round(n)));
  return {x:clamp(x),y:clamp(y)};
}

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
  for (let y = 0; y <= OBSERVATION_GRID.height; y++) {
    for (let x = 0; x <= OBSERVATION_GRID.width; x++) {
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
