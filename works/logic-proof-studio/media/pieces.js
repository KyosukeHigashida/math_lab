import { format } from '../model.js';
import { concrete, metanames, signature, substitute } from './connection.js';

export const names = {
  andI: ['\\land I', '連言を組む'],
  andL: ['\\land E_1', '左を取り出す'],
  andR: ['\\land E_2', '右を取り出す'],
  arrowE: ['\\to E', '含意をつなぐ'],
  arrowI: ['\\to I', '仮定を囲う'],
  orL: ['\\lor I_1', '左から選言'],
  orR: ['\\lor I_2', '右から選言'],
  orE: ['\\lor E', '場合分け'],
  bottom: ['\\bot E', '矛盾から導く'],
  top: ['\\top I', '真を置く'],
  dne: ['\\mathrm{DNE}', '二重否定を除く'],
};

const tex = { '∧': '\\land', '∨': '\\lor', '→': '\\to', '¬': '\\neg' };
const metaName = id => /^(?:s-|f)/.test(id) ? id.split('/')[1] : id.split('/')[1] + id.split('/')[0].slice(1);
const metaGroup = id => ['X', 'Y', 'Z'].indexOf(id.split('/')[1]);
export const escape = text => String(text).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const math = expression => `<span class="ps-math" data-tex="${escape(expression)}"></span>`;

function formulaMarkup(type, depth) {
  if (type.meta) return `<span class="ps-meta" data-mark="${metaGroup(type.meta)}">${math('?' + metaName(type.meta).replace(/(\d+)$/, '_{$1}'))}</span>`;
  if (!type.left || depth === 2) {
    return concrete(type) ? math(!type.left && tex[type.op] ? tex[type.op] : format(type, true)) : formulaMarkup(type, 0);
  }
  const lead = formulaMarkup(type.left, depth + 1);
  if (type.op === '→' && type.right.op === '⊥') {
    return `<span class="ps-composite neg">${math('\\neg')}${lead}</span>`;
  }
  return `<span class="ps-composite" data-operation="${type.op}">${lead}${math(tex[type.op])}${formulaMarkup(type.right, depth + 1)}</span>`;
}

function complexity(type) {
  return type.left ? 1 + complexity(type.left) + complexity(type.right) : 1;
}

function abbreviated(type, depth = 0) {
  if (!type.left) return format(type, true);
  if (depth === 2) return '\\cdots';
  return '\\bigl(' + abbreviated(type.left, depth + 1) +
    tex[type.op] + ' ' + abbreviated(type.right, depth + 1) + '\\bigr)';
}

export function formula(raw, bindings = new Map(), key = '') {
  const value = substitute(raw, bindings);
  const long = complexity(value) > 15 && concrete(value);
  const full = long ? `data-long-tex="${escape(format(value, true))}" title="${escape(format(value))}"` : '';
  const binding = raw.meta && raw.meta !== value.meta ? raw.meta : '';
  const body = long ? math(abbreviated(value)) : raw.left && value.left && !(raw.op === '→' && value.right.op === '⊥')
    ? `<span class="ps-composite" data-operation="${raw.op}">${formula(raw.left, bindings, key)}${math(tex[raw.op])}${formula(raw.right, bindings, key)}</span>`
    : formulaMarkup(value, 0);
  return `<span class="ps-formula" ${full} ${key && raw.meta && !key.startsWith('s-') ? `data-slot="${raw.meta}" role="button" tabindex="0"` : ''}
    ${binding ? `data-received="${binding}" data-mark="${metaGroup(binding)}"` : ''}>${body}</span>`;
}

function spokenType(raw, bindings) {
  const type = substitute(raw, bindings);
  if (type.meta) return '未確定 ' + metaName(type.meta);
  if (concrete(type)) return format(type);
  return '(' + spokenType(type.left, bindings) + ' ' + type.op + ' ' + spokenType(type.right, bindings) + ')';
}

export const output = (type, bindings, descriptor, part = '') =>
  `<button type="button" class="ps-peg" ${descriptor} aria-label="差込端子 ${escape(part)} ${escape(spokenType(type, bindings))}">${formula(type, bindings)}</button>`;
export const input = (type, bindings, descriptor, part = '', filled = false) =>
  `<button type="button" class="ps-socket" ${descriptor} data-filled="${filled}" aria-label="受け口 ${escape(part)} ${escape(spokenType(type, bindings))}">${formula(type, bindings)}</button>`;

export function boardPiece({ block, shape, bindings, filled, ports, footer, slots = true, verified = false }) {
  const { id, rule } = block;
  const shelf = id.startsWith('s-');
  if (rule === 'assumption') {
    return `<div class="ps-assumption" data-piece="${id}" data-verified="${verified}">
      <span class="ps-woodlabel">仮定</span>${output(shape.output, bindings, ports.out, '仮定')}</div>`;
  }
  const inputs = shape.inputs.map((socket, i) => {
    if (socket.assumption) return '';
    return input(socket.type, bindings, ports.in(i), names[rule][1] + ' ' + (i + 1), filled(i));
  }).join('');
  const shelfRooms = shelf ? shape.inputs.flatMap((socket, i) => socket.assumption
    ? [`<div class="ps-box-diagram">
      <span>${formula(socket.assumption, bindings)}<i>仮定</i></span>
      <span>${input(socket.type, bindings, ports.in(i), '箱の結論')}</span>
    </div>`] : []).join('') : '';
  return `<div class="ps-piece ps-rule" data-piece="${id}" data-rule="${rule}" data-verified="${verified}">
    ${inputs && !shelfRooms ? `<div class="ps-inputs">${inputs}</div>` : ''}
    ${shelfRooms ? `<div class="ps-box-diagrams">${shape.inputs.some(sock => !sock.assumption) ?
      input(shape.inputs[0].type, bindings, ports.in(0), '選言') : ''}${shelfRooms}</div>` : ''}
    <div class="ps-plank" data-work-surface="推論規則を持つ木片">
      <button type="button" class="ps-handle" ${ports.handle}
        aria-label="${names[rule][1]}を持つ"><span class="ps-grip" aria-hidden="true"></span>${math(names[rule][0])}<span>${names[rule][1]}</span></button>
      ${footer ?? ''}
    </div>
    <div class="ps-tail">${output(shape.output, bindings, ports.out, names[rule][1])}
    ${!shelf && verified ? `<button type="button" class="ps-copy" data-copy="${id}" aria-label="この証明を複製"><span aria-hidden="true">▱▱</span></button>` : ''}</div>
    ${slots && !shelf && metanames(shape.output).size ? `<div class="ps-dowels" aria-label="式指定">${[...metanames(shape.output)].filter(key => key.startsWith(id + '/')).map(key =>
      formula({meta:key},bindings,id)).join('')}</div>` : ''}
  </div>`;
}

export function shelfPiece(rule) {
  const id = 's-' + rule;
  return boardPiece({
    block: { id, rule }, shape: signature(id, rule), bindings: new Map(), filled: () => false,
    ports: {
      out: `data-shelf="${rule}" data-side="out"`,
      in: index => `data-shelf="${rule}" data-side="in" data-index="${index}"`,
      handle: `data-shelf="${rule}" data-side="handle"`
    },
  });
}
