import { decide, blocked, sun, inside } from './model.mjs'
export const fields = [
  'temperature_2m',
  'apparent_temperature',
  'wind_speed_10m',
  'cloud_cover',
  'weather_code',
  'visibility',
]
export function forecastURL(coords, date) {
  return (
    'https://api.open-meteo.com/v1/forecast?' +
    new URLSearchParams({
      latitude: coords[0],
      longitude: coords[1],
      hourly: fields.join(','),
      timezone: 'Asia/Kolkata',
      start_date: date,
      end_date: date,
    })
  )
}
export function parseForecast({ hourly: h }, date) {
  return Array.from({ length: 24 }, (_, hour) => {
    const i = h.time.indexOf(date + 'T' + String(hour).padStart(2, '0') + ':00')
    const v = fields.map((f) => h[f]?.[i])
    if (i < 0 || !v.every(Number.isFinite)) throw Error('Incomplete forecast')
    const [temp, feels, wind, cloud, code, visibility] = v
    const reason =
      code === 45 || code === 48
        ? 'Fog'
        : visibility < 1000
          ? 'Low visibility'
          : code >= 51
            ? 'Precipitation'
            : cloud >= 65
              ? 'Cloudy'
              : 'Favourable'
    return { temp, feels, wind, cloud, visibility, reason }
  })
}
export function exampleWeather() {
  return Array.from({ length: 24 }, (_, i) =>
    i < 11
      ? { temp: 10, feels: 7, wind: 14, visibility: 400, cloud: 85, reason: 'Fog' }
      : { temp: 16, feels: 15, wind: 6, visibility: 7000, cloud: 20, reason: 'Favourable' },
  )
}
// A favourable hour is a filter, not a probability of sunshine.
export function winterPlan(cedar, p, q, gap, weather) {
  const { start, duration: d } = q
  const rows = p.rows.map((r) => {
    const totals = [0]
    r.blocks.forEach((b, i) =>
      totals.push(
        totals[i] +
          Number(!b && (!weather || weather[Math.floor((i + 480) / 60)].reason === 'Favourable')),
      ),
    )
    return { r, score: (a, b) => totals[b - 480] - totals[a - 480] }
  })
  const end = start + d
  let single = null,
    move = null,
    later = null
  for (const { r, score } of rows) {
    const n = score(start, end)
    if (r.access.allowed && (!single || n > single.n || (n === single.n && r === p.best)))
      single = { r, n }
  }
  const base = single?.n || 0
  if (gap >= 1 && Number.isInteger(gap) && base < d - gap) {
    const options = []
    for (let t = start + 10; t + gap <= end - 10; t++)
      for (const a of rows)
        for (const b of rows) {
          if (a === b) continue
          const n = a.score(start, t) + b.score(t + gap, end)
          if (n > base) options.push({ a: a.r, b: b.r, t, arrive: t + gap, n })
        }
    options.sort(
      (a, b) =>
        b.n - a.n ||
        Math.abs(a.t - start - d / 2) - Math.abs(b.t - start - d / 2) ||
        Math.hypot(a.a.x - a.b.x, a.a.y - a.b.y) - Math.hypot(b.a.x - b.b.x, b.a.y - b.b.y) ||
        a.a.i - b.a.i,
    )
    const cache = new Map()
    function ok(r, s, e) {
      const key = [r.i, s, e].join('/')
      if (!cache.has(key))
        cache.set(key, decide(cedar, r, { ...q, start: s, duration: e - s }).allowed)
      return cache.get(key)
    }
    move = options.find((o) => ok(o.a, start, o.t) && ok(o.b, o.arrive, end)) || null
  }
  for (let t = start + 5; t + d <= 1020 && later?.n !== d; t += 5)
    for (const { r, score } of rows) {
      const n = score(t, t + d)
      if (n > (later?.n ?? base) && decide(cedar, r, { ...q, start: t }).allowed)
        later = { r, n, t }
    }
  return { single, move, later, base }
}
export function heat(site, q) {
  const lights = Array.from({ length: q.duration }, (_, i) => sun(q.date, q.start + i, q.coords))
  let paths = ['', '', '', '']
  for (let x = 2; x < 120; x += 4)
    for (let y = 2; y < 76; y += 4) {
      const pt = { x, y }
      if (site.buildings.some((b) => inside(pt, b))) continue
      const n = lights.filter((l) => !blocked(pt, site.buildings, l, q.extra)).length
      paths[n === 0 ? 0 : n === lights.length ? 3 : n < lights.length / 2 ? 1 : 2] +=
        'M' + (x - 2) * 10 + ' ' + (y - 2) * 10 + 'h40v40h-40Z'
    }
  return paths
    .map(
      (path, i) =>
        '<path d="' +
        path +
        '" fill="' +
        ['#364861', '#9caaaa', '#f3cf6b', '#ffa810'][i] +
        '" opacity=".8"/>',
    )
    .join('')
}
