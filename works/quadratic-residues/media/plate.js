import { key, name, mod } from '../model.js';

const ns = 'http://www.w3.org/2000/svg';
const tau = 2 * Math.PI;
const center = 268;
const radius = 201;
export const rings = {
  upper: [135, 61],
  lower: [337, 61],
  orbit: [218, 104],
};

export function point(ring, turn, inset = 0) {
  const [height, depth] = rings[ring];
  const direction = tau * turn;
  return [center + (radius - inset) * Math.sin(direction), height + (depth - inset * .28) * Math.cos(direction)];
}

export function position(ring, x, y) {
  const [height, depth] = rings[ring];
  return mod(Math.atan2((x - center) / radius, (y - height) / depth) / tau, 1);
}

const xy = pair => pair.map(value => value.toFixed(2)).join(',');
export const translate = pair => 'translate(' + xy(pair) + ')';
export const zeroPoint = ring => [518, rings[ring][0] + 22];

export function arc(ring, start, end, inset = 0) {
  const count = Math.min(140, Math.max(2, Math.ceil(Math.abs(end - start) * 66)));
  return Array.from({ length: count + 1 }, (_, i) =>
    (i ? 'L' : 'M') + xy(point(ring, start + (end - start) * i / count, inset)),
  ).join('');
}

export function connector(from, to, offset) {
  const middle = (to[1] - from[1]) * .48;
  return 'M' + xy(from) + 'C' + xy([from[0] + offset, from[1] + middle]) + ' '
    + xy([to[0] + offset, to[1] - middle]) + ' ' + xy(to);
}

const families = {
  upper: '上の円環',
  lower: '下の円環',
  orbit: 'かける元',
};

function el(tag, attrs = {}, children = []) {
  const node = document.createElementNS(ns, tag);
  for (const [attr, value] of Object.entries(attrs)) node.setAttribute(attr, value);
  node.append(...children);
  return node;
}

function nodeShape(isZero) {
  return isZero ? el('rect', { x: -5, y: -5, width: 10, height: 10, rx: 1.5, class: 'qr-bead' })
    : el('circle', { r: 4.7, class: 'qr-bead' });
}

export function populate(layer, field, ring) {
  const values = ring === 'orbit' ? field.nonzero : field.elements;
  const map = new Map();
  const nodes = values.map(value => {
    const id = key(value);
    const isZero = value === field.zero;
    const label = el('g', { class: 'qr-value', 'aria-hidden': 'true', transform: 'translate(0,22)' },
      [el('g', { 'data-glyph': '' })]);
    const generator = field.order(value) === field.n;
    const cls = field.character(value);
    const description = isZero ? '零' : (cls > 0 ? '平方元、' : '非平方元、') + (generator ? '原始根' : '非原始根');
    const group = el('g', {
      'data-ring': ring, 'data-key': id, 'data-square': String(cls > 0), 'data-generator': String(generator),
      'data-zero': String(isZero), 'data-one': String(value === field.one),
      'data-tab-stop': String(isZero || value === field.one), role: 'button', tabindex: isZero || value === field.one ? 0 : -1,
      'aria-pressed': 'false', 'aria-label': families[ring] + '、' + name(value) + '、' + description,
    }, [
      el('circle', { r: 17, class: 'qr-hit' }),
      el('circle', { r: 13, class: 'qr-focus' }),
      el('circle', { r: 8, class: 'qr-generator' }),
      nodeShape(isZero),
      label,
    ]);
    if (isZero) group.setAttribute('transform', translate(zeroPoint(ring)));
    map.set(id, { group, label });
    return group;
  });
  layer.replaceChildren(...nodes);
  return map;
}

export function placeNode(node, ring, turn) {
  node.group.setAttribute('transform', translate(point(ring, turn)));
  node.label.setAttribute('transform', 'translate(0,' + (Math.cos(tau * turn) >= .08 ? 24 : -13) + ')');
}

export function labelNodes(nodes, field, table, exponents, turns, ring, setLabel) {
  for (const value of field.elements) {
    const node = nodes.get(key(value));
    if (!node) continue;
    const isZero = value === field.zero;
    setLabel(node.label.firstElementChild, exponents && !isZero ? String(table.index(value)) : name(value));
    if (!isZero) placeNode(node, ring, turns(value));
  }
}

export function stackLayer(markup) {
  return (
    '<g class="qr-rim" aria-hidden="true">' + markup.map(([ring, title]) => {
      const [height, depth] = rings[ring];
      const captionY = ring === 'lower' ? height + depth + 22 : height - depth - 18;
      const start = point(ring, .25);
      const end = point(ring, .75);
      return '<ellipse class="qr-disc" cx="' + center + '" cy="' + height + '" rx="' + radius + '" ry="' + depth + '"/>'
        + '<path class="qr-back" d="' + arc(ring, .25, .75) + '"/>'
        + '<path class="qr-front" d="' + arc(ring, -.25, .25) + '"/>'
        + '<path class="qr-axis" d="M' + xy(start) + 'L' + xy(end) + '"/>'
        + '<path class="qr-index" d="M' + xy(point(ring, 0, -4)) + 'L' + xy(point(ring, 0, 9)) + '"/>'
        + '<text class="qr-rim-name" x="68" y="' + captionY + '">' + title + '</text>';
    }).join('') + '</g>'
  );
}
