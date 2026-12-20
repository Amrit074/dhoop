import { card } from './card.mjs'
import { initSync, isAuthorized, getCedarVersion } from '@cedar-policy/cedar-wasm/web'
import bytes from '@cedar-policy/cedar-wasm/web/cedar_wasm_bg.wasm'
import { sample, cities, plan, clock, policies, why, validate } from './model.mjs'
import { esc, map } from './map.mjs'
import { winterPlan, heat, exampleWeather, parseForecast, forecastURL } from './winter.mjs'
let wx = null,
  source = '',
  stamp = '',
  request = 0
const $ = (id) => document.getElementById(id)
const set = (id, html) => ($(id).innerHTML = html)
const minutes = (t) => +t.slice(0, 2) * 60 + +t.slice(3)
let site = sample,
  p,
  q,
  editing = false,
  timer = null
const letter = (i) => String.fromCharCode(65 + i)
const reasons = (r) => r.access.rules.map((k) => why[k]).join(' · ')
const strip = (a, big = false) =>
  '<div class="strip ' +
  (big ? 'big' : '') +
  '">' +
  a.map((s) => '<i class="' + (s ? '' : 'lit') + '"></i>').join('') +
  '</div>'
function download(data, name, type) {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
function calendar() {
  const stamp = (m) =>
    new Date(Date.parse(q.date) + (m - 330) * 60000)
      .toISOString()
      .replace(/[-:]/g, '')
      .slice(0, 15) + 'Z'
  const clean = p.best.name.replace(/[\r\n]/g, ' ').replace(/[\\,;]/g, '\\$&')
  download(
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Dhoop//Sun planner//EN',
      'BEGIN:VEVENT',
      'UID:' + Date.now() + '@dhoop.local',
      'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
      'DTSTART:' + stamp(q.start),
      'DTEND:' + stamp(q.start + q.duration),
      'SUMMARY:Sun break at ' + clean,
      'DESCRIPTION:Clear-sky estimate. ' +
        (site.buildings === sample.buildings ? 'Sample map. ' : '') +
        'Check local conditions.',
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ].join('\r\n'),
    'dhoop.ics',
    'text/calendar',
  )
}
function render() {
  const duration = +$('duration').value,
    end = 1020 - duration
  $('timeline').max = end
  $('time').max = clock(end)
  const start = +$('timeline').value
  $('now').textContent = $('time').value = clock(start)
  $('last').textContent = clock(end)
  $('mid').textContent = clock(Math.round((480 + end) / 2))
  q = {
    coords: site.coords || cities[$('city').value],
    date: $('date').value,
    start,
    duration,
    resident: $('access').value === 'Resident',
    stepFree: $('step').checked,
    extra: $('extra').checked ? 2 : 0,
  }
  p = plan({ isAuthorized }, site, q)
  $('city').disabled = !!site.coords
  $('city').parentElement.firstChild.textContent = site.coords
    ? 'Campus · ' + site.coords.map((n) => n.toFixed(3)).join(', ')
    : 'Sun position'
  $('city').hidden = !!site.coords
  $('winter').hidden = editing
  $('key').hidden = editing || !$('heat').checked
  $('key').nextElementSibling.style.display = $('key').hidden ? '' : 'none'
  if (!$('key').hidden) q.overlay = heat(site, q)
  if (!editing) winter()

  $('angle').textContent = Math.round(p.light.elevation) + '° solar elevation'
  $('siteName').textContent =
    site === sample || site.buildings === sample.buildings
      ? 'Sample courtyard' + (site.coords ? ' · ' + site.coords.join(', ') : '')
      : 'My courtyard' + (site.coords ? ' · ' + site.coords.join(', ') : '')
  set('map', map(site, p, q, site === sample, null, editing))
  $('audit').textContent =
    'AWS Cedar · ' +
    p.rows.filter((r) => r.access.allowed).length +
    ' of ' +
    p.rows.length +
    ' allowed  ↗'
  if (editing) return editor()
  const b = p.best
  const heading = b ? esc(b.name) : 'No sunny seat'
  const label = !b ? 'No match' : b.full ? 'Best seat' : 'Partial sun'
  const line = b
    ? '<strong>' +
      b.minutes +
      ' min of sun</strong> · ' +
      clock(start) +
      ' – ' +
      clock(start + duration)
    : 'Try a different time or access setting.'
  const hint = b?.full
    ? 'Sunny and open until ' + clock(b.until) + '.'
    : b
      ? 'Shade from ' + esc(b.shade) + ' during this break.'
      : ''
  set(
    'panel',
    `<section class="pick"><span class="eyebrow">Clear sky · ${label}${b ? ' &nbsp; / &nbsp; ' + letter(b.i) : ''}</span><h2>${heading}</h2><p>${line}<br>${hint}</p>
   ${p.later ? `<button id="later" class="primary">Clear sky · Full sun at ${clock(p.later.start)} →</button>` : b?.full ? '<button id="save" class="primary">Add to calendar &nbsp; ↓</button>' : '<button id="reset" class="primary">Try 10:30</button>'}</section>
  <section class="list"><div class="between"><h3>Clear-sky seats</h3><button id="report">Share card ↗</button></div>${p.rows.map((r) => `<button class="row ${b === r ? 'best' : ''} ${!r.access.allowed ? 'denied' : ''}" data-seat="${r.i}"><span class="badge">${letter(r.i)}</span><span class="data"><span class="name">${esc(r.name)}</span><small>${!r.access.allowed ? reasons(r) : r.full ? 'Full sun' : r.minutes ? 'Partial sun' : 'In shade'}</small></span><span class="percent">${r.access.allowed ? r.minutes + ' min' + strip(r.blocks.slice(start - 480, start - 480 + duration)) : 'Locked'}</span><span class="arrow">›</span></button>`).join('')}</section>`,
  )
  if ($('report'))
    $('report').onclick = () => {
      let trace = false
      function preview() {
        const svg = card(
          site,
          p,
          { ...q, overlay: '' },
          site.coords ? 'Campus' : $('city').value,
          getCedarVersion(),
          trace,
        )
        $('dialog').classList.add('report')
        show(
          '<h2>Break card</h2>' +
            svg +
            '<div class="actions"><button class="primary" id="download">Download SVG ↓</button><button class="outline" id="swap">' +
            (trace ? 'Show sunlight' : 'Show Cedar decisions') +
            '</button></div>',
        )
        $('download').onclick = () => download(svg, 'dhoop-card.svg', 'image/svg+xml')
        $('swap').onclick = () => {
          trace = !trace
          preview()
        }
      }
      preview()
    }
  if ($('save'))
    $('save').onclick = () => {
      stop()
      calendar()
    }
  if ($('later')) $('later').onclick = () => jump(p.later.start)
  if ($('reset')) $('reset').onclick = () => jump(630)
}
function show(html, licenses = false) {
  stop()
  set('details', html)
  $('licenses').hidden = !licenses
  if (!$('dialog').open) $('dialog').showModal()
  $('dialog').scrollTop = 0
}
function inspect(r) {
  show(`<div class="eyebrow">Seat ${letter(r.i)} · ${r.step ? 'Step-free' : 'Stairs'} · ${r.member ? 'Residents' : 'Everyone'}</div><h2>${esc(r.name)}</h2>
 <p>Open ${clock(r.open)} – ${clock(r.close)} IST. ${r.minutes} of ${q.duration} minutes have direct sun. ${r.shade ? 'First obstruction during this break — ' + esc(r.shade) + '.' : ''}</p>
 <h3>Sunlight across the day</h3><p class="hint">Gold shows sun. Grey shows shade. Access is checked separately.</p>
 ${strip(r.blocks.slice(0, -1), true)}<div class="hours"><span>08:00</span><span>12:30</span><span>17:00</span></div>
 <p><b>AWS Cedar · ${r.access.decision.toUpperCase()}</b><br>${reasons(r)}</p><pre>${esc(r.access.rules.map((k) => policies[k]).join('\n'))}</pre><button class="outline" id="all">See all decisions →</button>`)
  $('all').onclick = audit
}
function audit() {
  show(`<div class="eyebrow">AWS open source · WebAssembly</div><h2>Cedar decisions</h2>
 <p>Cedar ${getCedarVersion()} evaluated a ${q.resident ? 'resident' : 'visitor'} request, ${clock(q.start)} – ${clock(q.start + q.duration)} IST. Step-free only is ${q.stepFree ? 'on' : 'off'}.</p>
 ${p.rows.map((r) => `<p><b>${letter(r.i)} · ${esc(r.name)} — ${r.access.decision.toUpperCase()}</b><br>${reasons(r)}</p>`).join('')}
 <p>Only allowed seats enter the sunlight ranking. A forbid rule overrides permission. These are planning preferences and local rules, not proof of identity.</p>
 <h3>Policies used for this break</h3>${Object.entries(policies)
   .map(([k, v]) => '<pre>' + k + '\n' + esc(v) + '</pre>')
   .join('')}`)
}
function jump(t) {
  stop()
  $('timeline').value = t
  render()
}
function stop() {
  clearInterval(timer)
  timer = null
  $('play').textContent = '▶'
  $('play').setAttribute('aria-label', 'Play daylight animation')
}
function bind() {
  $('gap').onchange = $('heat').onchange = () => {
    stop()
    render()
  }
  $('demo').onclick = () => {
    stop()
    if (
      site !== sample &&
      !confirm('Load the example? Export your current layout first to keep it.')
    )
      return
    site = sample
    $('city').value = 'New Delhi'
    $('date').value = '2026-12-20'
    $('duration').value = '60'
    $('access').value = 'Visitor'
    $('step').checked = true
    $('gap').value = '2'
    $('extra').checked = false
    resetWeather()
    jump(795)
  }
  $('fog').onclick = () => {
    stop()
    resetWeather()
    wx = exampleWeather()
    source = 'Simulated fog until 11:00 · not a forecast'
    render()
  }
  $('clearwx').onclick = () => {
    resetWeather()
    render()
  }
  $('fetch').onclick = getWeather
  set(
    'city',
    Object.keys(cities)
      .map((n) => '<option>' + n + '</option>')
      .join(''),
  )
  $('dialog').onclose = () => {
    $('dialog').classList.remove('report')
    set('details', '')
  }
  $('close').onclick = () => $('dialog').close()
  $('audit').onclick = audit
  $('help').onclick = () =>
    show(
      `<div class="eyebrow">Dhoop / winter sun planner</div><h2>Where will the sun stay?</h2>
 <p>Choose a city, date and break. Drag the clock to move the shadows. Select a letter to see the seat’s whole day and access decision.</p>
 <p>The default map is fictional. The city sets the solar position and optional weather location. In Map editor, replace the example with your own north-up measurements, then export the map to keep it. Changes live in this tab until exported.</p>
 <p>Using NOAA solar equations, Dhoop checks the line from each ground point to the sun at the start of every minute. AWS’s open-source Cedar checks hours, residency and step-free access for the whole break. Among allowed seats, most sunny minutes wins. Ties favour a longer continuous stretch from the start, then alphabetical marker.</p>
 <p>Try adding two metres to every height to stress-test rough measurements. Buildings are rectangular. The model omits trees, terrain, clouds, weather and seating capacity. Check access on site. All times use IST.</p>
 <p>Follow the sun checks two stays of at least ten minutes each. Transfer time is your estimate. A move must beat staying put. Verify the route yourself. The map shows building shade only.</p>
 <p>Check forecast sends only coordinates and date as query data to Open-Meteo. A favourable hour has under 65% cloud, visibility of at least 1 km and no forecast fog or precipitation codes. This heuristic cannot guarantee sun. Feels-like temperature and wind are area estimates. Clear weather removes the forecast.</p>
 <p>Runs offline. Uses Cedar (Apache 2.0), DM Sans and Fraunces (OFL). Built with OpenAI Codex.</p>`,
      true,
    )
  for (const id of ['duration', 'access', 'city', 'step', 'extra'])
    $(id).onchange = () => {
      stop()
      render()
    }
  $('date').onchange = () => {
    if (!$('date').value || !$('date').validity.valid) $('date').value = q.date
    stop()
    render()
  }
  $('time').onchange = () =>
    jump($('time').value ? Math.round(minutes($('time').value) / 5) * 5 : q.start)
  $('timeline').oninput = () => {
    stop()
    render()
  }
  $('play').onclick = () => {
    if (timer) return stop()
    $('play').textContent = 'Ⅱ'
    $('play').setAttribute('aria-label', 'Pause daylight animation')
    if (q.start >= +$('timeline').max) $('timeline').value = 480
    timer = setInterval(() => {
      $('timeline').value = +$('timeline').value + 5
      render()
      if (q.start >= +$('timeline').max) stop()
    }, 150)
  }
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-seat]')
    if (btn) {
      const i = +btn.dataset.seat
      editing ? editItem('seats', i) : inspect(p.rows[i])
    }
  })
  $('editor').onclick = () => mode(true)
  $('planner').onclick = () => mode(false)
}
function mode(value) {
  stop()
  editing = value
  $('planner').classList.toggle('active', !value)
  $('editor').classList.toggle('active', value)
  $('title').textContent = value ? 'Map your courtyard.' : 'Find a sunny seat.'
  $('subtitle').textContent = value
    ? 'Measure east and south from the northwest corner, in metres.'
    : 'See where the shadows will fall during your break.'
  render()
}
function replaceSite(data) {
  site = validate(data)
  $('dialog').close()
  render()
}
function editor() {
  set(
    'panel',
    `<section class="edit"><h3>120 × 76 m · 10 m grid</h3><p class="hint">Tap the grid to place a seat or building. Select a name to edit its coordinates. Export to save your changes before closing.</p>
 <div class="actions"><button class="outline" id="blank">Clear map</button><button class="outline" id="sample">Load sample</button><button class="outline" id="export">Export</button><button class="outline" id="import">Import</button><input id="file" hidden type="file" accept=".json"></div>
 <button class="outline" id="campus">Campus coordinates</button><button id="done" class="primary">Plan a break →</button>
 ${['seats', 'buildings']
   .map(
     (
       k,
     ) => `<div class="actions between"><h3>${k === 'seats' ? 'Seats' : 'Buildings'}</h3><button class="outline" data-kind="${k}">+ Add</button></div>
 ${site[k].map((o, i) => `<button class="item" data-kind="${k}" data-index="${i}">${k === 'seats' ? letter(i) + ' · ' : ''}${esc(o.name)} <small>(${o.x}, ${o.y}) ${k === 'buildings' ? o.h + ' m tall' : ''}</small> ↗</button>`).join('')}`,
   )
   .join('')}</section>`,
  )
  $('campus').onclick = () => {
    const [lat, lon] = q.coords
    show(
      `<h2>Locate your courtyard</h2><p>India · IST. Enter your measured location. This changes solar position and weather, not the buildings. Clear the example before drawing your own map. Export includes coordinates.</p><form id="place"><label>Latitude<input name="lat" required type="number" step="any" min="6" max="38" value="${lat}"></label><label>Longitude<input name="lon" type="number" step="any" required min="68" max="98" value="${lon}"></label><button class="primary">Apply</button><button type="button" id="unset">Use city</button></form>`,
    )
    $('place').onsubmit = (e) => {
      e.preventDefault()
      let f = new FormData(e.target)
      replaceSite({ ...site, coords: [+f.get('lat'), +f.get('lon')] })
    }
    $('unset').onclick = () => replaceSite({ ...site, coords: undefined })
  }
  $('done').onclick = () => mode(false)
  for (const el of document.querySelectorAll('[data-kind]'))
    el.onclick = () => editItem(el.dataset.kind, Number(el.dataset.index))
  for (const id of ['blank', 'sample'])
    $(id).onclick = () => {
      show(
        '<h2>Replace this map?</h2><p>Unsaved edits will be lost.</p><button class="primary" id="confirm">Replace map</button>',
      )
      $('confirm').onclick = () =>
        replaceSite(id === 'sample' ? sample : { seats: [], buildings: [], coords: site.coords })
    }
  $('export').onclick = () =>
    download(JSON.stringify(site, null, 2), 'courtyard.json', 'application/json')
  $('import').onclick = () => $('file').click()
  $('file').onchange = async (e) => {
    try {
      const f = e.target.files[0]
      if (!f) return
      if (f.size > 65536) throw Error('Use a JSON file under 64 KB.')
      const obj = validate(JSON.parse(await f.text()))
      show(
        '<h2>Import this map?</h2><p>Replace your layout with ' +
          obj.buildings.length +
          ' buildings and ' +
          obj.seats.length +
          ' seats.</p><button class="primary" id="confirm">Import map</button>',
      )
      $('confirm').onclick = () => replaceSite(obj)
    } catch (err) {
      show('<h2>Invalid map</h2><p>' + esc(err.message) + '</p>')
    }
  }
}
function editItem(key, i, x = 10, y = 10) {
  const seat = key === 'seats',
    list = site[key],
    item = list[i],
    o = item || { name: '', x, y, w: 10, d: 10, h: 10, step: true, open: 480, close: 1020 }
  const field = (label, k) =>
    '<label>' +
    label +
    '<input required type="number" min="0" name="' +
    k +
    '" value="' +
    o[k] +
    '"></label>'
  show(`<h2>${item ? 'Edit' : 'Add'} ${seat ? 'seat' : 'building'}</h2><form id="form"><label class="wide">Name<input name="name" maxlength="26" required value="${esc(o.name)}"></label>
 ${field('East · m', 'x') + field('South · m', 'y')}
 ${
   seat
     ? `<label>Opens<input required type="time" name="open" value="${clock(o.open)}"></label><label>Closes<input required type="time" name="close" value="${clock(o.close)}"></label>
 <label class="toggle"><input type="checkbox" name="member" ${o.member ? 'checked' : ''}>Residents only</label><label class="toggle"><input type="checkbox" name="step" ${o.step ? 'checked' : ''}>Step-free</label>`
     : field('Width · m', 'w') + field('Depth · m', 'd') + field('Height · m', 'h')
 }
 <span id="warn" role="alert" class="wide warn"></span><button class="primary">Save</button>${item ? '<button type="button" id="remove">Remove</button>' : ''}</form>`)
  if (item)
    $('remove').onclick = () => replaceSite({ ...site, [key]: list.filter((_, n) => n !== i) })
  $('form').onsubmit = (e) => {
    e.preventDefault()
    const v = Object.fromEntries(new FormData(e.target))
    const obj = {
      name: v.name.trim(),
      x: +v.x,
      y: +v.y,
      ...(seat
        ? { member: !!v.member, step: !!v.step, open: minutes(v.open), close: minutes(v.close) }
        : { w: +v.w, d: +v.d, h: +v.h }),
    }
    const next = list.slice()
    next[item ? i : list.length] = obj
    try {
      replaceSite({ ...site, [key]: next })
    } catch (err) {
      $('warn').textContent = err.message
    }
  }
}
$('map').addEventListener('click', (e) => {
  if (!editing || e.target.closest('[data-seat]')) return
  const svg = $('map').querySelector('svg')
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse())
  const x = Math.round(pt.x / 10),
    y = Math.round(pt.y / 10)
  if (x < 0 || x > 120 || y < 0 || y > 76) return
  show(
    '<h2>Place at ' +
      x +
      ', ' +
      y +
      ' m</h2><div class="actions"><button class="primary" id="addseat">Add seat</button><button class="outline" id="addblock">Add building</button></div>',
  )
  $('addseat').onclick = () => editItem('seats', NaN, x, y)
  $('addblock').onclick = () => editItem('buildings', NaN, x, y)
})
try {
  initSync({ module: bytes })
  bind()
  render()
} catch (err) {
  $('error').textContent = 'Planner unavailable. ' + err.message
  console.error(err)
}
function resetWeather() {
  request++
  wx = null
  stamp = ''
  source = ''
}
async function getWeather() {
  stop()
  if (
    site.coords &&
    !confirm('Share these campus coordinates and date with Open-Meteo for this forecast?')
  )
    return
  resetWeather()
  const id = request
  source = 'Checking hourly forecast…'
  render()
  try {
    const response = await fetch(forecastURL(q.coords, q.date), {
      signal: AbortSignal.timeout(9000),
      referrerPolicy: 'no-referrer',
    })
    if (!response.ok) throw Error()
    const data = await response.json()
    if (id !== request) return
    wx = parseForecast(data, q.date)
    source =
      'Hourly forecast · fetched ' +
      new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata' }) +
      ' IST'
  } catch {
    if (id !== request) return
    source =
      'Forecast unavailable. Check connection or try a date in the next seven days. Clear-sky mode.'
  }
  render()
}
function winter() {
  const key = q.date + '/' + q.coords
  if (stamp && key !== stamp) resetWeather()
  stamp = key
  const { start, duration } = q,
    end = start + duration
  const gap = +$('gap').value
  const { move: m, single: s, later: l, base } = winterPlan({ isAuthorized }, p, q, gap, wx)
  const text = wx ? 'favourable' : 'clear-sky'
  $('clearwx').hidden = !source
  let info = source || 'Clear sky · Check forecast sends location and date to Open-Meteo.'
  if (wx) {
    for (let h = Math.floor(start / 60); h * 60 < end; h++) {
      const w = wx[h]
      info +=
        '<br>' +
        clock(h * 60) +
        ' · ' +
        w.reason +
        ' · ' +
        w.temp +
        ' °C, feels like ' +
        w.feels +
        ' °C · wind ' +
        w.wind +
        ' km/h · cloud ' +
        w.cloud +
        '% · visibility ' +
        (w.visibility / 1000).toFixed(1) +
        ' km'
    }
    info +=
      '<br>Only sun outside cloudy (≥65%), foggy, low visibility or wet hours counts. Area estimate, not guaranteed.'
    if (!source.startsWith('Simulated'))
      info +=
        ' <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Weather by Open-Meteo</a>'
  }
  set('wx', info)
  const name = (r) => letter(r.i) + ' · ' + esc(r.name)
  const caption = m
    ? clock(start) +
      ' ' +
      name(m.a) +
      ' &nbsp; → &nbsp; ' +
      clock(m.t) +
      ' move &nbsp; → &nbsp; ' +
      clock(m.arrive) +
      ' ' +
      name(m.b) +
      ' until ' +
      clock(end)
    : s && base
      ? name(s.r) + ' · ' + clock(start) + ' – ' + clock(end)
      : s
        ? 'No qualifying sunshine during this break.'
        : 'No single seat meets your access rules.'
  const bars = Array.from({ length: duration }, (_, i) => {
    const t = start + i,
      r = m ? (t < m.t ? m.a : t < m.arrive ? null : m.b) : s?.r
    const kind = !r
      ? m
        ? 'moving'
        : 'shade'
      : r.blocks[t - 480]
        ? 'shade'
        : wx && wx[Math.floor(t / 60)].reason !== 'Favourable'
          ? 'cloud'
          : 'sun'
    return '<i class="' + kind + '" title="' + clock(t) + ' ' + kind + '"></i>'
  }).join('')
  set(
    'journey',
    '<div><small>' +
      (m
        ? 'FOLLOW THE SUN · +' + (m.n - base) + ' MIN VS STAYING'
        : gap
          ? 'BEST FIXED BREAK'
          : 'STAY PUT') +
      '</small><h3>' +
      (m?.n ?? base) +
      ' / ' +
      duration +
      ' ' +
      text +
      ' min</h3>' +
      caption +
      '<div class="minutes">' +
      bars +
      '</div><small>Gold · sun &nbsp; Grey · shade' +
      (wx ? ' &nbsp; Blue · weather' : '') +
      (m ? ' &nbsp; Stripes · move. Check the path.' : '') +
      '</small></div><div>' +
      (l
        ? '<small>FLEXIBLE START</small><br><button id="better">' +
          clock(l.t) +
          ' · ' +
          esc(l.r.name) +
          ' →</button><br>' +
          l.n +
          ' ' +
          text +
          ' min in one seat'
        : '<small>AWS CEDAR</small><br>' +
          (m ? 'Both stops allowed.' : 'Seat rules checked.') +
          '<br>Routes unverified.') +
      '</div>',
  )
  if (l) $('better').onclick = () => jump(l.t)
}
