// Coordinates in metres, with x pointing east and y south. Times in IST minutes.
export const cities = {
  'New Delhi': [28.614, 77.209],
  Jaipur: [26.91, 75.79],
  Chandigarh: [30.73, 76.78],
  Lucknow: [26.85, 80.95],
  Srinagar: [34.08, 74.8],
  Patna: [25.59, 85.14],
  Kolkata: [22.57, 88.36],
  Guwahati: [26.14, 91.74],
  Pune: [18.52, 73.86],
  Mumbai: [19.08, 72.88],
  Bengaluru: [12.97, 77.59],
  Hyderabad: [17.39, 78.49],
  Chennai: [13.08, 80.27],
}
export const sample = {
  buildings: [
    { x: 5, y: 6, w: 34, d: 15, h: 13, name: 'Library' },
    { x: 51, y: 5, w: 21, d: 14, h: 10, name: 'Studio' },
    { x: 94, y: 8, w: 20, d: 30, h: 16, name: 'Hostel' },
    { x: 7, y: 46, w: 22, d: 24, h: 12, name: 'Café' },
    { x: 45, y: 56, w: 35, d: 15, h: 19, name: 'Science block' },
    { x: 97, y: 59, w: 19, d: 13, h: 10, name: 'Hall' },
  ],
  seats: [
    { name: 'Library steps', x: 27, y: 28, member: false, step: false, open: 480, close: 1020 },
    { name: 'Reading lawn', x: 53, y: 36, member: false, step: true, open: 480, close: 1020 },
    { name: 'Hostel garden', x: 82, y: 23, member: true, step: true, open: 540, close: 990 },
    { name: 'Chai corner', x: 37, y: 52, member: false, step: true, open: 480, close: 960 },
    { name: 'East court', x: 91, y: 48, member: false, step: true, open: 720, close: 1020 },
  ],
}
const rad = Math.PI / 180
const { sin, cos } = Math
// NOAA fractional-year approximation. Return horizontal shadow per metre of height.
export function sun(date, minute, [lat, lon]) {
  const year = Number(date.slice(0, 4)),
    first = Date.UTC(year, 0, 1)
  const g =
    (2 * Math.PI * ((Date.parse(date) - first) / 86400000 + minute / 1440 - 0.5)) /
    ((Date.UTC(year + 1, 0, 1) - first) / 86400000)
  const eq =
    229.18 *
    (0.000075 +
      0.001868 * cos(g) -
      0.032077 * sin(g) -
      0.014615 * cos(2 * g) -
      0.040849 * sin(2 * g))
  const dec =
    0.006918 -
    0.399912 * cos(g) +
    0.070257 * sin(g) -
    0.006758 * cos(2 * g) +
    0.000907 * sin(2 * g) -
    0.002697 * cos(3 * g) +
    0.00148 * sin(3 * g)
  const ha = ((minute + eq + 4 * lon - 330) / 4 - 180) * rad,
    phi = lat * rad
  const up = sin(phi) * sin(dec) + cos(phi) * cos(dec) * cos(ha)
  return {
    elevation: Math.asin(up) / rad,
    dx: (cos(dec) * sin(ha)) / up,
    dy: (cos(phi) * sin(dec) - sin(phi) * cos(dec) * cos(ha)) / up,
  }
}
// Clip the segment from seat toward sun at roof height against each footprint.
// The earliest hit along the segment blocks direct light.
export function blocked(seat, buildings, light, extra = 0) {
  if (light.elevation <= 0) return 'Horizon'
  for (const b of buildings) {
    let near = 0,
      far = b.h + extra
    for (const [p, lo, hi, v] of [
      [seat.x, b.x, b.x + b.w, -light.dx],
      [seat.y, b.y, b.y + b.d, -light.dy],
    ]) {
      if (Math.abs(v) < 1e-10) {
        if (p < lo || p > hi) far = -1
        continue
      }
      const a = (lo - p) / v,
        c = (hi - p) / v
      near = Math.max(near, Math.min(a, c))
      far = Math.min(far, Math.max(a, c))
    }
    if (near <= far) return b.name
  }
  return null
}
export const policies = {
  campus: 'permit(principal, action == Action::"sit", resource);',
  residents: 'forbid(principal, action, resource) when { resource.member && !principal.resident };',
  stairs: 'forbid(principal, action, resource) when { context.stepFree && !resource.step };',
  hours:
    'forbid(principal, action, resource) when { context.start < resource.open || context.end > resource.close };',
}
export const why = {
  residents: 'Residents only',
  stairs: 'Requires stairs',
  hours: 'Outside hours',
  campus: 'Access allowed',
}
export function decide(cedar, seat, { resident, stepFree, start, duration }) {
  const principal = { type: 'Person', id: 'planner' },
    resource = { type: 'Seat', id: 'seat' }
  const { member, step, open, close } = seat
  const result = cedar.isAuthorized({
    principal,
    action: { type: 'Action', id: 'sit' },
    resource,
    context: { stepFree, start, end: start + duration },
    policies: { staticPolicies: policies },
    entities: [
      { uid: principal, attrs: { resident }, parents: [] },
      { uid: resource, attrs: { member, step, open, close }, parents: [] },
    ],
  })
  if (result.type !== 'success' || result.response.diagnostics.errors.length)
    throw new Error('Cedar could not evaluate the plan. ' + JSON.stringify(result))
  const { decision, diagnostics } = result.response
  return { allowed: decision === 'allow', decision, rules: [...diagnostics.reason].sort() }
}
export function plan(cedar, site, q) {
  const light = Array.from({ length: 1021 - 480 }, (_, i) => sun(q.date, 480 + i, q.coords))
  const rows = site.seats.map((s, i) => {
    const access = decide(cedar, s, q)
    const blocks = light.map((l) => blocked(s, site.buildings, l, q.extra))
    const slice = blocks.slice(q.start - 480, q.start - 480 + q.duration)
    const minutes = slice.filter((b) => !b).length
    let until = q.start
    while (until < Math.min(1020, s.close) && !blocks[until - 480]) until++
    return {
      ...s,
      i,
      access,
      blocks,
      minutes,
      until,
      shade: slice.find(Boolean),
      full: access.allowed && minutes === q.duration,
    }
  })
  const ranked = rows
    .filter((r) => r.access.allowed)
    .sort((a, b) => b.minutes - a.minutes || b.until - a.until || a.i - b.i)
  const best = ranked[0]?.minutes ? ranked[0] : null
  let later = null
  // Search forward on the same five-minute grid. Re-authorize each viable window.
  if (!best?.full)
    for (let t = q.start + 5; t + q.duration <= 1020 && !later; t += 5) {
      for (const r of rows) {
        if (r.access.rules.some((k) => k === 'stairs' || k === 'residents')) continue
        if (
          !r.blocks.slice(t - 480, t - 480 + q.duration).some(Boolean) &&
          decide(cedar, r, { ...q, start: t }).allowed
        ) {
          later = { start: t, name: r.name }
          break
        }
      }
    }
  return { rows, best, later, light: light[q.start - 480] }
}
export const clock = (m) =>
  String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')
export const inside = (p, b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.d
export function validate(site) {
  const { buildings, seats } = site
  if (
    site.coords !== undefined &&
    (!Array.isArray(site.coords) ||
      site.coords.length !== 2 ||
      !site.coords.every(Number.isFinite) ||
      site.coords[0] < 6 ||
      site.coords[0] > 38 ||
      site.coords[1] < 68 ||
      site.coords[1] > 98)
  )
    throw Error('Use coordinates in India, latitude 6–38 and longitude 68–98.')
  if (
    !Array.isArray(buildings) ||
    !Array.isArray(seats) ||
    buildings.length > 20 ||
    seats.length > 12
  )
    throw Error('Use up to 20 buildings and 12 seats.')
  const ok = (n, a, b) => Number.isInteger(n) && n >= a && n <= b
  for (const o of [...buildings, ...seats]) {
    if (
      typeof o.name !== 'string' ||
      !o.name.trim() ||
      o.name.length > 26 ||
      !ok(o.x, 0, 120) ||
      !ok(o.y, 0, 76)
    )
      throw Error('Check name and map coordinates.')
  }
  for (const b of buildings)
    if (!ok(b.w, 1, 120 - b.x) || !ok(b.d, 1, 76 - b.y) || !ok(b.h, 1, 100))
      throw Error('Fit each footprint inside 120 × 76 m. Heights can be 1–100 m.')
  for (const s of seats) {
    if (
      !ok(s.open, 0, 1439) ||
      !ok(s.close, s.open + 1, 1440) ||
      typeof s.member !== 'boolean' ||
      typeof s.step !== 'boolean'
    )
      throw Error('Check hours and seat access.')
    if (buildings.some((b) => inside(s, b)))
      throw Error(s.name + ' falls inside a building. Move it first.')
  }
  return site
}
