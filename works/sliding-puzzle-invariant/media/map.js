import { stateId, standardGoal } from '../model.js';
import { edgeId, localGraph, twoCycles } from './explore.js';

const center = [180, 166];
const ring = (angle, distance) => [
  center[0] + distance * Math.cos(angle),
  center[1] + distance * Math.sin(angle),
];

export function chart(board, width, world) {
  if (width === 2) {
    const graph = twoCycles()[world === 'A' ? 0 : 1];
    return { ...graph, places: new Map([...graph.nodes.keys()].map((id, i) =>
      [id, ring(i * Math.PI / 6 - Math.PI / 2, 121)])) };
  }
  const graph = localGraph(board);
  const blank = board.indexOf(0);
  const places = new Map([[stateId(board), center]]);
  for (const branch of graph.nodes.values()) {
    if (branch.distance !== 1) continue;
    const angle = new Map([[-width, -Math.PI/2], [1, 0], [width, Math.PI/2], [-1, Math.PI]]).get(branch.source - blank);
    places.set(branch.id, ring(angle, 65));
    const leaves = [...graph.nodes.values()].filter(node => node.distance === 2 && node.parent === branch.id);
    leaves.forEach((node, i) => places.set(node.id, ring(angle + (i - (leaves.length - 1) / 2) * .38, 132)));
  }
  return { ...graph, places };
}

export function miniature(board, width, size = 42) {
  const step = size / width;
  return `<rect class="sw-mini-paper" x="${-size/2}" y="${-size/2}" width="${size}" height="${size}"/>` +
    board.map((value, i) => {
      const x = i % width * step - size/2, y = Math.floor(i / width) * step - size/2;
      return `<rect class="${value ? 'sw-mini-cell' : 'sw-mini-empty'}" x="${x}" y="${y}" width="${step}" height="${step}"/>` +
        (value ? `<text x="${x + step/2}" y="${y+step/2}" font-size="${step * (width > 4 ? .60 : .64)}">${value}</text>` : '');
    }).join('');
}

const svg = name => document.createElementNS('http://www.w3.org/2000/svg', name);
const located = (node, point) => { node.style.transform = `translate(${point[0]}px, ${point[1]}px)`; };
const line = (node, a, b) => {
  ['x1', 'y1', 'x2', 'y2'].forEach((key, i) => node.setAttribute(key, [...a, ...b][i]));
};

export function mapView(surface, reduced) {
  const spots = new Map(), paths = new Map();
  const edges = surface.querySelector('[data-edges]'), nodes = surface.querySelector('[data-nodes]');
  const marker = surface.querySelector('[data-marker]');
  const track = surface.querySelector('[data-track]');
  let current, animationFrame;
  function draw(board, width, world, visited, traveled, animate, residents = []) {
    const graph = chart(board, width, world), id = board && stateId(board);
    const positions = new Set(width === 2 ? residents.map(([key]) => key) : [id]);
    const targets = new Set();
    for (const [a, b] of graph.edges.values()) {
      if (positions.has(a)) targets.add(b);
      if (positions.has(b)) targets.add(a);
    }
    surface.dataset.mapWorld = world;
    const goal = stateId(standardGoal(width));
    const expanded = width < 5;
    surface.dataset.depth = width === 2 ? 'all' : '2';
    surface.dataset.recenter = String(animate && width > 2);
    cancelAnimationFrame(animationFrame);
    const shifting = [];
    for (const [key, node] of spots) {
      if (!graph.nodes.has(key)) {
        spots.delete(key);
        if (animate && !reduced.matches) {
          node.removeAttribute('data-node');
          node.removeAttribute('tabindex');
          node.setAttribute('aria-hidden', 'true');
          node.style.pointerEvents = 'none';
          node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150 }).finished.then(() => node.remove(), () => node.remove());
        } else node.remove();
      }
    }
    for (const [key, node] of paths) {
      if (!graph.edges.has(key)) { node.remove(); paths.delete(key); }
    }
    for (const [key, [from, to]] of graph.edges) {
      const path = paths.get(key) ?? svg('line');
      if (!paths.has(key)) { paths.set(key, path); edges.append(path); }
      const a = graph.places.get(from), b = graph.places.get(to);
      if (animate && current?.edges.has(key) && !reduced.matches) {
        shifting.push([path, current.places.get(from), current.places.get(to), a, b]);
      } else line(path, a, b);
      path.dataset.edge = key;
      path.dataset.near = String(from === id || to === id);
      path.dataset.traveled = String(traveled.has(key));
    }
    for (const [key, data] of graph.nodes) {
      const fresh = !spots.has(key);
      const node = spots.get(key) ?? svg('g');
      if (fresh) {
        node.dataset.node = key;
        node.setAttribute('role', 'button');
        node.setAttribute('tabindex', '0');
        node.innerHTML = `<circle class="sw-hit" r="24"/><circle class="sw-disk" r="${expanded ? 0 : 9}"/>` +
          (expanded ? miniature(data.board, width, width === 2 ? 40 : 42) : '') +
          `<rect class="sw-outline" x="-${expanded ? 24 : 15}" y="-${expanded ? 24 : 15}" width="${expanded ? 48 : 30}" height="${expanded ? 48 : 30}"/>` +
          (width === 2 ? '<text class="sw-resident"></text>' : '');
        spots.set(key, node);
      }
      located(node, graph.places.get(key));
      if (fresh) {
        nodes.append(node);
        if (animate && !reduced.matches) node.animate([{ opacity: .15 }, { opacity: 1 }], { duration: 200 });
      }
      node.dataset.current = String(positions.has(key));
      if (width === 2) {
        // Keep the board number outside the ring, clear of both neighboring cells.
        const resident = node.querySelector('.sw-resident');
        const [x, y] = graph.places.get(key);
        const dx = x - center[0], dy = y - center[1];
        const offset = 34 / Math.max(Math.abs(dx), Math.abs(dy));
        resident.setAttribute('x', dx * offset);
        resident.setAttribute('y', dy * offset);
        resident.textContent = residents.filter(([occupant]) => occupant === key).map(([, number]) => number).join("·");
      }
      node.dataset.legal = String(targets.has(key));
      node.dataset.goal = String(key === goal);
      node.dataset.seen = String(visited.has(key));
      node.setAttribute('aria-label', `${positions.has(key) ? '現在地' : targets.has(key) ? '一手先' : '配置'}、${data.board.map(tile => tile || '空白').join('、')}`);
      if (positions.has(key)) node.setAttribute('aria-current', 'location');
      else node.removeAttribute('aria-current');
    }
    track.style.visibility = 'hidden';
    marker.style.visibility = width === 2 ? 'hidden' : 'visible';
    if (graph.places.has(id)) located(marker, graph.places.get(id));
    current = graph;
    if (shifting.length) {
      const start = performance.now();
      const lerp = (from, to, t) => from.map((value, index) => value + (to[index] - value) * t);
      const tick = now => {
        const f = Math.max(0, Math.min(1, (now - start) / 200));
        for (const [path, fromA, fromB, toA, toB] of shifting) {
          line(path, lerp(fromA, toA, f), lerp(fromB, toB, f));
        }
        if (f < 1) animationFrame = requestAnimationFrame(tick);
      };
      animationFrame = requestAnimationFrame(tick);
    }
  }

  async function travel(from, to, duration, signal) {
    const a = current.places.get(from), b = current.places.get(to);
    if (!a || !b) return;
    const route = track.cloneNode();
    route.style.visibility = 'visible';
    line(route, a, b);
    const moving = marker.cloneNode(true);
    moving.style.visibility = 'visible';
    moving.dataset.moving = 'true';
    const oldVisibility = marker.style.visibility;
    marker.style.visibility = 'hidden';
    surface.append(route, moving);
    const motion = moving.animate([
      { transform: `translate(${a[0]}px,${a[1]}px)` },
      { transform: `translate(${b[0]}px,${b[1]}px)` },
    ], { duration, easing: 'ease-in-out' });
    const abort = () => motion.cancel();
    signal.addEventListener('abort', abort, { once: true });
    try { await motion.finished; } catch { return; }
    finally {
      signal.removeEventListener('abort', abort);
      route.remove();
      moving.remove();
      if (!signal.aborted) marker.style.visibility = oldVisibility;
    }
    located(marker, b);
  }
  return {
    draw, travel,
    destroy: () => cancelAnimationFrame(animationFrame),
    boardFor: key => current.nodes.get(key)?.board,
    isEdge: (from, to) => current.edges.has(edgeId(from, to)),
  };
}
