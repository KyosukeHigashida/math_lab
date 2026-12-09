import { format } from '../model.js';
import { concrete, signature, substitute } from './connection.js';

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
const metaGroup = id => ['X', 'Y', 'Z'].indexOf(id.split('/')[1]);
export const escape = text => String(text).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const math = expression => `<span class="ps-math" data-tex="${escape(expression)}"></span>`;

function formulaMarkup(type, depth) {
  if (type.meta) return `<span class="ps-meta" data-mark="${metaGroup(type.meta)}" aria-hidden="true"></span>`;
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
  let body;
  if (long) body = math(abbreviated(value));
  else if (raw.left && raw.op === '→' && raw.right.op === '⊥') {
    body = `<span class="ps-composite neg">${math(tex['¬'])}${formula(raw.left, bindings, key)}</span>`;
  } else if (raw.left) {
    body = `<span class="ps-composite" data-operation="${raw.op}">${formula(raw.left, bindings, key)}${math(tex[raw.op])}${formula(raw.right, bindings, key)}</span>`;
  } else body = formulaMarkup(value, 0);
  return `<span class="ps-formula" ${full} ${key && raw.meta?.startsWith(key + '/') ? `data-slot="${raw.meta}"` : ''}
    ${binding ? `data-received="${binding}" data-mark="${metaGroup(binding)}"` : ''}>${body}</span>`;
}

function spokenType(raw, bindings) {
  const type = substitute(raw, bindings);
  if (type.meta) return '空欄';
  if (concrete(type)) return format(type);
  return '(' + spokenType(type.left, bindings) + ' ' + type.op + ' ' + spokenType(type.right, bindings) + ')';
}

export const output = (type, bindings, descriptor, part = '', key = '') =>
  `<button type="button" class="ps-peg" ${descriptor} aria-label="出力 ${escape(part)} ${escape(spokenType(type, bindings))}">${formula(type, bindings, key)}</button>`;
export const input = (type, bindings, descriptor, part = '', filled = false, key = '') =>
  `<button type="button" class="ps-socket" ${descriptor} data-filled="${filled}" aria-label="入力 ${escape(part)} ${escape(spokenType(type, bindings))}">${formula(type, bindings, key)}</button>`;

export function boardPiece({ block, shape, bindings, filled, ports, footer, slots = true, verified = false }) {
  const { id, rule } = block;
  const shelf = id.startsWith('s-');
  const key = !shelf && slots ? id : '';
  if (rule === 'assumption') {
    return `<div class="ps-assumption" data-piece="${id}" data-verified="${verified}">
      ${output(shape.output, bindings, ports.out, '仮定')}</div>`;
  }
  const [symbol, description] = names[rule];
  const inputs = shape.inputs.flatMap((socket, i) => socket.assumption ? [] :
    [input(socket.type, bindings, ports.in(i), description + ' ' + (i + 1), filled(i), key)]).join('');
  const shelfRooms = shelf ? shape.inputs.flatMap((socket, i) => socket.assumption
    ? [`<div class="ps-box-diagram">${formula(socket.assumption, bindings)}
      ${input(socket.type, bindings, ports.in(i), '箱の結論')}</div>`] : []).join('') : '';
  return `<div class="ps-piece ps-rule" data-piece="${id}" data-rule="${rule}" data-verified="${verified}">
    <div class="ps-inputs">${inputs}${shelfRooms}</div>
    ${footer ?? ''}
    <button type="button" class="ps-handle" ${ports.handle} aria-label="${description}">${math(symbol)}</button>
    <div class="ps-tail">${output(shape.output, bindings, ports.out, description, key)}
    ${!shelf && verified ? `<button type="button" class="ps-copy" data-copy="${id}" aria-label="証明を複製">⧉</button>` : ''}</div>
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
