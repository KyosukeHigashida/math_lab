import { test } from 'node:test'
import assert from 'node:assert/strict'
import { quickestCrossing, edgeRoute, tieDistance } from './model.js'

const near = (x, y, e = 1e-6) => assert.ok(Math.abs(x - y) < e, `${x} != ${y}`)

test('the quickest crossing obeys the law of refraction', () => {
  for (const n of [1.3, 1.6, 2]) for (const xb of [40, 200, 500]) {
    const { opt, cost, direct } = quickestCrossing({ xa: 0, ha: -120, xb, hb: 90, na: 1, nb: n, lo: -600, hi: 900 })
    near(opt / Math.hypot(opt, 120), n * (xb - opt) / Math.hypot(xb - opt, 90), 1e-5)
    assert.ok(cost(opt) < cost(direct))
    for (let x = -600; x <= 900; x += 7) assert.ok(cost(x) >= cost(opt) - 1e-9)
    // The quickest path is longer than the straight one.
    assert.ok(Math.hypot(opt, 120) + Math.hypot(xb - opt, 90) > Math.hypot(xb, 210))
  }
})

test('equal speeds leave the straight path quickest', () => {
  const { opt, direct } = quickestCrossing({ xa: 0, ha: -120, xb: 300, hb: 80, na: 1, nb: 1, lo: -99, hi: 999 })
  assert.equal(opt, direct)
})

test('the path along the seam ties with the straight path at the stated distance', () => {
  for (const n of [1.3, 1.6, 2]) for (const h of [20, 75]) {
    const gap = L => {
      const { x, y } = edgeRoute({ xa: 0, ha: h, xb: L, hb: h, n, lo: -1e4, hi: 1e4 })
      return n * (Math.hypot(x, h) + Math.hypot(L - y, h)) + (y - x) - n * L
    }
    const L = tieDistance(h, n)
    near(gap(L), 0)
    assert.ok(gap(L * .98) > 0 && gap(L * 1.02) < 0)
    assert.ok(L > 2 * h / Math.sqrt(n * n - 1))
  }
})
