import { layout, scatter } from './layout.js';

const time = {
  lead: 820,
  movement: 620,
  trace: 280,
  rest: 430,
  inspect: 580,
  shelf: 900,
  shelfRest: 220,
  unfold: 390,
  disperse: 570
};
const smooth = t => t * t * (3 - 2 * t);
const clamp = t => Math.max(0, Math.min(1, t));
const visit = (node, fn) => {
  fn(node);
  node.children.forEach(child => visit(child, fn));
};

export function dispersed(forest, size) {
  const { scale } = layout(forest, size);
  const centres = scatter(forest.particles, size);
  return new Map(forest.particles.map(node => [node.id, {
    ...centres.get(node.id), node, alpha: 1, width: 0, height: 0, radius: Math.min(4.1 * scale, Math.max(.94, 1.94 * scale))
  }]));
}

function sample(segment, elapsed) {
  const frame = new Map(segment.before);
  for (const [id, move] of segment.moves) {
    const { from, to, start, span, bow } = move;
    const t = smooth(clamp((elapsed - start) / span));
    if (t === 0 || t === 1) {
      frame.set(id, t === 0 ? from : to);
      continue;
    }
    const blend = key => from[key] + (to[key] - from[key]) * t;
    frame.set(id, { node: to.node, x: blend('x'), y: blend('y') + bow * 4 * t * (1 - t),
      width: blend('width'), height: blend('height'), radius: blend('radius'), alpha: blend('alpha'), density: to.density });
  }
  return frame;
}

export function planMotion(forest, size, onscreen, { restart = false, onlyScatter = false } = {}) {
  const geometry = layout(forest, size);
  const scattered = dispersed(forest, size);
  const steps = [];
  let current = new Map([...onscreen].filter(([, item]) => item.alpha > .001));
  let endTime = 0;

  function add(kind, duration, construct, phase = {}) {
    const before = current;
    const moves = new Map();
    const move = (node, position, start, span, bow = 0) => {
      const to = { ...before.get(node.id), ...position, node };
      const from = before.get(node.id) ?? { ...to, alpha: 0 };
      moves.set(node.id, { from, to, start, span, bow });
    };
    const carry = (node, point, start, span, bow) => {
      const head = before.get(node.id);
      const dx = point.x - head.x, dy = point.y - head.y;
      visit(node, unit => {
        if (!before.has(unit.id)) return;
        const { x, y } = before.get(unit.id);
        move(unit, { x: x + dx, y: y + dy }, start, span, bow);
      });
    };
    construct?.(move, carry, before);
    const step = { kind, duration, before, moves, start: endTime, ...phase };
    steps.push(step);
    endTime += duration;
    current = new Map(sample(step, duration));
  }

  const visible = [...current.values()].filter(item => item.node.level);
  const highest = Math.max(0, ...visible.map(item => item.node.level));
  if (restart || highest || onlyScatter) {
    for (let level = highest; level > 0; level--) {
      const parents = visible.filter(item => item.node.level === level);
      if (!parents.length) continue;
      add('unfold', time.unfold, (move, carry, before) => {
        for (const parent of parents) {
          move(parent.node, { alpha: 0 }, 0, 165);
          const spread = Math.min(29, 7 + level * 4);
          parent.node.children.forEach((unit, index) => {
            const child = before.get(unit.id);
            if (!child) return;
            const dx = child.x - parent.x, dy = child.y - parent.y;
            const distance = Math.hypot(dx, dy);
            const angle = distance > .01 ? Math.atan2(dy, dx) : index * 2.4;
            const x = Math.max(9, Math.min(size.width - 9, child.x + Math.cos(angle) * spread));
            const y = Math.max(9, Math.min(size.height - 9, child.y + Math.sin(angle) * spread));
            carry(unit, { x, y }, 135, 255, 0);
          });
        }
      }, { level });
    }
    add('disperse', time.disperse, (move, _, before) => {
      const wanted = new Set(scattered.keys());
      for (const [id, item] of before) {
        if (!wanted.has(id)) move(item.node, { alpha: 0 }, 0, 230);
      }
      for (const item of scattered.values()) move(item.node, item, 0, time.disperse);
    });
  }

  if (!onlyScatter) {
    for (const stage of forest.stages) {
      if (!stage.quotient) break;
      const { level, groups, remainder } = stage;
      const template = geometry.shapes[level + 1];
      const { scale } = geometry;
      const first = level === 0 && groups.length > 1;
      const drift = first ? time.lead : 0;
      const wave = groups.length > 2 ? 280 : 0;
      const delayOf = i => i === 0 ? 0 : drift + i / (groups.length - 1) * wave;
      const settled = delayOf(groups.length - 1) + time.movement + time.trace;
      add('gather', settled + time.rest, (move, carry) => {
        groups.forEach((parent, i) => {
          const point = geometry.groups[level][i], delay = delayOf(i);
          parent.children.forEach((child, j) => {
            const slot = template.children[j];
            carry(child, { x: point.x + slot.x * scale, y: point.y + slot.y * scale },
              delay + (j % 3) * 18, time.movement - (j % 3) * 18, (j % 2 ? -1 : 1) * 9);
          });
          move(parent, { ...point, width: template.width * scale, height: template.height * scale,
            radius: 0, alpha: 1, density: scale }, delay + time.movement, time.trace);
        });
        remainder.forEach((child, i) => {
          carry(child, geometry.remainder[level][i], settled - 335, 335, 0);
        });
      }, { level: level + 1, settled, remainder: remainder.length });
    }

    add('observe', time.inspect);
    add('align', time.shelf + time.shelfRest, (_, carry) => {
      forest.columns.forEach((stage, column) => {
        stage.remainder.forEach((unit, index) => {
          const offset = Math.min(200, column * 22 + index * 18);
          carry(unit, geometry.columns[column].positions[index], offset, time.shelf - offset, 5);
        });
      });
    });
    add('read', 1);
  }

  const checkpoints = steps.filter(step => step.kind !== 'read').map(step => step.start + (step.settled ?? step.duration));
  if (!checkpoints.includes(endTime)) checkpoints.push(endTime);

  return {
    end: endTime, checkpoints, layout: geometry, onlyScatter,
    at(elapsed) {
      const step = steps.find(item => elapsed < item.start + item.duration) ?? steps.at(-1);
      if (!step) return { frame: current, kind: 'scattered', level: 0 };
      const local = Math.min(step.duration, elapsed - step.start);
      return { frame: sample(step, local), kind: onlyScatter && elapsed >= endTime ? 'scattered' : local >= step.settled ? 'settled' : step.kind,
        level: step.level ?? 0, remainder: step.remainder };
    }
  };
}
