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
import { winterPlan, heat, parseForecast, forecastURL, exampleWeather } from './winter.mjs'
test('A fixed hour gains 20 minutes even with taller buildings', () => {
  for (const extra of [0, 2]) {
    const query = { ...q, start: 795, duration: 60, extra }
    const p = run(query)
    for (let g = 1; g <= 25; g++) {
      const { move, base } = winterPlan(cedar, p, query, g)
      assert.equal(base, 38)
      assert.equal(move?.n ?? base, Math.max(38, 60 - g))
      if (g === 2)
        assert.deepEqual(
          [move.a.name, move.t, move.arrive, move.b.name],
          ['Chai corner', 825, 827, 'Reading lawn'],
        )
      if (g >= 22) assert.equal(move, null)
    }
  }
})
test('Cedar allows partial windows and refuses a restricted stop', () => {
  const s = structuredClone(sample)
  s.seats[3].close = 825
  s.seats[1].open = 827
  const query = { ...q, start: 795, duration: 60 }
  const get = () => winterPlan(cedar, plan(cedar, s, query), query, 2)
  assert.equal(get().move.n, 58)
  s.seats[1].member = true
  assert.ok((get().move?.n ?? 0) < 58)
})
test('Simulated fog delays the break and preserves geometry', () => {
  const p = run(),
    w = winterPlan(cedar, p, q, 2, exampleWeather())
  assert.equal(w.base, 15)
  assert.equal(w.move, null)
  assert.equal(w.later.t, 660)
  assert.equal(p.best.minutes, 18)
  assert.equal(winterPlan(cedar, p, q, 0).move, null)
})
test('Incomplete forecasts fail closed and cloud cutoff is explicit', () => {
  const hourly = { time: Array.from({ length: 24 }, (_, i) => q.date + 'T' + clock(i * 60)) }
  const url = new URL(forecastURL(q.coords, q.date))
  for (const k of url.searchParams.get('hourly').split(',')) hourly[k] = Array(24).fill(0)
  hourly.visibility.fill(2000)
  hourly.cloud_cover[1] = 65
  hourly.weather_code[2] = 45
  assert.deepEqual(
    parseForecast({ hourly }, q.date)
      .slice(0, 3)
      .map((w) => w.reason),
    ['Favourable', 'Cloudy', 'Fog'],
  )
  hourly.visibility[2] = null
  assert.throws(() => parseForecast({ hourly }, q.date))
})
test('Campus coordinate validation and heat grid', () => {
  assert.throws(() => validate({ ...sample, coords: [null, 78] }))
  assert.deepEqual(validate({ ...sample, coords: [26, 82] }).coords, [26, 82])
  assert.equal(heat(sample, q).match(/<path/g).length, 4)
})
import { clock } from './model.mjs'
