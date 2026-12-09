export const pairType = (left, right) => ({ kind: 'product', left, right });
export const arrow = (left, right) => ({ kind: 'arrow', left, right });
const variable = name => ({ kind: 'variable', name });
const lambda = (name, type, body) => ({ kind: 'lambda', name, type, children: [body] });
const apply = (fn, arg) => ({ kind: 'apply', children: [fn, arg] });
const pair = (left, right) => ({ kind: 'pair', children: [left, right] });
const project = (index, arg) => ({ kind: 'project', index, children: [arg] });
const v = variable;
const argumentProof = () => apply(v('f'), v('c'));
const compoundContext = { f: arrow('C','A'), c: 'C', g: arrow('D','B'), d: 'D' };
const identity = name => lambda(name, 'A', v(name));

export const examples = [
  { title: '射影', context: { x: 'A', y: 'B' }, term: project(0, pair(v('x'), v('y'))) },
  { title: '代入', context: { y: 'A' }, term: apply(lambda('x', 'A', v('x')), v('y')) },
  { title: '複製', context: { y: 'A' }, term: apply(lambda('x', 'A', pair(v('x'), v('x'))), v('y')) },
  { title: '未使用の仮定', context: { y: 'B', z: 'A' }, term: apply(lambda('x', 'A', v('y')), v('z')) },
  { title: '捕獲回避', context: { y: 'A' }, term: apply(lambda('x', 'A', lambda('y', 'B', v('x'))), v('y')) },
  { title: '二つの順序', context: { z: 'A' }, term: apply(identity('x'), apply(identity('y'), v('z'))) },
  { title: '右を残す', group: '相殺', context: compoundContext,
    term: project(1, pair(argumentProof(), apply(v('g'), v('d')))) },
  { title: '使用なし', group: '代入', context: { ...compoundContext, y: 'B' },
    term: apply(lambda('x','A',v('y')), argumentProof()) },
  { title: '一か所へ', group: '代入', context: compoundContext, term: apply(identity('x'), argumentProof()) },
  { title: '二か所へ', group: '代入', context: compoundContext,
    term: apply(lambda('x','A',pair(v('x'),v('x'))), argumentProof()) },
  { title: '三か所へ', group: '代入', context: compoundContext,
    term: apply(lambda('x','A',pair(v('x'),pair(v('x'),v('x')))), argumentProof()) },
  { title: '箱をまたぐ参照', group: '代入', context: { y: 'A' },
    term: apply(lambda('x','A',lambda('y','A',pair(v('x'),v('y')))), v('y')) },
  { title: '複製と順序', group: '経路', context: { z: 'A' },
    term: apply(lambda('x','A',pair(v('x'),v('x'))), apply(identity('y'),v('z'))) }
];

export const children = node => node.children ?? [];
export const sameType = (left, right) => left === right ||
  Boolean(left?.kind && left.kind === right?.kind && sameType(left.left, right.left) && sameType(left.right, right.right));

export function typeOf(node, context) {
  const [left, right] = children(node);
  switch (node.kind) {
    case 'variable':
      if (Object.hasOwn(context, node.name)) return context[node.name];
      break;
    case 'lambda':
      return arrow(node.type, typeOf(left, { ...context, [node.name]: node.type }));
    case 'pair':
      return pairType(typeOf(left, context), typeOf(right, context));
    case 'apply': {
      const fn = typeOf(left, context);
      if (fn.kind === 'arrow' && sameType(fn.left, typeOf(right, context))) return fn.right;
      break;
    }
    case 'project': {
      const source = typeOf(left, context);
      if (source.kind === 'product' && [0, 1].includes(node.index)) return node.index === 0 ? source.left : source.right;
      break;
    }
  }
  throw new Error('型の合わない証明項です。');
}

export function walk(node, path = '', result = []) {
  result.push({ node, path });
  children(node).forEach((child, index) => walk(child, path + index, result));
  return result;
}

export const isRedex = node => (node.kind === 'apply' && node.children[0].kind === 'lambda') ||
  (node.kind === 'project' && node.children[0].kind === 'pair');
export const redexes = node => walk(node).filter(item => isRedex(item.node)).map(item => item.path);

function free(node) {
  if (node.kind === 'variable') return new Set([node.name]);
  const result = new Set(children(node).flatMap(child => [...free(child)]));
  if (node.kind === 'lambda') result.delete(node.name);
  return result;
}

export function identify(term) {
  let next = 0;
  function visit(node) {
    const id = next++;
    return { ...node, id, origin: id, children: children(node).map(visit) };
  }
  return visit(term);
}

export function reduce(term, path) {
  const redex = walk(term).find(item => item.path === path)?.node;
  if (!redex || !isRedex(redex)) throw new Error('簡約できる箇所を選んでください。');
  const nodes = walk(term);
  const names = new Set(nodes.map(({ node }) => node.name).filter(Boolean));
  let next = Math.max(term.nextId ?? 0, Math.max(...nodes.map(({ node }) => node.id)) + 1);
  const uses = [];
  const renames = [];
  const copies = [];
  const [left, argument] = redex.children;
  function substitute(node, name, parameter, copy) {
    if (node.kind === 'variable') {
      if (node.name !== name) return node;
      if (copy) {
        uses.push(node.id);
        const lineage = new Map();
        const tree = copyTree(parameter, lineage);
        copies.push({ use: node.id, root: tree.id, lineage });
        return tree;
      }
      return { ...node, name: parameter };
    }
    if (node.kind === 'lambda' && node.name === name) return node;
    if (copy && node.kind === 'lambda' && free(parameter).has(node.name) && free(node).has(name)) {
      let fresh = node.name + '1';
      while (names.has(fresh)) fresh += '1';
      names.add(fresh);
      renames.push({ id: node.id, oldName: node.name, name: fresh });
      node = { ...node, name: fresh, children: [substitute(node.children[0], node.name, fresh, false)] };
    }
    return { ...node, children: children(node).map(child => substitute(child, name, parameter, copy)) };
  }

  function copyTree(node, lineage) {
    const id = next++;
    lineage.set(node.id, id);
    return { ...node, id, children: children(node).map(child => copyTree(child, lineage)) };
  }

  const kept = redex.kind === 'project' ? left.children[redex.index] : argument;
  const replacement = redex.kind === 'project' ? kept : substitute(left.children[0], left.name, argument, true);
  function replace(node, remaining, value) {
    if (!remaining) return value;
    const index = Number(remaining[0]);
    return { ...node, children: node.children.map((child, i) =>
      i === index ? replace(child, remaining.slice(1), value) : child) };
  }
  const preview = redex.kind === 'apply'
    ? replace(term, path, { ...redex, children: [{ ...left, children: [replacement] }, argument] })
    : term;
  return { term: { ...replace(term, path, replacement), nextId: next }, preview, redex, kept, uses, renames, copies };
}

export function alphaKey(node, bindings = []) {
  const [left, right] = children(node);
  if (node.kind === 'variable') {
    const index = bindings.indexOf(node.name);
    return index < 0 ? ['free', node.name] : ['bound', index];
  }
  if (node.kind === 'lambda') return ['lambda', node.type, alphaKey(left, [node.name, ...bindings])];
  return [node.kind, node.index, alphaKey(left, bindings), right && alphaKey(right, bindings)];
}

export function typeTex(type) {
  if (typeof type === 'string') return type;
  return '(' + typeTex(type.left) + (type.kind === 'arrow' ? '\\to ' : '\\land ') + typeTex(type.right) + ')';
}
const nameTex = name => name.replace(/(\d+)$/, '_{$1}');

export function tex(node) {
  const [left, right] = children(node);
  switch (node.kind) {
    case 'variable': return nameTex(node.name);
    case 'lambda': return '\\lambda ' + nameTex(node.name) + ':' + typeTex(node.type) + '.\\,' + tex(left);
    case 'pair': return '\\langle ' + tex(left) + ',' + tex(right) + '\\rangle';
    case 'apply': return '(' + tex(left) + ')(' + tex(right) + ')';
    case 'project': return '\\pi_{' + (node.index + 1) + '}(' + tex(left) + ')';
  }
}
