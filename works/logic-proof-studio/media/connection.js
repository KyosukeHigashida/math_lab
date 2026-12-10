import { ports, validate, parse, tasks } from '../model.js';

export const rootScope = 'bench';
export const goalPort = 'goal';
export const variable = id => ({ meta: id });
export const atom = op => ({ op });
export const operator = (op, left, right) => ({ op, left, right });
const and = (a, b) => operator('∧', a, b);
const or = (a, b) => operator('∨', a, b);
const arrow = (a, b) => operator('→', a, b);
const bottom = atom('⊥');
const not = a => arrow(a, bottom);
const socket = (type, assumption) => ({ type, assumption });
const schema = (output, inputs = [], parameter) => ({ output, inputs, parameter });

export const rules = {
  andI: (x, y) => schema(and(x, y), [socket(x), socket(y)]),
  andL: (x, y) => schema(x, [socket(and(x, y))], y),
  andR: (x, y) => schema(y, [socket(and(x, y))], x),
  arrowE: (x, y) => schema(y, [socket(arrow(x, y)), socket(x)], x),
  arrowI: (x, y) => schema(arrow(x, y), [socket(y, x)]),
  orL: (x, y) => schema(or(x, y), [socket(x)]),
  orR: (x, y) => schema(or(x, y), [socket(y)]),
  orE: (x, y, z) => schema(z, [socket(or(x, y)), socket(z, x), socket(z, y)], or(x, y)),
  bottom: x => schema(x, [socket(bottom)]),
  top: () => schema(atom('⊤')),
  dne: x => schema(x, [socket(not(not(x)))]),
};

export function signature(id, rule) {
  return rules[rule](...['X', 'Y', 'Z'].map(name => variable(id + '/' + name)));
}

export class ConnectionError extends Error {
  constructor(reason, message) {
    super(message);
    this.reason = reason;
  }
}

export function requireConnection(condition, reason, message) {
  if (!condition) throw new ConnectionError(reason, message);
}

function walk(term, bindings) {
  while (term.meta && bindings.has(term.meta)) term = bindings.get(term.meta);
  return term;
}

export function substitute(term, bindings) {
  const value = walk(term, bindings);
  return value.left ? operator(value.op, substitute(value.left, bindings), substitute(value.right, bindings)) : value;
}

export function unify(equations) {
  const bindings = new Map();
  const pending = [...equations];
  function occurs(id, term) {
    const value = walk(term, bindings);
    return value.meta === id || Boolean(value.left && (occurs(id, value.left) || occurs(id, value.right)));
  }
  while (pending.length) {
    const [a, b] = pending.pop().map(type => walk(type, bindings));
    if (a.meta && a.meta === b.meta) continue;
    if (a.meta || b.meta) {
      const [flexible, value] = a.meta ? [a, b] : [b, a];
      requireConnection(!occurs(flexible.meta, value), 'occurs', '式が自分自身を含む接続です。');
      bindings.set(flexible.meta, value);
      continue;
    }
    requireConnection(a.op === b.op && Boolean(a.left) === Boolean(b.left) &&
      Boolean(a.right) === Boolean(b.right), 'shape', '端子の式の形が異なります。');
    if (a.left) pending.push([a.left, b.left], [a.right, b.right]);
  }
  return bindings;
}

export const concrete = type => !type.meta && (!type.left || (concrete(type.left) && concrete(type.right)));
export const roomId = (id, index) => id + ':' + index;
export const inPort = (id, index) => id + ':' + index;
const owner = room => room === rootScope ? null : room.slice(0, room.indexOf(':'));
const indexOf = port => Number(port.slice(port.indexOf(':') + 1));

export function newBench(example = 'intro', classical = false) {
  const workshop = {
    intro: ['A∧B', 'A', 'B'],
    implication: [null, 'P→Q', 'P', 'Q'],
    compound: [null, '(P∧Q)→R', 'P∧Q', 'R'],
    free: [null]
  };
  const [target, ...assumptions] = workshop[example] ?? [];
  return {
    next: 1, classical, task: example,
    goal: target ? parse(target) : tasks[Number(example)] ?? null,
    context: assumptions.map((text, i) => ({ id: 'given' + i, type: parse(text) })),
    blocks: {}, edges: {}, pins: {}, scraps: []
  };
}

export function addBlock(bench, rule, scope = rootScope, assumption = null) {
  requireConnection(rule === 'assumption' || Object.hasOwn(rules, rule), 'rule', '部品が見つかりません。');
  requireConnection(rule !== 'dne' || bench.classical, 'classical', '古典の部品です。');
  const id = 'b' + bench.next++;
  bench.blocks[id] = { id, rule, scope, assumption };
  return id;
}

export function definingScope(bench, id) {
  if (bench.context.some(item => item.id === id)) return rootScope;
  return roomType(bench, id) ? id : null;
}

function roomType(bench, id) {
  const block = bench.blocks[owner(id)];
  return block && block.rule !== 'assumption'
    ? signature(block.id, block.rule).inputs[indexOf(id)]?.assumption : null;
}

export function assumptionType(bench, id) {
  return bench.context.find(item => item.id === id)?.type ?? roomType(bench, id);
}

export function scopeContains(bench, outer, inside) {
  const seen = new Set();
  while (inside && !seen.has(inside)) {
    if (outer === inside) return true;
    seen.add(inside);
    inside = bench.blocks[owner(inside)]?.scope;
  }
  return false;
}

export function blockType(bench, block) {
  return block.rule === 'assumption' ? schema(assumptionType(bench, block.assumption)) : signature(block.id, block.rule);
}

export function destination(bench, input) {
  if (input === goalPort) return bench.goal && { type: bench.goal, scope: rootScope };
  const block = bench.blocks[owner(input)];
  const socket = block && blockType(bench, block).inputs[indexOf(input)];
  return socket && { type: socket.type, scope: socket.assumption ? input : block.scope };
}

export function solve(bench) {
  const equations = [];
  for (const block of Object.values(bench.blocks)) {
    requireConnection((block.scope === rootScope || roomType(bench, block.scope)) &&
      scopeContains(bench, rootScope, block.scope), 'scope', '箱の内側には移せません。');
    if (block.rule === 'assumption') requireConnection(
      scopeContains(bench, definingScope(bench, block.assumption), block.scope),
      'scope', 'この仮定が見える箱へ戻してください。');
  }
  const downstream = new Map();
  for (const [input, from] of Object.entries(bench.edges)) {
    const source = bench.blocks[from];
    const target = destination(bench, input);
    requireConnection(source && target, 'port', '空いている端子へつないでください。');
    requireConnection(!downstream.has(from), 'occupied', 'この差込端子は接続済みです。');
    requireConnection(scopeContains(bench, source.scope, target.scope), 'scope', '箱の境界を越える仮定は使えません。');
    downstream.set(from, input === goalPort ? null : owner(input));
    equations.push([blockType(bench, source).output, target.type]);
  }
  for (const [id] of downstream) {
    const visited = new Set();
    for (let next = id; next; next = downstream.get(next)) {
      requireConnection(!visited.has(next), 'cycle', '証明のつながりが一周します。');
      visited.add(next);
    }
  }
  for (const [key, constraint] of Object.entries(bench.pins)) {
    const block = bench.blocks[key.split('/')[0]];
    requireConnection(block && specifiedSlots(bench, block).has(key), 'formula', '式指定の位置を確認してください。');
    equations.push([variable(key), constraint]);
  }
  return unify(equations);
}

export function transaction(bench, edit) {
  const draft = structuredClone(bench);
  const value = edit(draft);
  return { bench: draft, bindings: solve(draft), value };
}

export function connect(bench, output, input) {
  requireConnection(!bench.edges[input] && !Object.values(bench.edges).includes(output),
    'occupied', '接続済みの端子は先に引き抜きます。');
  bench.edges[input] = output;
}

export function unplug(bench, input) {
  delete bench.edges[input];
}

export function moveAssembly(bench, id, scope) {
  const original = bench.blocks[id].scope;
  function move(blockId) {
    const block = bench.blocks[blockId];
    if (block.scope !== original) return;
    block.scope = scope;
    blockType(bench, block).inputs.forEach((input, i) => {
      const producer = bench.edges[inPort(block.id, i)];
      if (producer && !input.assumption) move(producer);
    });
  }
  if (scope !== original) move(id);
}

export function copyAssembly(bench, id, scope, bindings = solve(bench)) {
  function copy(source, target, bindingIds) {
    const block = bench.blocks[source];
    const alias = bindingIds.get(block.assumption) ?? block.assumption;
    const id = addBlock(bench, block.rule, target, alias);
    const shape = blockType(bench, block);
    const slots = metanames(shape.output);
    for (const input of shape.inputs) {
      metanames(input.type, slots);
      if (input.assumption) metanames(input.assumption, slots);
    }
    for (const key of slots) {
      if (!key.startsWith(source + '/')) continue;
      const value = substitute(variable(key), bindings);
      if (concrete(value)) bench.pins[id + key.slice(source.length)] = value;
    }
    shape.inputs.forEach((input, i) => {
      const original = inPort(source, i);
      const producer = bench.edges[original];
      if (!producer) return;
      const port = inPort(id, i);
      const newBindings = input.assumption ? new Map([...bindingIds, [original, port]]) : bindingIds;
      const location = input.assumption && bench.blocks[producer].scope === original ? port : target;
      connect(bench, copy(producer, location, newBindings), port);
    });
    return id;
  }
  return copy(id, scope, new Map());
}

const frameOps = new Map([['and','∧'], ['or','∨'], ['arrow','→'], ['not','¬']]);

export function expressionPiece(bench, id) {
  if (id.startsWith('atom:')) return atom(id.slice(5));
  if (id.startsWith('scrap:')) {
    const [piece, path = ''] = id.slice(6).split(':');
    const root = bench.scraps.find(part => part.id === piece)?.type;
    return [...path].reduce((term, side) => term?.[side === 'l' ? 'left' : 'right'], root);
  }
  if (id.startsWith('given:')) return assumptionType(bench, id.slice(6));
  const op = frameOps.get(id.slice(6));
  if (!op) return null;
  return op === '¬' ? not(variable('f/X')) : operator(op, variable('f/X'), variable('f/Y'));
}

function freshExpression(bench, term) {
  if (term.meta) return variable('f' + bench.next++ + '/X');
  return term.left ? operator(term.op, freshExpression(bench, term.left), freshExpression(bench, term.right)) : term;
}

export function specifiedSlots(bench, block) {
  const { output, inputs } = blockType(bench, block);
  const keys = metanames(output);
  for (const { type, assumption } of inputs) {
    metanames(type, keys);
    if (assumption) metanames(assumption, keys);
  }
  return new Set([...keys].filter(key => key.startsWith(block.id + '/')));
}

function saveExpression(bench, type) {
  const id = 'f' + bench.next++;
  bench.scraps.push({ id, type });
  return id;
}

function replaceTerm(term, path, value) {
  if (!path) return value;
  requireConnection(term?.left && /^[lr]+$/.test(path), 'formula', '式の部分を選んでください。');
  return path[0] === 'l'
    ? operator(term.op, replaceTerm(term.left, path.slice(1), value), term.right)
    : operator(term.op, term.left, replaceTerm(term.right, path.slice(1), value));
}

export function detachPin(bench, key) {
  const expression = bench.pins[key];
  requireConnection(expression, 'formula', '式指定を選んでください。');
  delete bench.pins[key];
  return { expression, scrap: saveExpression(bench, expression) };
}

export function placeExpression(bench, id, target, { copy = false } = {}) {
  const expression = expressionPiece(bench, id);
  requireConnection(expression, 'formula', '持った式を確認してください。');
  const [source, sourcePath = ''] = id.startsWith('scrap:') ? id.slice(6).split(':') : [];
  const sourceScrap = bench.scraps.find(part => part.id === source);
  if (target.startsWith('edit:')) {
    const given=bench.context.find(item=>item.id===target.slice(5));
    requireConnection(bench.task==='free' && given && concrete(expression),'formula','完成した式を仮定に置いてください。');
    given.type=expression;
    return {expression};
  }
  if (target === 'goal' || target === 'context') {
    requireConnection(bench.task === 'free' && concrete(expression), 'formula', '完成した式を置いてください。');
    if (target === 'goal') {
      requireConnection(!bench.edges[goalPort], 'occupied', '目標の接続を先に外してください。');
      bench.goal = expression;
    } else bench.context.push({ id: 'given' + bench.next++, type: expression });
    return { expression };
  }
  if (target.startsWith('pin:')) {
    const key = target.slice(4);
    const block = bench.blocks[key.split('/')[0]];
    requireConnection(block && specifiedSlots(bench, block).has(key), 'formula', '式を置く箇所を選んでください。');
    const earlier = bench.pins[key];
    if (earlier) saveExpression(bench, earlier);
    bench.pins[key] = freshExpression(bench, expression);
    return { expression, displaced: Boolean(earlier) };
  }
  if (target === 'tray') {
    if (sourceScrap && !sourcePath && !copy) return { expression, scrap: source };
    const scrap = saveExpression(bench, copy ? freshExpression(bench, expression) : expression);
    if (sourceScrap && !copy) {
      sourceScrap.type = replaceTerm(sourceScrap.type, sourcePath, variable('f' + bench.next++ + '/X'));
    } else if (!sourceScrap) {
      bench.scraps.at(-1).type = freshExpression(bench, expression);
    }
    return { expression, scrap };
  }
  const [piece, path = ''] = target.split(':');
  const scrap = bench.scraps.find(part => part.id === piece);
  requireConnection(scrap, 'formula', '式の型枠を選んでください。');
  requireConnection(!source || source !== piece || (!path.startsWith(sourcePath) && !sourcePath.startsWith(path)),
    'cycle', '同じ式をその内側には置けません。');
  const old = expressionPiece(bench, 'scrap:' + target);
  requireConnection(old, 'formula', '式の部分を選んでください。');
  const inserted = !sourceScrap || copy ? freshExpression(bench, expression) : expression;
  if (sourceScrap && !copy) {
    if (sourcePath) sourceScrap.type = replaceTerm(sourceScrap.type, sourcePath, variable('f' + bench.next++ + '/X'));
    else bench.scraps = bench.scraps.filter(part => part !== sourceScrap);
  }
  scrap.type = replaceTerm(scrap.type, path, inserted);
  if (!old.meta) saveExpression(bench, old);
  return { expression: inserted, displaced: !old.meta };
}

export function proofAt(bench, id, bindings) {
  const assumptions = bench.context.map(({ id, type }) => ({ id, formula: type }));
  const block = bench.blocks[id];
  if (!block) return null;
  let current = block.scope;
  while (current !== rootScope) {
    assumptions.push({ id: current, formula: substitute(roomType(bench, current), bindings) });
    current = bench.blocks[owner(current)].scope;
  }
  function build(blockId) {
    const part = bench.blocks[blockId];
    if (!part) return null;
    const shape = blockType(bench, part);
    const formula = substitute(shape.output, bindings);
    if (!concrete(formula)) return null;
    if (part.rule === 'assumption') return { formula, rule: 'assumption', assumption: part.assumption, children: [] };
    const parameter = shape.parameter && substitute(shape.parameter, bindings);
    // Hidden components such as the discarded conjunct must be concrete too.
    if (parameter && !concrete(parameter)) return null;
    const requirements = ports(part.rule, formula, parameter, bench.classical);
    const children = [];
    for (const [i, input] of requirements.entries()) {
      const id = inPort(part.id, i);
      const proof = build(bench.edges[id]);
      if (!proof) return null;
      children.push({ proof, opened: input.opened ? { id, formula: input.opened } : null });
    }
    return { formula, rule: part.rule, parameter, children };
  }
  const proof = build(id);
  return proof && validate(proof, proof.formula, assumptions, bench.classical) ? proof : null;
}

export function metanames(type, names = new Set()) {
  if (type.meta) names.add(type.meta);
  if (type.left) {
    metanames(type.left, names);
    metanames(type.right, names);
  }
  return names;
}
