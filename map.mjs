export const esc = (x) =>
  String(x)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')
const box = (x, y, w, h, f, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`
function shadow({ x, y, w, d, h }, { dx, dy }, extra) {
  const a = dx * (h + extra),
    b = dy * (h + extra)
  const points = [
    [x, y],
    [x + w, y],
    [x + w, y + d],
    [x, y + d],
  ]
  return (
    '<g transform="scale(10)">' +
    many(4, (i) => {
      const [X, Y] = points[i],
        [U, V] = points[(i + 1) % 4]
      return `<polygon points="${X},${Y} ${U},${V} ${U + a},${V + b} ${X + a},${Y + b}"/>`
    }) +
    '</g>'
  )
}
function roof(b) {
  const w = b.w * 10,
    d = b.d * 10
  return `<g transform="translate(${10 * b.x} ${10 * b.y})">
  ${box(0, 0, w, d, '#9c5e45', 3)}
  ${box(1, 1, w - 2, d - 5, '#f7dfb1', 3)}
  ${
    w > 60 && d > 55
      ? `<rect x="6" y="6" width="${w - 12}" height="${d - 15}" rx="2" fill="url(#tiles)" stroke="#b87451" stroke-width="2"/>
  ${box(13, 12, w - 26, d - 28, '#eab386', 2)}
  ${many(Math.floor((w - 22) / 28), (i) => box(16 + i * 28, d - 11, 17, 7, '#8c533b', 1))}
  ${many(Math.min(4, Math.floor((w - 33) / 36)), (i) => box(20 + i * 35, 17, 30, 16, '#f5c79a') + box(20 + i * 35, 19, 30, 14, '#c78b6a'))}
  <text x="${w / 2}" y="${d / 2 + 6}" text-anchor="middle" fill="#70432c" font-size="${Math.min(19, (w - 22) / (b.name.length * 0.58))}" letter-spacing=".4" font-weight="700">${esc(b.name)}</text>`
      : ''
  }</g>`
}
function beds() {
  const path =
    'M-8 326H1198 M419 -5V766 M870 -5V766 M-5 412H1206 M745 412V770 M179 326V213 M1015 412V760 M870 191H1200'
  let seed = 128
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return `<path d="${path}" fill="none" stroke="#cec79e" stroke-width="49"/><path d="${path}" fill="none" stroke="#fff1c8" stroke-width="44"/>
   <path d="${path}" fill="none" stroke="#d5c399" stroke-width="2" stroke-dasharray="6 11"/>
   <circle cx="419" cy="366" r="69" fill="#fff1c8"/><circle cx="419" cy="366" r="41" fill="#92b6b4" stroke="#d7c89b" stroke-width="8"/>
   <circle cx="419" cy="366" r="29" stroke="#c4dfd4" stroke-width="3" fill="none"/><circle cx="419" cy="366" r="13" fill="#f9e6b8"/>
   ${many(650, () => box(rnd() * 1200, rnd() * 760, 3 + rnd() * 6, 2, '#71845155', 1))}
   ${[
     [25, 260, 6, 0, -39],
     [74, 265, 4, 31, 0],
     [495, 239, 6, 39, 0],
     [795, 27, 5, 0, 35],
     [915, 60, 5, 0, 44],
     [1167, 230, 4, 0, 40],
     [720, 495, 7, -39, 0],
     [459, 735, 9, 39, 0],
     [38, 725, 6, 47, 0],
     [1159, 551, 4, -42, 0],
     [309, 530, 4, 0, 52],
     [840, 726, 5, 0, -41],
   ]
     .map(([x, y, n, dx, dy]) =>
       many(n, (i) => {
         const r = 12 + rnd() * 10
         return `<g transform="translate(${x + i * dx} ${y + i * dy})"><circle r="${r}" fill="#648658"/><circle cx="3" cy="-4" r="${r * 0.9}" fill="${rnd() > 0.5 ? '#96af61' : '#83a362'}"/><path d="M-7 -7L0 0 8 -11 M0 0V9" stroke="#698e51" stroke-width="2" fill="none"/></g>`
       }),
     )
     .join('')}`
}
const garden = beds()
export function map(site, p, q, decor = true, focus = null, edit = false) {
  const pins = p.rows
    .map((r) => {
      const top = p.best === r,
        locked = !r.access.allowed,
        chosen = r.i === focus
      const x = r.x * 10,
        y = r.y * 10
      const fill = locked ? '#666960' : top ? '#ffb523' : '#203c35'
      return `<g transform="translate(${x},${y})" data-seat="${r.i}" style="cursor:pointer">
   <title>${esc(r.name)}</title>
   ${chosen || top ? `<circle r="40" fill="#fff5d5" fill-opacity=".64" stroke="${chosen ? '#27453c' : '#e88010'}" stroke-width="3" stroke-dasharray="5 5"/>` : ''}
   <circle cy="4" r="26" fill="#26342755"/><circle r="25" stroke="#fff9e9" stroke-width="4" fill="${fill}"/>
   <text y="9" font-size="26" text-anchor="middle" fill="${top ? '#2e301f' : '#fff'}" font-weight="800">${String.fromCharCode(65 + r.i)}</text>
   ${locked ? '<g transform="translate(20,-18)"><circle r="14" fill="#fff9ec"/><rect x="-7" y="-2" width="14" height="10" rx="2" fill="#56594a"/><rect x="-4" y="-8" width="8" height="12" rx="4" fill="none" stroke="#56594a" stroke-width="2.7"/></g>' : ''}
   </g>`
    })
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-35 -35 1270 830" width="1270" height="830" role="img" aria-label="North-up courtyard and building shadows" font-family="DM, Segoe UI, sans-serif">
 <defs><pattern width="10" height="10" patternUnits="userSpaceOnUse" id="tiles"><rect width="10" height="10" fill="#d79972"/><path d="M0 0V10" stroke="#edb08a" stroke-width="3"/></pattern>
 <pattern id="grid" width="100" height="100" patternUnits="userSpaceOnUse"><path d="M100 0H0V100" stroke="#435641" opacity=".35" stroke-width="2" fill="none"/></pattern>
 <clipPath id="edge"><rect width="1200" height="760" rx="16"/></clipPath></defs>
 ${box(-35, -35, 1270, 830, '#f5e9c6')}
 <g clip-path="url(#edge)">${box(0, 0, 1200, 760, '#dfdf9e')}${decor ? garden : ''}
 <g fill="#293853" opacity=".48">${p.light.elevation <= 0 ? box(0, 0, 1200, 760, '#293853') : site.buildings.map((b) => shadow(b, p.light, q.extra)).join('')}</g>
 ${q.overlay || ''}${site.buildings.map(roof).join('')}${edit ? box(0, 0, 1200, 760, 'url(#grid)') : ''}
 </g>${pins}
 <g transform="translate(1173,43)"><circle r="36" fill="#fffaf0" stroke="#bfb99e"/><path d="M0 -7L-11 20L0 14L11 20Z" fill="#173832"/><text text-anchor="middle" y="-12" font-size="18" font-weight="800" fill="#173832">N</text></g>
 <path d="M2 774v9h100v-9" fill="none" stroke="#27362a" stroke-width="3"/><text x="115" y="788" font-size="19" font-weight="700" fill="#384639">10 m</text></svg>`
}
