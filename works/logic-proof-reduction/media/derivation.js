import { arrow, pairType, sameType, isRedex } from '../model.js';

const rules = { variable:'assumption', pair:'andI', lambda:'arrowI', apply:'arrowE' };
export const ruleLabels = {
  andI:'\\land I', andL:'\\land E_1', andR:'\\land E_2', arrowI:'\\to I', arrowE:'\\to E'
};

export function derivation(term, context) {
  const given = Object.entries(context).map(([name,type], i) =>
    ({ name, type, id: 'g:' + name, mark: String.fromCharCode(97+i) }));
  const environment = new Map(given.map(item => [item.name, item]));
  function convert(node, env, path) {
    const discharge = node.kind === 'lambda'
      ? { id: 'b:' + node.id, type: node.type, mark: String(node.id+1) } : null;
    const inner = discharge ? new Map([...env,[node.name,discharge]]) : env;
    const premises = (node.children ?? []).map((child,i) => convert(child, inner, path+i));
    const [a,b] = premises;
    const reference = node.kind === 'variable' ? env.get(node.name) : null;
    const rule = rules[node.kind] ?? (node.index ? 'andR' : 'andL');
    let type;
    switch (rule) {
      case 'assumption': type = reference?.type; break;
      case 'andI': type = pairType(a.type,b.type); break;
      case 'arrowI': type = arrow(discharge.type,a.type); break;
      case 'arrowE': type = a.type.right; break;
      case 'andL': type = a.type.left; break;
      case 'andR': type = a.type.right; break;
    }
    return { id: node.id, origin: node.origin, path, rule, type, reference, discharge,
      premises, reducible: isRedex(node) };
  }
  return { given, proof: convert(term,environment,'') };
}

export function validDerivation({ given, proof }) {
  const active = new Map(given.map(({id,type}) => [id,type]));
  const nodes = new Set();
  const bindings = new Set(active.keys());
  function verify(node, scope) {
    if (nodes.has(node.id) || !node.type) return false;
    nodes.add(node.id);
    const [a,b] = node.premises;
    switch (node.rule) {
      case 'assumption':
        return !a && !node.discharge && node.reference && sameType(scope.get(node.reference.id),node.type);
      case 'andI':
        return node.premises.length === 2 && sameType(node.type,pairType(a.type,b.type)) && verify(a,scope) && verify(b,scope);
      case 'andL':
      case 'andR':
        return node.premises.length === 1 && a.type.kind === 'product' &&
          sameType(node.type,node.rule === 'andL' ? a.type.left : a.type.right) && verify(a,scope);
      case 'arrowE':
        return node.premises.length === 2 && a.type.kind === 'arrow' &&
          sameType(a.type.left,b.type) && sameType(a.type.right,node.type) && verify(a,scope) && verify(b,scope);
      case 'arrowI': {
        const binding = node.discharge;
        if (!binding || bindings.has(binding.id) || node.premises.length !== 1 ||
            !sameType(node.type,arrow(binding.type,a.type))) return false;
        bindings.add(binding.id);
        return verify(a,new Map([...scope,[binding.id,binding.type]]));
      }
      default: return false;
    }
  }
  return verify(proof,active);
}

export function proofNodes(proof) {
  return [proof,...proof.premises.flatMap(proofNodes)];
}

export function proposition(type, minimum = 0) {
  if (typeof type === 'string') return type;
  const precedence = type.kind === 'arrow' ? 1 : 2;
  const body = proposition(type.left,2) + (precedence===1 ? '\\to ' : '\\land ') +
    proposition(type.right,precedence===1 ? 1 : 3);
  return precedence < minimum ? '('+body+')' : body;
}

export const formulaTex = node => proposition(node.type) +
  (node.reference ? '{}^{\\scriptstyle '+node.reference.mark+'}' : '');
export const binderTex = binding => '['+proposition(binding.type)+']^{\\scriptstyle '+binding.mark+'}';
