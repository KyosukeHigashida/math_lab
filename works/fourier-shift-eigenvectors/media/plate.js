import { add, norm, polar, toOffset } from '../model.js';

export const TAU = Math.PI * 2;
export const place = (size, index, n) => [
  size / 2 + ringRadius(size) * Math.sin(TAU * index / n),
  size / 2 - ringRadius(size) * Math.cos(TAU * index / n),
];
export const ringRadius = size => size * (size < 410 ? .337 : .345);
export const valueScale = size => size * .121;
const fmt = x => x.toFixed(3);
const pt = p => p.map(fmt).join(',');
const pair = ([x, y], ix = 'cx', iy = 'cy') => ix + '="' + fmt(x) + '" ' + iy + '="' + fmt(y) + '"';
export const circle = (p, r, css, attr = '') => '<circle ' + pair(p) + ' r="' + r + '" class="' + css + '" ' + attr + '/>';
export function line(a, b, css) {
  return '<line ' + pair(a, 'x1', 'y1') + ' ' + pair(b, 'x2', 'y2') + ' class="' + css + '"/>';
}
export const tip = (base, value, scale) => add(base, toOffset(value, scale));

export function vector(base, entry, scale, color = '', radius = 5.6) {
  const end = tip(base, entry.value, scale);
  return '<g class="fs-vector ' + color + '" data-value-id="' + entry.id + '">'
    + line(base, end, 'fs-shaft')
    + circle(end, radius, norm(entry.value) < 1e-8 ? 'fs-end fs-zero' : 'fs-end', 'data-endpoint="true"')
    + '</g>';
}

export function sector(base, value, scale, angle) {
  if (norm(value) < 1e-8 || Math.abs(angle) < .01) return '';
  const size = norm(value) * scale;
  const direction = Math.atan2(value[1], value[0]);
  // Circular arcs require distinct endpoints, so split longer turns into semicircles.
  const count = Math.ceil(Math.abs(angle) / Math.PI);
  const start = add(base, toOffset(polar(direction, size), 1));
  let curves = '';
  for (let i = 1; i <= count; i++) {
    const end = add(base, toOffset(polar(direction + angle * i / count, size), 1));
    curves += 'A' + size + ',' + size + ' 0 0 ' + (angle < 0 ? '1 ' : '0 ') + pt(end);
  }
  return '<path class="fs-sector" d="M' + pt(base) + 'L' + pt(start) + curves + 'Z"/>'
    + '<path class="fs-sector-arc" d="M' + pt(start) + curves + '"/>';
}

export function orbitArc(size, from, to, n) {
  const r = ringRadius(size);
  return '<path class="fs-track" d="M' + pt(place(size, from, n)) + 'A' + r + ',' + r +
    ' 0 0 ' + (to > from ? '1 ' : '0 ') + pt(place(size, to, n)) + '"/>';
}

export function pointRadii(size, n) {
  const gap = 2 * ringRadius(size) * Math.sin(Math.PI / n);
  return {
    origin: Math.min(6.2, gap * .31),
    end: Math.min(size < 410 ? 5.2 : 5.7, gap * .38),
  };
}

export function scaffold(size, n, selected) {
  const radius = pointRadii(size, n).origin;
  return circle([size / 2, size / 2], ringRadius(size), 'fs-ring')
    + Array.from({ length: n }, (_, j) => circle(place(size, j, n), radius,
      'fs-origin', 'data-place="' + j + '"')).join('')
    + (selected === null ? '' : circle(place(size, selected, n), 10, 'fs-place-mark'));
}
