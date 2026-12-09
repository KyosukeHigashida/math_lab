import assert from 'node:assert/strict';
import test from 'node:test';
import { compose, equal, format, forward, hole, parse, tasks, validate } from './model.js';

let lastId = 0;
const allocate = () => lastId++;
function prove(rule, goal, inputs, extra) {
  const node = compose(rule, goal, extra, true, allocate);
  for (const [i, make] of inputs.entries()) {
    const port = node.children[i];
    const assumption = port.opened && { formula: port.opened.formula, rule: 'assumption', assumption: port.opened.id, children: [] };
    port.proof = typeof make === 'function' ? make(port.proof.formula, assumption) : make;
  }
  return node;
}
const intro = (goal, body) => prove('arrowI', goal, [body]);
const proj = (side, source) => forward(side ? 'andR' : 'andL', [source], null, false, allocate);
const app = (fn, value) => forward('arrowE', [fn, value], null, false, allocate);
const pair = (x, y) => forward('andI', [x, y], null, false, allocate);

test('11課題の導出を検査する', () => {
  const proofs = [
    intro(tasks[0], (_, a) => a),
    intro(tasks[1], (_, ab) => proj(0, ab)),
    intro(tasks[2], (_, ab) => pair(proj(1, ab), proj(0, ab))),
    intro(tasks[3], (inner, a) => intro(inner, () => a)),
    intro(tasks[4], (inner, ab) => intro(inner, (nested, bc) => intro(nested, (_, a) => app(bc, app(ab, a))))),
    intro(tasks[5], (goal, ab) => prove('orE', goal, [ab,
      (_, a) => prove('orR', goal, [a]), (_, b) => prove('orL', goal, [b])], ab.formula)),
    intro(tasks[6], (goal, abc) => {
      const a = proj(0, abc);
      const bc = proj(1, abc);
      return prove('orE', goal, [bc,
        (_, b) => prove('orL', goal, [pair(a, b)]), (_, c) => prove('orR', goal, [pair(a, c)])], bc.formula);
    }),
    intro(tasks[7], (inner, abc) => intro(inner, (nested, a) => intro(nested, (_, b) => app(abc, pair(a, b))))),
    intro(tasks[8], (inner, ab) => intro(inner, (nested, notB) => intro(nested, (_, a) => app(notB, app(ab, a))))),
    intro(tasks[9], (inner, a) => intro(inner, (_, notA) => app(notA, a))),
    intro(tasks[10], (goal, nnA) => prove('dne', goal, [nnA]))
  ];
  proofs.forEach((proof, i) => assert(validate(proof, tasks[i], [], i === 10), '課題 ' + (i + 1)));
  assert(!validate(proofs[10], tasks[10]));
  for (const formula of tasks) assert(equal(parse(format(formula)), formula));
});

test('自由仮定・内部スコープ・穴・循環・構文不一致', () => {
  const a = parse('A');
  const b = parse('B');
  const ax = { formula: a, rule: 'assumption', assumption: 1, children: [] };
  assert(!validate(ax, a, [{ id: 2, formula: a }]));
  assert(validate(ax, a, [{ id: 1, formula: a }, { id: 2, formula: a }]));
  assert(!validate(ax, b, [{ id: 1, formula: a }]));
  assert(!validate(hole(a), a));
  assert(validate(hole(a), a, [], false, false));
  const cyclic = compose('bottom', parse('⊥'), null, false, allocate);
  cyclic.children[0].proof = cyclic;
  assert(!validate(cyclic, cyclic.formula));
  assert(validate(prove('top', parse('⊤'), []), parse('⊤')));
  const contradiction = { formula: parse('⊥'), rule: 'assumption', assumption: 5, children: [] };
  assert(validate(prove('bottom', a, [contradiction]), a, [{ id: 5, formula: contradiction.formula }]));
  const or = parse('A∨B');
  const disjunction = { formula: or, rule: 'assumption', assumption: 6, children: [] };
  const mismatch = prove('orE', a, [disjunction, (_, local) => local, (_, local) => local], or);
  assert(!validate(mismatch, a, [{ id: 6, formula: or }]));
});
