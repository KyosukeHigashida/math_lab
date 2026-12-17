export const variables = ['P', 'Q', 'R', 'S'];
const binary = { '↔': 1, '→': 2, '∨': 3, '∧': 4 };
const aliases = /<->|->|[!~&|01]/g;
const symbols = { '<->': '↔', '->': '→', '!': '¬', '~': '¬', '&': '∧', '|': '∨', 0: '⊥', 1: '⊤' };

export function parse(source, count = 4) {
  const tokens = source.replace(aliases, key => symbols[key]).replace(/\s/g, '');
  let offset = 0;

  function expression(minimum) {
    const token = tokens[offset++];
    let left;
    if (token === '(') {
      left = expression(1);
      if (tokens[offset++] !== ')') throw new Error('閉じ括弧が必要です。');
    } else if (token === '¬') {
      left = { op: token, children: [expression(5)] };
    } else if ([...variables.slice(0, count), '⊥', '⊤'].includes(token)) {
      left = { op: token, children: [] };
    } else {
      throw new Error('上に並ぶ図形に対応する文字か、真・偽を表す記号を入れてください。');
    }
    while (binary[tokens[offset]] >= minimum) {
      const op = tokens[offset++];
      left = { op, children: [left, expression(binary[op] + (op === '→' ? 0 : 1))] };
    }
    return left;
  }

  const result = expression(1);
  if (offset !== tokens.length) throw new Error('文をつなぐ記号や、かっこの位置を確認してください。');
  return result;
}

export const worlds = count => Array.from({ length: 2 ** count }, (_, id) => id);
export const bit = (id, index, count) => Boolean(id & (1 << (count - index - 1)));

export function evaluate(node, id, count) {
  const [left, right] = node.children;
  switch (node.op) {
    case '⊥': return false;
    case '⊤': return true;
    case '¬': return !evaluate(left, id, count);
    case '∧': return evaluate(left, id, count) && evaluate(right, id, count);
    case '∨': return evaluate(left, id, count) || evaluate(right, id, count);
    case '→': return !evaluate(left, id, count) || evaluate(right, id, count);
    case '↔': return evaluate(left, id, count) === evaluate(right, id, count);
    default: return bit(id, variables.indexOf(node.op), count);
  }
}

export function entailment(assumptions, conclusion, count) {
  const allowed = worlds(count).filter(id => assumptions.every(node => evaluate(node, id, count)));
  const counterexamples = allowed.filter(id => !evaluate(conclusion, id, count));
  return { allowed, counterexamples, valid: counterexamples.length === 0 };
}

export function dnf(selection, count) {
  const ids = worlds(count).filter(id => selection.has(id));
  if (!ids.length) return '⊥';
  if (ids.length === 2 ** count) return '⊤';
  return ids.map(id => variables.slice(0, count).map((variable, i) =>
    bit(id, i, count) ? variable : '¬' + variable).join('∧')).join('∨');
}

const commands = { '¬': '\\neg ', '∧': '\\land ', '∨': '\\lor ', '→': '\\to ', '↔': '\\leftrightarrow ', '⊤': '\\top ', '⊥': '\\bot ' };
export function tex(node, minimum = 0) {
  const [left, right] = node.children;
  if (!left) return commands[node.op] ?? node.op;
  if (!right) return commands[node.op] + tex(left, 5);
  const precedence = binary[node.op];
  const value = tex(left, precedence + (node.op === '→' ? 1 : 0)) + commands[node.op] +
    tex(right, precedence + (node.op === '→' ? 0 : 1));
  return precedence < minimum ? '\\bigl(' + value + '\\bigr)' : value;
}
