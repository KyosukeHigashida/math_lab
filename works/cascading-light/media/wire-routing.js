// Geometry only. A path's two IDs come from the graph, never from crossings.
const EPSILON = 1e-7;

export function wireRoutes(edges, points) {
  return edges.map(([a, b]) => {
    const start = points[a], end = points[b];
    const length = Math.hypot(...difference(end, start));
    return length > EPSILON ? [{ start, end, length, gaps: [] }] : [];
  });
}

const difference = (a, b) => [a[0] - b[0], a[1] - b[1]];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const mix = (a, b, t) => a.map((value, axis) => value + (b[axis] - value) * t);

function bowSegment(start, end, bend) {
  const [dx, dy] = difference(end, start);
  const chord = Math.hypot(dx, dy);
  if (chord <= EPSILON) return null;
  const control = [(start[0] + end[0]) / 2 - dy / chord * bend,
    (start[1] + end[1]) / 2 + dx / chord * bend];
  const at = t => mix(mix(start, control, t), mix(control, end, t), t);
  const subdivisions = Math.max(8, Math.ceil(chord / 13));
  const samples = [{ point: start, distance: 0 }];
  for (let i = 1; i <= subdivisions; i++) {
    const point = at(i / subdivisions);
    const previous = samples.at(-1);
    samples.push({ point, distance: previous.distance + Math.hypot(...difference(point, previous.point)) });
  }
  const bounds = [0, 1].map(axis => [Math.min(start[axis], end[axis], control[axis]), Math.max(start[axis], end[axis], control[axis])]);
  return { start, end, length: samples.at(-1).distance, gaps: [], curve: { control, samples, at, bounds, subdivisions } };
}

function crossingDistances(under, over) {
  const first = under.curve.samples;
  const second = over.curve.samples;
  const crossings = [];
  for (let i = 1; i < first.length; i++) {
    const a = first[i - 1].point;
    const u = difference(first[i].point, a);
    for (let j = 1; j < second.length; j++) {
      const b = second[j - 1].point;
      const v = difference(second[j].point, b);
      const divisor = cross(u, v);
      if (Math.abs(divisor) < EPSILON) continue;
      const delta = difference(b, a);
      const s = cross(delta, v) / divisor;
      const t = cross(delta, u) / divisor;
      if (s < 0 || s > 1 || t < 0 || t > 1) continue;
      const distance = first[i - 1].distance + s * Math.hypot(...u);
      const above = second[j - 1].distance + t * Math.hypot(...v);
      if (distance > 10 && distance < under.length - 10 && above > 7 && above < over.length - 7) crossings.push(distance);
    }
  }
  return crossings;
}

// A filament passing behind an unrelated diamond must read as a near pass.
function markNodeClearance(segment, points, a, b) {
  const radius = 10;
  const samples = segment.curve.samples;
  for (let i = 1; i < samples.length; i++) {
    const begin = samples[i - 1];
    const end = samples[i];
    const [dx, dy] = difference(end.point, begin.point);
    const length = end.distance - begin.distance;
    for (const [id, point] of points.entries()) {
      if (id === a || id === b) continue;
      const [x, y] = difference(point, begin.point);
      const normal = (dx * y - dy * x) / length;
      if (Math.abs(normal) >= radius) continue;
      const center = (x * dx + y * dy) / length;
      const half = Math.sqrt(radius * radius - normal * normal);
      const low = Math.max(0, center - half), high = Math.min(length, center + half);
      if (low < high) segment.gaps.push([begin.distance + low, begin.distance + high]);
    }
  }
}

export function filamentRoutes(edges, points, isBridge) {
  const ranked = edges.map(([a, b], index) => {
    const bridge = isBridge(a, b);
    const chord = Math.hypot(...difference(points[b], points[a]));
    const sign = (a * 7 + b * 11) % 5 < 2 ? -1 : 1;
    const bend = sign * (bridge ? Math.min(154, chord * .46) : Math.min(28, chord * .26));
    return { a, b, index, bridge, segment: bowSegment(points[a], points[b], bend) };
  }).filter(({ segment }) => segment).sort((a, b) => Number(a.bridge) - Number(b.bridge) || a.index - b.index);
  for (let i = 0; i < ranked.length; i++) {
    const { a, b, segment } = ranked[i];
    markNodeClearance(segment, points, a, b);
    for (let j = i + 1; j < ranked.length; j++) {
      const above = ranked[j];
      if (a === above.a || a === above.b || b === above.a || b === above.b) continue;
      if (!segment.curve.bounds.every(([low, high], axis) => {
        const [start, end] = above.segment.curve.bounds[axis];
        return low <= end && start <= high;
      })) continue;
      for (const distance of crossingDistances(segment, above.segment)) {
        segment.gaps.push([distance - 3.7, distance + 3.7]);
      }
    }
    const ordered = segment.gaps.sort(([a], [b]) => a - b);
    segment.gaps = [];
    for (const [start, end] of ordered) {
      const previous = segment.gaps.at(-1);
      if (previous && start <= previous[1] + EPSILON) previous[1] = Math.max(previous[1], end);
      else segment.gaps.push([start, end]);
    }
  }
  const routes = edges.map(() => []);
  for (const { segment, index } of ranked) routes[index] = [segment];
  return routes;
}

function parameterAt({ samples, subdivisions }, distance) {
  const index = Math.max(1, samples.findIndex(sample => sample.distance >= distance));
  const start = samples[index - 1].distance;
  return (index - 1 + (distance - start) / (samples[index].distance - start)) / subdivisions;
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
        let fromPoint, toPoint, control;
        if (segment.curve) {
          const { at, control: original } = segment.curve;
          const p = parameterAt(segment.curve, a), q = parameterAt(segment.curve, b);
          const from = at(p);
          const tangent = difference(mix(original, segment.end, p), mix(segment.start, original, p));
          control = from.map((value, axis) => value + (q - p) * tangent[axis]);
          fromPoint = from.join(" ");
          toPoint = at(q).join(" ");
        } else {
          fromPoint = pointAt(segment, a).join(" ");
          toPoint = pointAt(segment, b).join(" ");
        }
        if (fromPoint !== previousEnd) path += `M${fromPoint}`;
        path += control ? `Q${control.join(" ")} ${toPoint}` : `L${toPoint}`;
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
      let vector = difference(segment.end, segment.start);
      let point = pointAt(segment, p);
      if (segment.curve) {
        const t = parameterAt(segment.curve, p);
        const { at, control } = segment.curve;
        point = at(t);
        vector = difference(mix(control, segment.end, t), mix(segment.start, control, t));
      }
      const angle = Math.atan2(vector[1], vector[0]) * 180 / Math.PI;
      return { point, angle, visible: !segment.gaps.some(([a, b]) => p > a && p < b) };
    }
    distance -= segment.length;
  }
}
