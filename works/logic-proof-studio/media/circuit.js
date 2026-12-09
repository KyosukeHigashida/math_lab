import { parse, ports as premises, tasks, validate } from '../model.js';
import { concrete, requireConnection as require, rules, signature, substitute, unify, variable } from './connection.js';

export const ground = 'board';
export const goal = 'goal';
export const output = id => id + '>';
export const input = (id, index) => id + ':' + index;
const declaration = id => 'h/' + id;
export const boundary = (id, scope) => scope === ground ? id : scope + '|' + id;
const original = id => id.slice(id.lastIndexOf('|') + 1);

export function circuit(example = 'intro', classical = false) {
  const samples = {
    intro: ['A∧B', 'A', 'B'],
    implication: ['Q', 'P→Q', 'P'],
    compound: ['R', '(P∧Q)→R', 'P∧Q'],
    free: [null]
  };
  const [target, ...given] = samples[example] ?? [];
  return {
    next: 1, task: example, classical, goal: target ? parse(target) : tasks[Number(example)] ?? null,
    context: given.map((text, i) => ({ id: 'given' + i, type: parse(text) })),
    scopes: { [ground]: { id: ground, parent: null } }, blocks: {}, edges: {}, pins: {}, scraps: []
  };
}

export function addNode(board, rule, scope = ground) {
  require(Object.hasOwn(rules, rule) && (rule !== 'dne' || board.classical), 'rule', 'この体系では使えない規則です。');
  require(board.scopes[scope], 'scope', '箱の境界を確認してください。');
  const id = 'n' + board.next++;
  board.blocks[id] = { id, scope, rule };
  signature(id, rule).inputs.forEach((socket, index) => {
    if (!socket.assumption) return;
    const idIn = input(id, index);
    board.scopes[idIn] = { id: idIn, parent: scope, owner: id, binder: declaration(idIn), type: socket.assumption };
  });
  return id;
}

export function terminals(board) {
  const result = new Map();
  const put = (id, direction, scope, type, extra = {}) => result.set(id, { id, direction, scope, type, ...extra });
  if (board.goal) put(goal, 'in', ground, board.goal);
  for (const item of board.context) put(declaration(item.id), 'out', ground, item.type, { binder: item.id });
  for (const scope of Object.values(board.scopes)) {
    if (scope.binder) put(scope.binder, 'out', scope.id, scope.type, { binder: scope.binder });
  }
  for (const node of Object.values(board.blocks)) {
    const shape = signature(node.id, node.rule);
    put(output(node.id), 'out', node.scope, shape.output, { node: node.id });
    shape.inputs.forEach((port, i) => {
      const id = input(node.id, i);
      put(id, 'in', port.assumption ? id : node.scope, port.type, { node: node.id, index: i });
    });
  }
  for (const id of Object.values(board.edges)) {
    const port = resolveBoundary(board, result, id);
    if (port?.origin) result.set(id, port);
  }
  return result;
}

// Only used aliases are materialized. Visibility is derived from the lexical
// parent chain, so a drag cannot manufacture a sibling or outward reference.
function resolveBoundary(board, available, id) {
  if (available.has(id)) return available.get(id);
  const split = id.indexOf('|');
  if (split === -1) return null;
  const scope = id.slice(0,split);
  const source = available.get(original(id));
  if (source?.direction !== 'out') return null;
  for (let parent = board.scopes[scope]?.parent; parent; parent = board.scopes[parent].parent) {
    if (parent === source.scope) return { ...source, id, scope, origin:source.id };
  }
  return null;
}

export function wireAcross(board, a, b) {
  const available = terminals(board);
  const first = available.get(a), second = available.get(b);
  require(first && second && first.direction !== second.direction, 'direction', '紐の入力と出力を合わせます。');
  const [from,to] = first.direction === 'out' ? [first,second] : [second,first];
  wire(board, from.scope === to.scope ? from.id : boundary(original(from.id),to.scope), to.id);
}

export function removeNode(board, id) {
  const removed = new Set([id]);
  const removedScopes = new Set();
  for (const scope of Object.values(board.scopes)) {
    if (removed.has(scope.owner) || removedScopes.has(scope.parent)) {
      removedScopes.add(scope.id);
      for (const node of Object.values(board.blocks)) if (node.scope === scope.id) removed.add(node.id);
    }
  }
  for (const node of removed) delete board.blocks[node];
  for (const scope of removedScopes) delete board.scopes[scope];
  const available = terminals(board);
  for (const [to, from] of Object.entries(board.edges)) if (!available.has(from) || !available.has(to)) delete board.edges[to];
  for (const key of Object.keys(board.pins)) if (removed.has(key.split('/')[0])) delete board.pins[key];
}

export function wire(board, a, b) {
  const available = terminals(board);
  const first = resolveBoundary(board, available, a), second = resolveBoundary(board, available, b);
  require(first && second, 'scope', '箱の境界を越える紐は境界端子からつなぎます。');
  require(first.direction !== second.direction, 'direction', '紐の入力と出力を合わせます。');
  const [from, to] = first.direction === 'out' ? [first, second] : [second, first];
  require(!board.edges[to.id], 'occupied', 'この入力は接続済みです。');
  require(from.scope === to.scope, 'scope', '異なる箱の端子にはつなげません。');
  board.edges[to.id] = from.id;
}

export function solveCircuit(board, available = terminals(board)) {
  const equations = Object.entries(board.pins).map(([key, type]) => [variable(key), type]);
  const children = new Map(Object.keys(board.blocks).map(id => [id, []]));
  for (const [to, from] of Object.entries(board.edges)) {
    const source = available.get(from), target = available.get(to);
    require(source?.direction === 'out' && target?.direction === 'in' && source.scope === target.scope,
      'scope', '箱の境界を確認してください。');
    if (source.node && target.node) children.get(target.node).push(source.node);
    equations.push([source.type, target.type]);
  }
  const trail = new Set(), visited = new Set();
  function visit(id) {
    require(!trail.has(id), 'cycle', '紐が一周します。');
    if (visited.has(id)) return;
    trail.add(id);
    children.get(id).forEach(visit);
    trail.delete(id);
    visited.add(id);
  }
  children.forEach((_, id) => visit(id));
  return unify(equations);
}

export function editCircuit(board, edit) {
  const next = structuredClone(board);
  const value = edit(next);
  const available = terminals(next);
  return { board: next, available, bindings: solveCircuit(next, available), value };
}

// Every occurrence in the expanded tree gets fresh local binders. A boundary
// terminal follows its source with the enclosing environment intact.
function expandDerivation(state, portId, budget) {
  const { board, available, bindings } = state;
  const start = available.get(portId);
  if (!start) return null;
  const typeOf = type => substitute(type, bindings);
  const assumptions = board.context.map(({ id, type }) => ({ id, formula: type }));
  for (let scope = board.scopes[start.scope]; scope?.binder; scope = board.scopes[scope.parent]) {
    const formula = typeOf(scope.type);
    if (concrete(formula)) assumptions.push({ id: scope.binder, formula });
  }
  let next = 0;
  let remaining = budget;
  function expand(id, bound, depth = 0) {
    if (--remaining < 0 || depth > 512) throw expansionLimit;
    const port = available.get(original(id ?? ''));
    if (!port) return null;
    const formula = typeOf(port.type);
    if (!concrete(formula)) return null;
    if (port.binder) return { formula, rule: 'assumption', assumption: bound.get(port.binder) ?? port.binder, children: [] };
    const node = board.blocks[port.node];
    if (!node) return null;
    const { parameter: raw } = signature(node.id, node.rule);
    const parameter = raw && typeOf(raw);
    if (parameter && !concrete(parameter)) return null;
    const children = [];
    for (const [i, premise] of premises(node.rule, formula, parameter, board.classical).entries()) {
      const target = input(node.id, i);
      const opened = premise.opened && { id: 'local' + next++, formula: premise.opened };
      const inside = opened ? new Map([...bound, [board.scopes[target].binder, opened.id]]) : bound;
      const proof = expand(board.edges[target], inside, depth+1);
      if (!proof) return null;
      children.push({ proof, opened });
    }
    return { formula, rule: node.rule, parameter, children };
  }
  const expected = typeOf(start.type);
  const proof = expand(start.direction === 'in' ? board.edges[start.id] : start.id, new Map());
  return proof && validate(proof, expected, assumptions, board.classical) ? proof : null;
}

const expansionLimit = Symbol('expansion limit');
const proofCache = new WeakMap();

export function proofResult(state, portId, budget = 8192) {
  let cache = proofCache.get(state.board);
  if (!cache) proofCache.set(state.board,cache = new Map());
  const key = budget + ':' + portId;
  if (cache.has(key)) return cache.get(key);
  let result;
  try {
    const proof = expandDerivation(state,portId,budget);
    result = { kind:proof ? 'proved' : 'open', proof };
  } catch (error) {
    if (error !== expansionLimit) throw error;
    result = { kind:'limit', proof:null };
  }
  cache.set(key,result);
  return result;
}

export function derivation(state, portId) {
  return proofResult(state,portId).proof;
}

export function ruleChoices(state, scope, selected) {
  const port = state.available.get(selected);
  return Object.keys(rules).flatMap(rule => {
    if (rule === 'dne' && !state.board.classical) return [];
    const shape = signature('option', rule);
    if (!port) return [{ rule, shape, bindings:new Map() }];
    const options = port.direction === 'in' ? [[shape.output, null]] : shape.inputs
      .flatMap((item, i) => item.assumption ? [] : [[item.type, i]]);
    return options.flatMap(([type, index]) => {
      try {
        const bindings = unify([[substitute(port.type, state.bindings), type]]);
        return [{ rule, index, shape, bindings }];
      } catch {
        return [];
      }
    });
  });
}
