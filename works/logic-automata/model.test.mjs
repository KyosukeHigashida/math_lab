import { test } from 'node:test'
import assert from 'node:assert/strict'
import { N, bool, physicalModel, graphs, calcGraph, readTrain, waterLogic, waterStep, carries } from './model.js'

const bits = [0, 1]
const expected = (g, a, b) => g === 'AND' ? a & b : g === 'OR' ? a | b : g === 'NOT' ? 1 - a : 1 - (a & b)

test('series and parallel paths realise the four gates', () => {
  for (const g of ['AND', 'OR', 'NOT', 'NAND']) for (const a of bits) for (const b of bits) {
    assert.equal(bool(g, a, b), expected(g, a, b))
    const { out, paths } = physicalModel(g, a, b)
    assert.equal(out, expected(g, a, b))
    for (const p of paths) {
      assert.equal(p.complete, p.valves.every(v => v.on))
      for (const s of p.segments) assert.ok(!s.flow || s.supply && s.outlet && s.wet)
      for (const v of p.valves) assert.ok(v.on || !v.wet && !v.flow)
    }
  }
})

test('every circuit in the NAND workshop computes its function', () => {
  for (const a of bits) for (const b of bits) for (const c of bits) for (const [name, g] of Object.entries(graphs)) {
    const { v } = calcGraph(name, a, b, c), out = Object.fromEntries(g.outputs.map(([k, node]) => [k, v[node]]))
    if (name === '半加算器') assert.equal(a + b, 2 * out.C + out.S)
    else if (name === '全加算器') assert.equal(a + b + c, 2 * out.C + out.S)
    else assert.equal(out.Y, name === 'XOR' ? a ^ b : expected(name, a, b))
  }
  assert.deepEqual([N(0, 0), N(0, 1), N(1, 0), N(1, 1)], [1, 1, 1, 0])
})

test('water settles on the sum from every previous position of the slides', () => {
  const pattern = n => [n >> 1 & 1, n & 1, n >> 2 & 1]
  for (const full of [false, true]) for (let from = 0; from < (full ? 8 : 4); from++) for (let to = 0; to < (full ? 8 : 4); to++) {
    const p = [0, 0, 0, 0], [a, b, c] = pattern(to)
    waterStep(pattern(from), p, full, 2)
    let v
    for (let i = 0; i < 100; i++) {
      v = waterStep([a, b, c], p, full, .02)
      for (const r of v.rows) assert.ok(!(r.inner && r.outer) && r.inner + r.outer <= r.head + 1e-8)
    }
    assert.ok(v.settled)
    assert.equal(2 * v.carry + v.sum, a + b + c)
    if (full) assert.ok(!(v.one.outer && v.two.outer))
  }
})

test('the hint counts the carries of the four stages', () => {
  for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) {
    let c = 0, n = 0, sum = 0
    for (let j = 0; j < 4; j++) {
      const v = waterLogic([a >> j & 1, b >> j & 1, c], [b >> j & 1, a >> j & 1, 0, 0].map((x, k) => k < 2 ? x : k === 2 ? c : (a ^ b) >> j & 1), true)
      assert.ok(v.settled)
      sum += v.sum << j
      n += c = v.carry
    }
    assert.equal(sum + 16 * c, a + b)
    assert.equal(carries(a, b), n)
  }
})

test('the chained flow is A, then A and B, then C behind the second valve', () => {
  for (const inverse of [false, true]) for (let m = 0; m < 8; m++) {
    const [a, b, c] = [m & 1, m >> 1 & 1, m >> 2 & 1]
    const { flow } = readTrain({ inverse, feeds: [a, b, c], pressure: [a, a & b] })
    assert.deepEqual(flow, [a, a & b, c & (a & b ^ Number(inverse))])
  }
})
