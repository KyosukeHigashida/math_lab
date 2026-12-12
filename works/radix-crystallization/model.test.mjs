import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crystallize, maxParticles } from './model.js';
import { dimensions, layout } from './media/layout.js';
import { dispersed, planMotion } from './media/motion.js';

test('all supported counts and bases preserve a partition and give the independent digit string', () => {
  for (let base = 2; base <= 10; base++) {
    for (let count = 0; count <= maxParticles; count++) {
      const model = crystallize(count, base);
      assert.equal(model.digits, count.toString(base));
      const seen = new Set();
      function check(node) {
        if (node.level === 0) {
          assert.equal(node.children.length, 0);
          assert(!seen.has(node.id));
          seen.add(node.id);
          return 1;
        }
        assert.equal(node.children.length, base);
        return node.children.reduce((sum, child) => {
          assert.equal(child.level, node.level - 1);
          return sum + check(child);
        }, 0);
      }
      let sum = 0;
      let input = count;
      for (const stage of model.stages) {
        const r = stage.remainder.length;
        assert.equal(stage.quantity, input);
        assert(r < base);
        assert.equal(stage.quotient * base + r, input);
        assert.equal(stage.groups.length, stage.quotient);
        for (const unit of stage.remainder) {
          assert.equal(check(unit), stage.weight);
          sum += stage.weight;
        }
        input = stage.quotient;
      }
      assert.equal(input, 0);
      assert.equal(sum, count);
      assert.equal(seen.size, count);
      assert(model.particles.every(node => seen.has(node.id)));
    }
  }
});

test('two different bases keep atom IDs, including on the zero-column cases', () => {
  for (const [count, base, digits] of [[23,3,'212'],[23,2,'10111'],[123,10,'123'],[107,10,'107'],
    [1000,10,'1000'],[81,3,'10000'],[0,2,'0'],[1,5,'1'],[9,10,'9']]) {
    const result = crystallize(count, base);
    assert.equal(result.digits, digits);
    assert.deepEqual(result.particles.map(p => p.id), crystallize(count, 7).particles.map(p => p.id));
    assert.equal(result.columns.length, digits.length);
  }
  for (const args of [[-1,2],[1201,2],[1.5,3],[23,1],[23,11],[23,2.5]]) {
    assert.throws(() => crystallize(...args), RangeError);
  }
});

test('upper units carry earlier boundary and leaf offsets as one body', () => {
  const size = dimensions.wide;
  const forest = crystallize(23, 3);
  const plan = planMotion(forest, size, dispersed(forest, size));
  const settled = plan.checkpoints[0];
  const parent = forest.stages[0].groups[0];
  const atom = parent.children[0];
  const points = t => {
    const { frame } = plan.at(t);
    const child = frame.get(atom.id), group = frame.get(parent.id);
    return { x: child.x - group.x, y: child.y - group.y };
  };
  const initial = points(settled);
  for (let offset = 0; offset < 1550; offset += 21) {
    const moved = points(settled + offset);
    assert(Math.abs(initial.x - moved.x) < 1e-8);
    assert(Math.abs(initial.y - moved.y) < 1e-8);
  }
});

test('changing the base during motion starts from the displayed positions, then preserves each atom', () => {
  const size = dimensions.narrow;
  const ternary = crystallize(23, 3);
  const moving = planMotion(ternary, size, dispersed(ternary, size)).at(2490).frame;
  const binary = crystallize(23, 2);
  const plan = planMotion(binary, size, moving, { restart: true });
  for (const particle of binary.particles) assert.deepEqual(plan.at(0).frame.get(particle.id), moving.get(particle.id));
  const end = plan.at(plan.end);
  assert.equal(end.kind, 'read');
  assert.equal([...end.frame.values()].filter(p => !p.node.level && p.alpha === 1).length, 23);
  assert.equal(plan.layout.columns.map(column => column.digit).join(''), '10111');
});

test('shelves reserve ordered zero columns and keep dense and deep groups inside the field', () => {
  for (const count of [0,1,23,123,511,728,999,1000,1023,1200]) {
    for (let base = 2; base <= 10; base++) {
      for (const size of Object.values(dimensions)) {
        const forest = crystallize(count, base);
        const geometry = layout(forest, size);
        let right = 0;
        for (const column of geometry.columns) {
          assert(column.x - column.width / 2 >= right - .0001);
          right = column.x + column.width / 2;
          assert(right <= size.width);
          const shape = geometry.shapes[column.level];
          for (const unit of column.positions) {
            assert(unit.y - shape.height * geometry.scale / 2 >= 0);
            assert(unit.y + shape.height * geometry.scale / 2 <= column.y + .0001);
          }
        }
      }
    }
  }
});
