import { map, esc } from './map.mjs'
import { clock, why, sample } from './model.mjs'
const dark = '#1c3b32',
  amber = '#ffba32'
export function txt(
  x,
  y,
  size,
  text,
  weight = 500,
  color = dark,
  family = 'Segoe UI, sans-serif',
  anchor = 'start',
) {
  return `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" font-family="${family}">${esc(text)}</text>`
}
export function rect(x, y, w, h, fill, rx = 0) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`
}
const short = (s) => (s.length > 19 ? s.slice(0, 18) + '…' : s)
// Same shareable view for offline SVG downloads and narrated walkthroughs.
export function card(site, p, q, city, version, audit = false) {
  const best = p.best,
    isDemo = site === sample
  const heading = audit ? 'Cedar decisions' : best ? short(best.name) : 'No sunny seat'
  const sub = audit
    ? 'Only allowed seats enter the ranking.'
    : best
      ? best.minutes + ' of ' + q.duration + ' minutes in direct sun'
      : 'Try a different break.'
  const note = audit
    ? 'AWS open source   /   WebAssembly'
    : p.later
      ? 'Next full break at ' + clock(p.later.start) + ' →'
      : best?.full
        ? 'Sunny and open until ' + clock(best.until)
        : 'Clear-sky estimate'
  const rows = p.rows
    .map((r, i) => {
      const color = r.access.allowed ? dark : '#6c7268'
      const label = audit
        ? r.access.decision.toUpperCase()
        : r.access.allowed
          ? r.minutes + ' min'
          : 'Locked'
      const bars = r.blocks.slice(q.start - 480, q.start - 480 + q.duration)
      return `<g transform="translate(906 ${285 + i * 80})">
  ${rect(0, 0, 502, 2, '#dde1d6')}
  <circle cx="23" cy="39" r="21" fill="${r === best && !audit ? amber : color}"/>
  ${txt(23, 47, 23, String.fromCharCode(65 + i), 700, r === best && !audit ? dark : 'white', undefined, 'middle')}
  ${txt(60, 35, 24, short(r.name), 700, color)}
  ${txt(60, 63, 19, audit || !r.access.allowed ? r.access.rules.map((k) => why[k]).join(' · ') : r.full ? 'Full sun' : r.minutes ? 'Partial sun' : 'In shade', 500, color)}
  ${txt(497, 37, 22, label, 700, audit && !r.access.allowed ? '#b44726' : color, undefined, 'end')}
  ${r.access.allowed && !audit ? bars.map((b, j) => rect(396 + (j * 100) / bars.length, 52, 100 / bars.length + 0.15, 9, b ? '#839289' : amber)).join('') : ''}</g>`
    })
    .join('')
  const height = Math.max(755, 355 + p.rows.length * 80)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="${height}" viewBox="0 0 1440 ${height}">
 ${rect(0, 0, 1440, height, '#fbfaf4', 22)}
 ${txt(33, 53, 30, city + '   /   ' + q.date, 700)}
 ${txt(33, 89, 22, (isDemo ? 'Sample courtyard' : 'Custom layout') + '   ·   ' + (q.resident ? 'Resident' : 'Visitor') + (q.stepFree ? '   ·   Step-free' : '') + (q.extra ? '   ·   Heights +2 m' : ''))}
 ${txt(834, 65, 38, clock(q.start) + ' – ' + clock(q.start + q.duration) + ' IST', 650, dark, undefined, 'end')}
 <g transform="translate(26 119) scale(.649)">${map(site, p, q, isDemo)}</g>
 ${txt(36, 704, 22, 'Solar elevation ' + Math.round(p.light.elevation) + '°   ·   Clear sky   ·   Shadows at break start', 600)}
 ${rect(884, 22, 534, 243, audit ? '#dce8db' : '#ffe294', 20)}
 ${txt(910, 67, 19, audit ? 'POLICY TRACE' : best?.full ? 'BEST SEAT' : best ? 'PARTIAL SUN' : 'NO MATCH', 700)}
 ${txt(910, 130, heading.length > 15 ? 36 : 46, heading, 700, dark, 'Georgia, serif')}
 ${txt(910, 182, 25, sub, 600)}
 ${txt(910, 225, 23, note, 500)}
 ${rows}
 ${txt(909, height - 25, 20, 'AWS Cedar ' + version + '   ·   ' + p.rows.filter((r) => r.access.allowed).length + ' of ' + p.rows.length + ' allowed', 700)}
 </svg>`
}
