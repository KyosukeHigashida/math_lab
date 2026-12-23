import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sum, evolve, experiment, resultOf, phasePoint } from './model.js'

const near = (x, y) => assert.ok(Math.abs(x - y) < 2e-11, `${x} != ${y}`)

// Enumerate both partners as (opinion, fixed or not), one table at a time.
function reference(start, locked, c, b, persistent) {
  const m = locked.length, free = 1 - sum(locked), ids = locked.map((_, i) => i)
  let q = start.map((x, i) => x - locked[i])
  const roles = () => [free - c - b, c, b].map(w => q.map(x => x * w / free))
  let r = roles()
  const out = [start]
  for (let n = 0; n < 4; n++) {
    if (!persistent) r = roles()
    const peers = q.concat(locked)
    r = r.map((group, t) => {
      const z = locked.map(() => 0)
      group.forEach((v, i) => peers.forEach((h, j) => peers.forEach((g, k) => {
        const x = j % m, y = k % m, win = x === y || i === x ? x : i === y ? y : -1
        let to = [i]
        if (t === 2 && (j >= m || k >= m)) to = ids.filter(d => d + m !== j && d + m !== k)
        else if (win >= 0) to = t === 1 ? ids.filter(d => d !== win) : [win]
        if (!to.length) to = [i]
        to.forEach(d => z[d] += v * h * g / to.length)
      })))
      return z
    })
    q = ids.map(i => sum(r.map(row => row[i])))
    out.push(q.map((v, i) => locked[i] + v))
  }
  return out
}

test('the recurrence equals the sum over all tables of three', () => {
  for (let m = 2; m <= 5; m++) for (let k = 0; k < 24; k++) for (const persistent of [true, false]) {
    const w = Array.from({ length: m }, (_, i) => 1 + (k + 9) * (i + 11) % 31), p = w.map(v => v / sum(w))
    const a = p.map((v, i) => v * ((k + i) % 4) / 4), free = 1 - sum(a)
    const c = free * (k % 11) / 10, b = (free - c) * (k % 7) / 6
    const rows = evolve(p, a, c, b, persistent, 80)
    reference(p, a, c, b, persistent).forEach((row, n) => row.forEach((v, i) => near(v, rows[n][i])))
    for (const row of rows) { near(sum(row), 1); row.forEach((v, i) => assert.ok(v >= a[i] - 1e-12)) }
  }
})

test('two opinions without fixed voters follow the stated cubic', () => {
  for (let i = 0; i <= 100; i++) {
    const p = i / 100, c = 1 - p
    near(evolve([p, 1 - p], [0, 0], c, 0)[1][0], (1 - 2 * c) * (3 * p * p - 2 * p ** 3) + c)
  }
})

test('the smallest voice wins at first and loses when balancers reach 30 percent', () => {
  const finish = experiment([.12, .45, .43], [.12, 0, 0], false, 40)
  assert.equal(resultOf(finish(.07, .16)).index, 0)
  assert.equal(resultOf(finish(.07, .30)).index, 1)
  assert.equal(resultOf([.5, .5]).index, -1)
})

test('contrarians can make the lead alternate', () => {
  const rows = evolve([.67, .33], [0, 0], .94, 0, false, 20)
  assert.notEqual(resultOf(rows[19]).index, resultOf(rows[20]).index)
})

test('the ring stays inside the population', () => {
  for (const f of [0, 1, 777, 880, 1000]) for (let x = -200; x <= 1200; x += 37) for (let y = -200; y <= 1200; y += 41) {
    const { c, b } = phasePoint(x, y, f)
    assert.ok(c >= 0 && b >= 0 && c + b <= f)
    if (x >= 0 && y >= 0 && x + y <= f) assert.deepEqual({ c, b }, { c: x, b: y })
  }
})
