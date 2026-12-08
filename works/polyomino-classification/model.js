export const RULES = ['fixed', 'rotation', 'free'];
const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function normalize(cells) {
  const left = Math.min(...cells.map(([x]) => x));
  const top = Math.min(...cells.map(([, y]) => y));
  return cells.map(([x, y]) => [x - left, y - top]).sort(([x, y], [a, b]) => y - b || x - a);
}

export const key = cells => normalize(cells).map(cell => cell.join(',')).join(';');

export function transform(cells, turns = 0, mirrored = false) {
  return normalize(cells.map(([x, y]) => {
    let a = mirrored ? -x : x;
    let b = y;
    for (let i = 0; i < turns; i++) [a, b] = [-b, a];
    return [a, b];
  }));
}

export function transformations(rule) {
  if (!RULES.includes(rule)) throw new RangeError('Unknown classification rule');
  if (rule === 'fixed') return [{ turns: 0, mirrored: false }];
  const rotations = [0, 1, 2, 3].map(turns => ({ turns, mirrored: false }));
  return rule === 'free' ? rotations.concat(rotations.map(({ turns }) => ({ turns, mirrored: true }))) : rotations;
}

export function alignment(source, target, rule) {
  const goal = key(target);
  return transformations(rule).find(({ turns, mirrored }) => key(transform(source, turns, mirrored)) === goal) ?? null;
}

export function canonical(cells, rule) {
  return transformations(rule).map(({ turns, mirrored }) => key(transform(cells, turns, mirrored))).sort()[0];
}

export function specimens(size) {
  if (!Number.isInteger(size) || size < 1 || size > 7) throw new RangeError('Supported orders: 1 through 7');
  let shapes = new Map([['0,0', [[0, 0]]]]);
  for (let order = 2; order <= size; order++) {
    const grown = new Map();
    for (const piece of shapes.values()) {
      const occupied = new Set(piece.map(cell => cell.join(',')));
      for (const [x, y] of piece) for (const [dx, dy] of steps) {
        const next = [x + dx, y + dy];
        if (occupied.has(next.join(','))) continue;
        const cells = normalize([...piece, next]);
        grown.set(key(cells), cells);
      }
    }
    shapes = grown;
  }
  return [...shapes.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([id, cells]) => ({ id, cells }));
}

export function classify(shapes, rule) {
  const classes = new Map();
  for (const shape of shapes) {
    const id = canonical(shape.cells, rule);
    if (!classes.has(id)) classes.set(id, []);
    classes.get(id).push(shape);
  }
  return [...classes].map(([id, members]) => ({ id, members }));
}
