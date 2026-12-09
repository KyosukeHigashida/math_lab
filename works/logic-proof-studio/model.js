const precedences = { '→': 1, '∨': 2, '∧': 3 };
const signs = { '→': '\\to ', '∨': '\\lor ', '∧': '\\land ', '⊥': '\\bot ', '⊤': '\\top ' };
const bot = { op: '⊥' };
const top = { op: '⊤' };
const binary = (op, left, right) => ({ op, left, right });

export function parse(source) {
  const input = source.replace(/->/g, '→').replace(/&/g, '∧').replace(/\|/g, '∨').replace(/[!~]/g, '¬');
  const tokens = input.match(/[A-Z][A-Za-z0-9]*|[^\s]/g) ?? [];
  let cursor = 0;
  function read(minimum) {
    const token = tokens[cursor++];
    let node;
    if (token === '(') {
      node = read(1);
      if (tokens[cursor++] !== ')') throw new Error('閉じ括弧が必要です。');
    } else if (token === '¬') {
      node = binary('→', read(4), bot);
    } else if (token === '⊥' || token === '⊤' || /^[A-Z][A-Za-z0-9]*$/.test(token ?? '')) {
      node = { op: token };
    } else {
      throw new Error('命題または定数を入力してください。');
    }
    while (precedences[tokens[cursor]] >= minimum) {
      const op = tokens[cursor++];
      node = binary(op, node, read(precedences[op] + (op === '→' ? 0 : 1)));
    }
    return node;
  }
  const result = read(1);
  if (cursor !== tokens.length) throw new Error('式の括弧か結合子を確認してください。');
  return result;
}

export function equal(a, b) {
  return a === b || Boolean(a && b && a.op === b.op && equal(a.left, b.left) && equal(a.right, b.right));
}

export function format(formula, isTex = false, minimum = 0) {
  const { op, left, right } = formula;
  const negate = op === '→' && right.op === '⊥';
  if (negate) return (isTex ? '\\neg ' : '¬') + format(left, isTex, 4);
  if (!left) return (isTex && signs[op]) || op;
  const priority = precedences[op];
  const value = format(left, isTex, priority + (op === '→' ? 1 : 0)) + (isTex ? signs[op] : op) +
    format(right, isTex, priority + (op === '→' ? 0 : 1));
  return minimum > priority ? '(' + value + ')' : value;
}

export const tasks = [
  'A→A', '(A∧B)→A', '(A∧B)→(B∧A)', 'A→(B→A)', '(A→B)→((B→C)→(A→C))',
  '(A∨B)→(B∨A)', '(A∧(B∨C))→((A∧B)∨(A∧C))', '((A∧B)→C)→(A→(B→C))',
  '(A→B)→(¬B→¬A)', 'A→¬¬A', '¬¬A→A'
].map(parse);

export const labels = {
  assumption: '仮定', andI: '連言を作る', andL: '連言の左', andR: '連言の右',
  orL: '選言を左から作る', orR: '選言を右から作る', orE: '場合分け',
  arrowI: '仮定の部屋を閉じる', arrowE: '含意を適用', bottom: '矛盾から導く',
  top: '真を置く', dne: '二重否定を除く'
};

function requireShape(condition) {
  if (!condition) throw new Error('式と規則の端子が一致しません。');
}

// Derive the exact premise formula and local discharge for each input port.
export function ports(rule, goal, parameter, classical) {
  const port = (formula, opened) => ({ formula, opened });
  switch (rule) {
    case 'andI':
      requireShape(goal.op === '∧');
      return [port(goal.left), port(goal.right)];
    case 'andL':
    case 'andR':
      requireShape(parameter);
      return [port(rule === 'andL' ? binary('∧', goal, parameter) : binary('∧', parameter, goal))];
    case 'orL':
    case 'orR':
      requireShape(goal.op === '∨');
      return [port(rule === 'orL' ? goal.left : goal.right)];
    case 'orE':
      requireShape(parameter?.op === '∨');
      return [port(parameter), port(goal, parameter.left), port(goal, parameter.right)];
    case 'arrowI':
      requireShape(goal.op === '→');
      return [port(goal.right, goal.left)];
    case 'arrowE':
      requireShape(parameter);
      return [port(binary('→', parameter, goal)), port(parameter)];
    case 'bottom':
      return [port(bot)];
    case 'top':
      requireShape(equal(goal, top));
      return [];
    case 'dne':
      requireShape(classical);
      return [port(binary('→', binary('→', goal, bot), bot))];
    default:
      throw new Error('規則がありません。');
  }
}

export const hole = formula => ({ formula, rule: null, children: [] });

export function compose(rule, goal, parameter, classical, allocate) {
  return { formula: goal, rule, parameter, children: ports(rule, goal, parameter, classical).map(input => ({
    opened: input.opened ? { id: allocate(), formula: input.opened } : null,
    proof: hole(input.formula)
  })) };
}

export function validate(proof, goal, assumptions = [], classical = false, complete = true) {
  const usedIds = new Set(assumptions.map(item => item.id));
  if (usedIds.size !== assumptions.length) return false;
  const trail = new Set();
  function visit(node, expected, scope) {
    if (!node || !equal(node.formula, expected) || trail.has(node) || !Array.isArray(node.children)) return false;
    if (!node.rule) return !complete && node.children.length === 0;
    if (node.rule === 'assumption') return node.children.length === 0 &&
      scope.some(item => item.id === node.assumption && equal(item.formula, expected));
    trail.add(node);
    const requirements = ports(node.rule, expected, node.parameter, classical);
    const valid = requirements.length === node.children.length && requirements.every((input, index) => {
      const { opened, proof } = node.children[index];
      if (Boolean(opened) !== Boolean(input.opened)) return false;
      if (opened) {
        if (usedIds.has(opened.id) || !equal(opened.formula, input.opened)) return false;
        usedIds.add(opened.id);
      }
      return visit(proof, input.formula, opened ? [...scope, opened] : scope);
    });
    trail.delete(node);
    return valid;
  }
  try {
    return visit(proof, goal, assumptions);
  } catch {
    return false;
  }
}

export function inspect(proof, assumptions, path = '', result = []) {
  result.push({ proof, scope: assumptions, path });
  proof.children.forEach((input, index) => inspect(input.proof,
    input.opened ? [...assumptions, input.opened] : assumptions, path + index, result));
  return result;
}

export function place(proof, path, replacement) {
  if (!path) return replacement;
  const index = Number(path[0]);
  return { ...proof, children: proof.children.map((child, i) => i === index
    ? { ...child, proof: place(child.proof, path.slice(1), replacement) } : child) };
}

export function forward(rule, sources, parameter, classical, allocate) {
  const [first, second] = sources.map(source => source.formula);
  let goal;
  let extra = parameter;
  switch (rule) {
    case 'andI': goal = first && second && binary('∧', first, second); break;
    case 'andL':
    case 'andR':
      if (first?.op === '∧') {
        goal = rule === 'andL' ? first.left : first.right;
        extra = rule === 'andL' ? first.right : first.left;
      }
      break;
    case 'arrowE':
      if (first?.op === '→' && equal(first.left, second)) {
        goal = first.right;
        extra = second;
      }
      break;
    case 'orL': goal = first && parameter && binary('∨', first, parameter); break;
    case 'orR': goal = first && parameter && binary('∨', parameter, first); break;
    case 'bottom': goal = equal(first, bot) && parameter; break;
    case 'top': goal = top; break;
    case 'dne':
      if (first?.op === '→' && equal(first.right, bot) && first.left.op === '→' && equal(first.left.right, bot)) goal = first.left.left;
      break;
  }
  requireShape(goal);
  const proof = compose(rule, goal, extra, classical, allocate);
  requireShape(proof.children.length === sources.length && proof.children.every((input, i) => equal(input.proof.formula, sources[i].formula)));
  return { ...proof, children: sources.map(source => ({ opened: null, proof: source })) };
}

export function freshen(proof, allocate, bindings = new Map()) {
  if (proof.rule === 'assumption') return { ...proof, assumption: bindings.get(proof.assumption) ?? proof.assumption };
  return { ...proof, children: proof.children.map(({ opened, proof: input }) => {
    if (!opened) return { opened, proof: freshen(input, allocate, bindings) };
    const id = allocate();
    return { opened: { ...opened, id }, proof: freshen(input, allocate, new Map([...bindings, [opened.id, id]])) };
  }) };
}
