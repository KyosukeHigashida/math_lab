// Geometry only. A path's two IDs come from the graph, never from crossings.
const PORT_X = 6;
const PORT_Y = 5.5;
const PORT_SPREAD = 2.8;
const CROSSING_CLEARANCE = 7;
const EPSILON = 1e-7;

function wireSegments(points) {
  const segments = [];
  for (const [index, end] of points.slice(1).entries()) {
    const start = points[index];
    const [dx, dy] = end.map((value, axis) => value - start[axis]);
    const length = Math.hypot(dx, dy);
    if (length <= EPSILON) continue;
    const prior = segments.at(-1);
    const sameAxis = prior && (
      (dx === 0 && prior.start[0] === start[0] && (start[1] - prior.start[1]) * dy > 0) ||
      (dy === 0 && prior.start[1] === start[1] && (start[0] - prior.start[0]) * dx > 0)
    );
    if (sameAxis) {
      prior.end = end;
      prior.length += length;
    } else segments.push({ start, end, length, gaps: [] });
  }
  return segments;
}

function ports(point, side, ids) {
  const horizontal = side === "east" || side === "west";
  const sign = side === "east" || side === "south" ? 1 : -1;
  return ids.map((_, i) => {
    const offset = ids.length === 1 ? 0 : PORT_SPREAD * (2 * i / (ids.length - 1) - 1);
    const outward = horizontal
      ? PORT_X * (1 - Math.abs(offset) / PORT_Y)
      : PORT_Y * (1 - Math.abs(offset) / PORT_X);
    return [point[0] + (horizontal ? sign * outward : offset),
      point[1] + (horizontal ? offset : sign * outward)];
  });
}

function routesAtPorts(edges, points) {
  const sides = points.map(() => ({ east: [], west: [], north: [], south: [] }));
  const routes = edges.map(([a, b], index) => {
    const dx = points[b][0] - points[a][0];
    const dy = points[b][1] - points[a][1];
    const horizontal = Math.abs(dx) >= Math.abs(dy);
    const forward = horizontal ? dx >= 0 : dy >= 0;
    const [first, second] = horizontal ? ["east", "west"] : ["south", "north"];
    sides[a][forward ? first : second].push({ index, endpoint: "start" });
    sides[b][forward ? second : first].push({ index, endpoint: "end" });
    return { horizontal, a, b };
  });
  for (const [node, connections] of sides.entries()) {
    for (const [side, ids] of Object.entries(connections)) {
      const coordinates = ports(points[node], side, ids);
      ids.forEach(({ index, endpoint }, port) => { routes[index][endpoint] = coordinates[port]; });
    }
  }
  return routes.map(({ horizontal, start, end, a, b }) => {
    const axis = horizontal ? 0 : 1;
    const difference = end[axis] - start[axis];
    const lane = start[axis] + difference * (0.5 + ((a * 13 + b * 7) % 9 - 4) * 0.021);
    const bends = horizontal ? [[lane, start[1]], [lane, end[1]]] : [[start[0], lane], [end[0], lane]];
    return wireSegments([start, ...bends, end]);
  });
}

function includes(value, ends) {
  return value >= Math.min(...ends) - EPSILON && value <= Math.max(...ends) + EPSILON;
}

function markUnderpasses(routes) {
  const horizontal = [], vertical = [];
  routes.forEach((route, id) => route.forEach(segment => {
    (segment.start[1] === segment.end[1] ? horizontal : vertical).push({ segment, id });
  }));
  for (const { segment, id } of vertical) {
    const [x, y] = segment.start;
    for (const { segment: over, id: other } of horizontal) {
      if (id === other || !includes(x, [over.start[0], over.end[0]])) continue;
      const crossingY = over.start[1];
      if (!includes(crossingY, [y, segment.end[1]])) continue;
      const distance = Math.abs(crossingY - y);
      segment.gaps.push([Math.max(0, distance - CROSSING_CLEARANCE), Math.min(segment.length, distance + CROSSING_CLEARANCE)]);
    }
    segment.gaps.sort(([a], [b]) => a - b);
  }
}

export function wireRoutes(edges, points, orthogonal) {
  const routes = orthogonal
    ? routesAtPorts(edges, points)
    : edges.map(([a, b]) => wireSegments([points[a], points[b]]));
  if (orthogonal) markUnderpasses(routes);
  return routes;
}

function pointAt(segment, distance) {
  const ratio = distance / segment.length;
  return segment.start.map((value, axis) => value + (segment.end[axis] - value) * ratio);
}

function visibleIntervals(segment, start, end) {
  let cursor = start;
  const intervals = [];
  for (const [low, high] of segment.gaps) {
    if (low > cursor) intervals.push([cursor, Math.min(end, low)]);
    cursor = Math.max(cursor, high);
    if (cursor >= end) return intervals.filter(([a, b]) => b > a);
  }
  if (cursor < end) intervals.push([cursor, end]);
  return intervals;
}

export const routeLength = route => route.reduce((length, segment) => length + segment.length, 0);

export function wirePath(route, from = 0, to = Infinity) {
  let offset = 0;
  let path = "", previousEnd;
  for (const segment of route) {
    const start = Math.max(0, from - offset), end = Math.min(segment.length, to - offset);
    if (end > start) {
      for (const [a, b] of visibleIntervals(segment, start, end)) {
        const fromPoint = pointAt(segment, a).join(" ");
        const toPoint = pointAt(segment, b).join(" ");
        if (fromPoint !== previousEnd) path += `M${fromPoint}`;
        path += `L${toPoint}`;
        previousEnd = toPoint;
      }
    }
    offset += segment.length;
  }
  return path;
}

export function wirePoint(route, distance) {
  for (const [index, segment] of route.entries()) {
    if (distance <= segment.length || index === route.length - 1) {
      const p = Math.max(0, Math.min(segment.length, distance));
      const angle = Math.atan2(segment.end[1] - segment.start[1], segment.end[0] - segment.start[0]) * 180 / Math.PI;
      return { point: pointAt(segment, p), angle, visible: !segment.gaps.some(([a, b]) => p > a && p < b) };
    }
    distance -= segment.length;
  }
}
