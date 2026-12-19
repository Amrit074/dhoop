import test from 'node:test'
import assert from 'node:assert/strict'
import cedar from '@cedar-policy/cedar-wasm/nodejs'
import { sample, plan, cities, decide, sun, blocked, validate } from './model.mjs'
import { map } from './map.mjs'
const q = {
  date: '2026-12-20',
  coords: cities['New Delhi'],
  start: 630,
  duration: 45,
  resident: false,
  stepFree: true,
  extra: 0,
}
const run = (options = {}, site = sample) => plan(cedar, site, { ...q, ...options })
test('Delhi winter solar noon and morning orientation', () => {
  const l = sun(q.date, 740, q.coords)
  assert.ok(l.elevation > 37 && l.elevation < 39 && Math.abs(l.dx) < 0.03 && l.dy < 0)
  assert.ok(sun(q.date, 570, q.coords).dx < 0)
  assert.ok(sun(q.date, 890, q.coords).dx > 0)
})
test('parallel rays, tangent, night and points behind a wall', () => {
  const buildings = [{ name: 'test', x: 2, y: 3, w: 1, d: 3, h: 2 }]
  const light = { dx: 0, dy: -1, elevation: 45 }
  assert.equal(blocked({ x: 2, y: 1 }, buildings, light), 'test')
  for (const [x, y] of [
    [1, 2],
    [2, 0],
    [3, 7],
  ])
    assert.equal(blocked({ x, y }, buildings, light), null)
  assert.equal(blocked({ x: 3, y: 0 }, buildings, light, 1), 'test')
  assert.equal(blocked({ x: 3, y: 7 }, [], { elevation: 0 }), 'Horizon')
})
test('Cedar denies stairs, residence and opening violations separately', () => {
  const p = run()
  assert.deepEqual(
    p.rows.map((r) => r.access.rules),
    [['stairs'], ['campus'], ['residents'], ['campus'], ['hours']],
  )
  assert.equal(p.best.name, 'Chai corner')
  assert.equal(p.best.minutes, 18)
  assert.deepEqual(p.later, { name: 'Chai corner', start: 660 })
})
test('a full break ending at close is allowed, a minute later is forbidden', () => {
  const s = sample.seats[3]
  assert.equal(decide(cedar, s, { ...q, start: s.close - q.duration }).allowed, true)
  assert.equal(decide(cedar, s, { ...q, start: s.close - q.duration + 1 }).allowed, false)
})
test('resident tie is broken by extra continuous sunlight', () => {
  assert.equal(run({ resident: true, stepFree: false }).best.name, 'Hostel garden')
  assert.equal(run({ stepFree: false }).best.name, 'Library steps')
})
test('first full alternative is robust to +2 m', () => {
  for (const extra of [0, 2]) assert.equal(run({ start: 660, extra }).best.minutes, 45)
  for (let start = 630; start < 660; start += 5) assert.equal(run({ start }).best.full, false)
})
test('editing block height changes the winner', () => {
  const s = structuredClone(sample)
  s.buildings[4].h = 6
  assert.equal(run({ start: 660 }, s).best.name, 'Reading lawn')
})
test('empty or forbidden maps yield no false positive', () => {
  for (const seats of [[], [sample.seats[2]]]) {
    const p = run({}, { buildings: [], seats })
    assert.equal(p.best, null)
    assert.equal(p.later, null)
  }
})
test('map validation rejects invalid dimensions, hours and obstructed seats', () => {
  assert.equal(validate(sample), sample)
  for (const fields of [{ x: 45, y: 65 }, { open: 600, close: 400 }, { member: 'no' }, { x: 121 }])
    assert.throws(() => validate({ ...sample, seats: [{ ...sample.seats[0], ...fields }] }))
  assert.throws(() => validate({ ...sample, buildings: [{ ...sample.buildings[0], h: -1 }] }))
})
test('imported names are escaped in exported maps', () => {
  const s = structuredClone(sample)
  s.seats[0].name = '<script>alert(1)</script>'
  const svg = map(s, run({}, s), q)
  assert.ok(!svg.includes('<script>') && svg.includes('&lt;script&gt;'))
})
test('increasing all heights never creates new minutes of sun', () => {
  for (const coords of Object.values(cities)) {
    const a = run({ coords }),
      b = run({ coords, extra: 2 })
    for (const r of a.rows)
      r.blocks.forEach((v, i) => {
        if (v) assert.ok(b.rows[r.i].blocks[i])
      })
  }
})
