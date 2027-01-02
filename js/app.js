import { hills } from './hills.js'
import { init, key, escape, cities, lookup, around, area, distance, cell, readCell } from './catalog.js'
import { DESTINATIONS, CIRCUITS } from '../src/data/destinations.js'
import { $, icon, categories, money, price, photo, place, notify, locate } from './ui.js'
import * as atlas from './map.js'

const featured = [201, 105, 401, 204, 103, 402, 501, 115, 119, 117, 61, 110]
const sites = [
  ...new Set([...featured.map((id) => DESTINATIONS.find((s) => s.id === id)), ...DESTINATIONS]),
]

const dialog = $('dialog')
const query = $('#query')
const defaults = {
  category: 'all',
  year: 2026,
  budget: Infinity,
  kind: '',
  saved: false,
  circuit: null,
  area: null,
}
let filters = { ...defaults },
  current,
  visible,
  speech,
  planText = '',
  routeRequest
let saved = new Set()
try {
  saved = new Set(JSON.parse(localStorage.getItem('bd_saved'))?.filter(Number.isSafeInteger))
  document.body.classList.toggle('dark', localStorage.getItem('bd_theme') === 'dark')
} catch {}
function persist(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    notify('Changes will last until the page reloads')
  }
}
document.querySelectorAll('[data-icon]').forEach((el) => (el.outerHTML = icon(el.dataset.icon)))
function theme() {
  $('#theme').innerHTML = icon(document.body.classList.contains('dark') ? 'sun' : 'moon')
}
theme()
const heart = (s) =>
  `<button class="heart" data-action="save" data-id="${s.id}" aria-label="Save ${escape(place(s))}" aria-pressed="${saved.has(s.id)}">${icon('heart')}</button>`
function syncSaved() {
  $('#saved b').textContent = saved.size || ''
  $('#saved').setAttribute('aria-pressed', filters.saved)
  document
    .querySelectorAll('.heart')
    .forEach((b) => b.setAttribute('aria-pressed', saved.has(+b.dataset.id)))
}
function card(s) {
  return `<article data-site="${s.id}">
    <button class="cover" data-action="select" data-id="${s.id}">
      <img loading="lazy" src="${photo(s)}" alt="">
      <span class="tag">${icon(categories[s.category][1])}${categories[s.category][0]}</span>
      <span class="caption"><strong>${place(s)}</strong><small>${icon('map-pin')}${s.state}</small></span>
      <span class="rating">${icon('star')}${s.rating.toFixed(1)}</span>
    </button>${heart(s)}
    <button class="deal" data-action="stays" data-id="${s.id}">${icon('bed-double')}<span>Stays from <b>${money(price(s))}</b> / night</span><em>View stays ${icon('arrow-right')}</em></button>
  </article>`
}
function expand(value) {
  document.body.classList.toggle('expanded', value)
  $('#mobile').innerHTML = value ? icon('map') + 'Map' : icon('list') + (current ? 'Details' : 'List')
}
function back() {
  current = null
  expand(document.body.classList.contains('expanded'))
  $('#browse').hidden = false
  $('#detail').hidden = true
  $('#detail').replaceChildren()
  atlas.focusSite(null)
}
let pageSize = 24,
  epoch = 0,
  timer,
  indexData,
  options = [],
  origin = null
const pool = new Map(sites.map((s) => [s.id, s]))
const byId = (id) => pool.get(Number(id))
const label = (s) => s.kind.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase())
const kmText = (d) => (d < 1 ? Math.round(d * 1000) + ' m' : d.toFixed(1) + ' km')
const homeTips = ['Ayodhya', 'Manali']
const note = {
  900001:
    'Explore this quieter stretch of the Sarayu on the Faizabad side of Ayodhya. The riverfront is associated with the tradition of Rama’s departure.',
  900002:
    'A riverside locality in Ayodhya. This pin identifies the Naya Ghat area, not a particular flight of steps or boat landing.',
  900003: 'A series of ghats along the Sarayu in Ayodhya. Look for the stepped banks around the water.',
  900004: 'A temple in Ayodhya dedicated to Sita and Rama, also known as Kanak Bhavan.',
}
const special = [900001, 900002, 900003, 900004, 1473715163, 1687662585, 521591249]
function localCard(s) {
  return `<article class="item" data-site="${s.id}"><button class="entry" data-action="select" data-id="${s.id}">
 <span class="mark ${s.category}">${icon(categories[s.category][1])}</span><span><small>${escape(label(s))}${s.km != null ? ' · ' + kmText(s.km) : ''}</small>
 <strong>${escape(s.title)}</strong><small>${escape([s.city, s.state].filter(Boolean).join(', '))}</small></span></button>${heart(s)}</article>`
}
function paintCards() {
  const more = visible.length - pageSize
  const body = visible
    .slice(0, pageSize)
    .map((s) => (s.local ? localCard(s) : card(s)))
    .join('')
  $('#cards').innerHTML =
    (filters.circuit ? `<p class="stops">${filters.circuit.stops.join(' → ')}</p>` : '') +
    (body ||
      '<div class="empty"><h2>No matching places</h2><p>Try a larger radius or clear filters. Map coverage varies. Era and price filters require guide data.</p><button class="primary" data-action="home">Explore India</button></div>') +
    (more > 0
      ? `<button class="load" data-action="load">Show ${Math.min(more, 24)} more · ${more} left</button>`
      : '') +
    '<button class="credit" data-action="credits">About these places · Map credits</button>'
  syncSaved()
}
function render(animate = true) {
  back()
  const f = filters
  const limited = f.year < 2026 || isFinite(f.budget) || !!f.kind
  const source = f.circuit
    ? f.circuit.sites.map(byId)
    : f.saved
      ? [...saved]
          .map(byId)
          .filter(Boolean)
          .map((s) => ({ ...s, km: null }))
      : f.results || sites
  visible = source.filter(
    (s) =>
      (!f.kind || f.kind === s.kind) &&
      (f.category === 'all' || f.category === s.category) &&
      (f.year === 2026 || s.era <= f.year) &&
      price(s) <= f.budget,
  )
  const home = !f.results && !f.circuit && !f.saved
  $('h1').textContent = f.circuit?.badge || (f.saved ? 'Saved places' : f.heading || 'Discover India')
  $('.heading [data-action=filters]').classList.toggle('active', limited)
  $('#count').innerHTML =
    home && !limited && f.category === 'all'
      ? (indexData ? indexData.count.toLocaleString('en-IN') + ' mapped sites · ' : '') + '35 guides'
      : visible.length +
        (f.kind ? ' · ' + escape(label(f)) : ' places') +
        (f.circuit ? ' · ' + f.circuit.duration : origin ? ' · straight-line distances' : '') +
        ' <button data-action="home">Reset</button>'
  $('#categories').innerHTML = Object.entries(categories)
    .filter(([k]) => k === 'all' || source.some((s) => s.category === k) || k === f.category)
    .map(
      ([k, [name, i]]) =>
        `<button data-action="category" data-id="${k}" aria-pressed="${k === f.category}">${icon(i)}${name}</button>`,
    )
    .join('')
  $('#context').innerHTML =
    (home
      ? `<div class="suggest">${homeTips
          .slice(0, 2)
          .map((n) => `<button data-action="hint" data-id="${n}">${n}</button>`)
          .join('')}<button data-action="hills">Hill stations ↗</button></div>`
      : '') +
    (origin
      ? `<div class="scope"><span>${icon('map-pin')} ${escape(origin.state || 'Search radius')}</span><select aria-label="Radius" id="radius">${[2, 5, 10, 15, 25, 50, 100].map((v) => `<option ${v === origin.radius ? 'selected' : ''} value="${v}">${v} km</option>`).join('')}</select></div>`
      : '') +
    (options.length && (!origin || options.length > 1)
      ? `<div class="suggest">${options.map((c) => `<button data-action="city" data-id="${c.id}">${escape(c.name + ', ' + c.state + (options.filter((v) => v.name === c.name && v.state === c.state).length > 1 ? ' · ' + c.lat.toFixed(2) + '° N' : ''))}</button>`).join('')}</div>`
      : '')
  if (origin && options.length > 1) {
    const alternatives = $('#context .suggest')
    const currentChoice = alternatives?.querySelector('[data-id="' + origin.id + '"]')
    if (currentChoice) alternatives.prepend(currentChoice)
  }
  if ($('#radius')) $('#radius').onchange = (e) => nearby(origin, +e.target.value, options, true)
  pageSize = 24
  paintCards()
  $('#cards').scrollTop = 0
  atlas.display(visible, f.circuit, select, animate, origin, !!f.area)
}
function reset(extra = {}) {
  ++epoch
  clearTimeout(timer)
  filters = { ...defaults, ...extra }
  query.value = ''
  origin = null
  options = []
  $('#categories').scrollLeft = 0
  expand(false)
  render()
}
function begin() {
  clearTimeout(timer)
  $('#count').textContent = 'Finding places…'
  return ++epoch
}
function fail(ticket, e) {
  if (ticket !== epoch) return
  $('#count').textContent =
    e instanceof RangeError ? e.message : 'Places unavailable. Check your connection.'
  notify($('#count').textContent)
}
function show(rows, heading, center = null, choices = [], area = false, keep = false) {
  for (const [id, s] of pool) if (s.local && !saved.has(id)) pool.delete(id)
  for (const s of rows) if (s.local) pool.set(s.id, s)
  options = choices
  origin = center
  const carry = keep
    ? { category: filters.category, kind: filters.kind, year: filters.year, budget: filters.budget }
    : {}
  filters = { ...defaults, ...carry, results: rows, heading, area }
  $('#categories').scrollLeft = 0
  render(false)
}
async function nearby(c, radius = 15, alternates = [], keep = false) {
  const ticket = begin()
  try {
    indexData = await init()
    const point = [c.lat, c.lng]
    const rows = await around(point, radius)
    if (ticket !== epoch) return
    const list = [...sites, ...rows]
      .map((s) => ({ ...s, km: distance(point, s) }))
      .filter((s) => s.km <= radius)
    const rank = (s) => (!s.local ? -10 : special.includes(s.id) ? special.indexOf(s.id) : 20)
    list.sort((a, b) => (c.gps || c.site ? 0 : rank(a) - rank(b)) || a.km - b.km)
    if (query.value.toLowerCase() !== c.name.toLowerCase()) query.value = c.gps || c.site ? '' : c.name
    show(list, c.name, { ...c, radius }, alternates, false, keep)
  } catch (e) {
    fail(ticket, e)
  }
}
async function search() {
  const term = query.value.trim(),
    q = key(term)
  if (!q) return reset()
  const ticket = begin()
  try {
    indexData = await init()
    if (ticket !== epoch) return
    const choices = cities(term)
    if (choices[0]?.keys.includes(q))
      return nearby(
        { ...choices[0], name: term.replace(/\b[a-z]/g, (a) => a.toUpperCase()) },
        15,
        choices,
      )
    const guides = sites.filter((s) =>
      [s.title, place(s), s.state, ...s.tags].some((n) => key(n).includes(q)),
    )
    const rows = q.length >= 3 ? await lookup(term) : []
    if (!rows.length && term.includes(' ')) {
      const words = term.split(/\s+/)
      const city = cities(words[0]).find((c) => c.keys.includes(key(words[0])))
      if (city && words.slice(1).join('').length >= 2) {
        const matches = await around([city.lat, city.lng], 25)
        const rest = key(words.slice(1).join(' '))
        rows.push(
          ...matches.filter(
            (s) =>
              distance([city.lat, city.lng], s) <= 25 &&
              [s.title, s.kind, ...s.aliases].some((n) => key(n).includes(rest)),
          ),
        )
      }
    }
    if (ticket !== epoch) return
    show([...guides, ...rows], 'Search results', null, choices)
  } catch (e) {
    fail(ticket, e)
  }
}
async function inView() {
  const ticket = begin(),
    b = atlas.bounds()
  try {
    indexData = await init()
    const rows = await area([b.getSouth(), b.getWest(), b.getNorth(), b.getEast()])
    if (ticket !== epoch) return
    query.value = ''
    show([...sites.filter((s) => b.contains([s.lat, s.lng])), ...rows], 'On this map', null, [], true)
  } catch (e) {
    fail(ticket, e)
  }
}
function localDetail(s) {
  const ref =
    s.id < 0
      ? 'https://www.geonames.org/' + -s.id + '/'
      : s.id === 900001
        ? 'https://www.geonames.org/10605719/'
        : s.id === 900002
          ? 'https://www.openstreetmap.org/node/794259359'
          : s.id === 900003
            ? 'https://ayodhya.nic.in/tourist-place/ram-ki-paidi/'
            : s.id === 900004
              ? 'https://www.incredibleindia.gov.in/en/uttar-pradesh/ayodhya/kanak-bhawan'
              : 'https://www.openstreetmap.org/' +
                (s.id % 2 ? 'way' : 'node') +
                '/' +
                Math.floor(s.id / 2)
  const detail = $('#detail')
  detail.innerHTML = `<div class="local-top"><button data-action="back" class="round" title="Back to results">${icon('arrow-left')}</button>${heart(s)}</div>
 <div class="info"><div class="mark ${s.category}">${icon(categories[s.category][1])}</div>
 <p>${escape(label(s))}${s.km != null ? ' · ' + kmText(s.km) + ' from search centre' : ''}</p><h2>${escape(s.title)}</h2>
 <p>${escape(note[s.id] || [s.city ? 'Near ' + s.city : '', s.state].filter(Boolean).join(', '))}</p>
 <div class="row"><button data-action="route">${icon('navigation')}Directions</button>
 <button data-action="around" data-id="${s.id}">${icon('compass')}Explore nearby</button></div>
 <p>${s.lat}°, ${s.lng}°</p><p><a href="${ref}" target="_blank" rel="noopener">View source ↗</a></p>
 <p>Map location is approximate. Check access and opening hours locally.</p></div>
 <div class="sticky"><a class="primary" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=hotels%20near%20${s.lat}%2C${s.lng}">${icon('bed-double')}Find nearby stays ↗</a></div>`
  detail.scrollTop = 0
  atlas.focusSite(s)
}
function select(s) {
  current = s
  expand(false)
  $('#browse').hidden = true
  const detail = $('#detail')
  detail.hidden = false
  if (s.local) return localDetail(s)
  detail.innerHTML = `<div class="hero"><img src="${photo(s)}" alt="${s.title}">
    <button data-action="back" class="round" title="Back to destinations">${icon('arrow-left')}</button>${heart(s)}
    <span class="caption"><strong>${place(s)}</strong><small>${icon('map-pin')}${s.state}</small></span></div>
    <div class="info"><h2>${s.title}</h2><p>${s.desc}</p>
    <button class="explore" data-action="around" data-id="${s.id}">${icon('compass')}Explore places nearby ${icon('arrow-right')}</button>
    <div class="row"><button data-action="audio">${icon('headphones')}Listen</button><button data-action="route">${icon('navigation')}Directions</button></div>
    <p><b>Best time</b> · ${s.bestTime}<br><b>Elevation</b> · ${s.altitude}</p>
    <details><summary>History & visiting hours</summary><p>${s.history}</p><p>${s.darshanTimings}</p></details></div>
    <div class="sticky"><button class="primary" data-action="stays" data-id="${s.id}">Nearby stays from ${money(price(s))} ${icon('arrow-right')}</button></div>`
  detail.scrollTop = 0
  atlas.focusSite(s)
}
function modal(title, body) {
  dialog.innerHTML = `<div class="heading"><h2 id="dialog-title">${title}</h2><button data-action="close" class="round" aria-label="Close">${icon('x')}</button></div>${body}`
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
function stays(s) {
  const q = encodeURIComponent(place(s) + ', ' + s.state)
  modal(
    'Stays near ' + place(s),
    `<p>These stays and nightly rates are examples. Check current availability and prices on a booking site.</p>` +
      [...s.stays]
        .sort((a, b) => a.price - b.price)
        .map(
          (h) => `<section class="hotel">
    <h3>${h.name}</h3><small>★ ${h.rating} · ${h.distance}</small>
    <p>${h.amenities.join(' · ')}</p>
    <b>${money(h.price)} / night</b></section>`,
        )
        .join('') +
      `<a class="primary" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=hotels%20near%20${q}">Find hotels on Google Maps ${icon('arrow-right')}</a>` +
      `<p class="links"><a href="https://www.booking.com/searchresults.html?ss=${q}" target="_blank" rel="noopener">Booking.com</a> · <a href="https://www.makemytrip.com/hotels/hotel-listing/?searchText=${q}" target="_blank" rel="noopener">MakeMyTrip</a> · <a target="_blank" rel="noopener" href="https://www.redbus.in/bus-tickets/search?toCity=${q}">RedBus</a></p>`,
  )
}
function filterDialog() {
  const kinds = new Set((filters.results || []).map((s) => s.kind).filter(Boolean))
  if (filters.kind) kinds.add(filters.kind)
  const typeSelect = kinds.size
    ? `<label>Type of place<select name="kind"><option value="">Any type</option>${[...kinds]
        .sort()
        .map(
          (kind) =>
            `<option value="${escape(kind)}" ${kind === filters.kind ? 'selected' : ''}>${escape(label({ kind }))}</option>`,
        )
        .join('')}</select></label>`
    : ''

  modal(
    'Refine your search',
    `<form id="refine">${typeSelect}
    <p>Era and price filters apply to guides with this information.</p><label>Places dating back to or before <output id="era"></output>
    <input type="range" name="year" min="-5000" max="2026" value="${filters.year}"></label>
    <label>Maximum starting price per night<select name="budget">${[Infinity, 1500, 2000, 2500, 3000].map((n) => `<option value="${n}" ${n === filters.budget ? 'selected' : ''}>${isFinite(n) ? money(n) : 'Any price'}</option>`).join('')}</select></label>
    <button class="primary">Apply filters</button></form>`,
  )
  const form = $('#refine')
  form.year.oninput = () =>
    ($('#era').textContent = Math.abs(form.year.value) + (form.year.value < 0 ? ' BCE' : ' CE'))
  form.year.oninput()
  form.onsubmit = (e) => {
    e.preventDefault()
    if (form.kind) {
      filters.kind = form.kind.value
      if (filters.kind) filters.category = 'all'
    }
    filters.year = +form.year.value
    filters.budget = +form.budget.value
    dialog.close()
    render()
  }
}
function circuits() {
  modal(
    'Explore circuits',
    `<p>Preview a suggested route and explore its destinations. Lines are illustrative.</p>` +
      CIRCUITS.map(
        (c, i) =>
          `<button class="circuit" data-action="circuit" data-id="${i}"><img alt="" src="${photo(byId(c.sites[0]))}"><span>${c.title}<small>${c.distance} · ${c.duration}</small></span>${icon('chevron-right')}</button>`,
      ).join(''),
  )
}
function planner() {
  const options = CIRCUITS.map(
    (c, i) => `<option value="${i}" ${filters.circuit === c ? 'selected' : ''}>${c.title}</option>`,
  ).join('')
  modal(
    'Plan a trip',
    `<form id="planner"><label>Leaving from<input name="origin" required maxlength="70" value="Delhi"></label>
    <label>Choose a circuit<select name="trip">${options}</select></label>
    <div class="row"><label>Days<input name="days" type="number" value="5" min="2" max="14" required></label>
    <label>Stay budget<select name="rate"><option value="1600">Budget</option><option value="2400" selected>Comfort</option><option value="4500">Premium</option></select></label></div>
    <button class="primary">Build itinerary ${icon('sparkles')}</button></form>`,
  )
  $('#planner').onsubmit = (e) => {
    e.preventDefault()
    const { trip, days, origin, rate } = e.target
    const c = CIRCUITS[trip.value]
    const stops = c.stops
    const nights = days.value - 1
    const itinerary = Array.from({ length: +days.value }, (_, i) => {
      const start = Math.floor((i * stops.length) / days.value)
      const end = Math.floor(((i + 1) * stops.length) / days.value)
      return (
        'Day ' +
        (i + 1) +
        ' · ' +
        (end === start ? 'Explore ' + stops[start] : stops.slice(start, end).join(' → '))
      )
    })
    planText = `From ${origin.value} · ${c.title}\n${nights} nights · ${money(nights * rate.value)} estimated stay cost\n\n${itinerary.join('\n')}`
    modal(
      'Your trip outline',
      `<p id="outline"></p><p>Sample schedule for listed places. Check travel times before booking.</p><div class="row"><button data-action="copy">${icon('copy')}Copy</button><button class="primary" data-action="circuit" data-id="${trip.value}">View on map</button></div>`,
    )
    $('#outline').textContent = planText
  }
}
async function directions() {
  const { lat, lng } = current
  modal(
    'Directions to ' + place(current),
    `<p id="distance">Finding your location for a driving estimate…</p><a class="primary" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving">Open Google Maps ${icon('navigation')}</a>`,
  )
  const output = $('#distance')
  const controller = (routeRequest = new AbortController())
  try {
    const [y, x] = await locate()
    if (controller.signal.aborted) return
    const timeout = setTimeout(() => controller.abort(), 12000)
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${x},${y};${lng},${lat}?overview=false`,
      { signal: controller.signal },
    )
    const [r] = (await res.json()).routes
    clearTimeout(timeout)
    output.textContent = `${Math.round(r.distance / 1000)} km · Approx. ${Math.round(r.duration / 60)} minutes by road`
  } catch {
    output.textContent = 'Driving estimate unavailable. Choose a starting point in Google Maps.'
  }
}
function audio() {
  modal(
    'Audio guide',
    `<h3>${current.title}</h3><p>${current.desc} ${current.history}</p><div class="row"><select aria-label="Playback speed" id="speed"><option value=".8">0.8×</option><option value="1" selected>1×</option><option value="1.2">1.2×</option></select><button class="primary" id="play">Play guide</button></div>`,
  )
  const play = $('#play')
  if (!window.speechSynthesis) {
    play.disabled = true
    play.textContent = 'Audio unavailable'
    return
  }
  play.onclick = () => {
    if (speech) {
      speech = null
      speechSynthesis.cancel()
      play.textContent = 'Play guide'
      return
    }
    const voice = (speech = new SpeechSynthesisUtterance(
      current.title + '. ' + current.desc + ' ' + current.history,
    ))
    voice.lang = 'en-IN'
    voice.rate = +$('#speed').value
    voice.onend = voice.onerror = (e) => {
      if (speech === voice) {
        speech = null
        play.textContent = e.error ? 'Retry audio' : 'Play guide'
      }
    }
    play.textContent = 'Stop'
    speechSynthesis.speak(voice)
  }
  $('#speed').onchange = () => {
    if (speech) {
      play.click()
      play.click()
    }
  }
}
dialog.onclose = () => {
  routeRequest?.abort()
  if (speech) {
    speech = null
    speechSynthesis.cancel()
  }
}
dialog.onclick = (e) => {
  if (e.target === dialog && !dialog.matches(':hover')) dialog.close()
}
query.oninput = () => {
  ++epoch
  clearTimeout(timer)
  expand(true)
  timer = setTimeout(search, 180)
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !dialog.open && current) {
    back()
    atlas.fit()
  }
})
for (const type of ['pointerover', 'pointerout'])
  $('#cards').addEventListener(type, (e) => {
    const card = e.target.closest('article')
    if (card && !card.contains(e.relatedTarget))
      atlas.highlight(+card.dataset.site, type === 'pointerover')
  })
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-action]')
  if (!b) return
  const { action, id } = b.dataset
  switch (action) {
    case 'home':
      reset()
      break
    case 'theme':
      persist('bd_theme', document.body.classList.toggle('dark') ? 'dark' : 'light')
      theme()
      break
    case 'category':
      ++epoch
      filters.kind = ''
      filters.category = id
      render()
      $('#categories [aria-pressed=true]').scrollIntoView({ block: 'nearest', inline: 'nearest' })
      break
    case 'more': {
      const row = $('#categories')
      row.scrollLeft = row.scrollLeft + row.clientWidth >= row.scrollWidth - 2 ? 0 : row.scrollLeft + 190
      break
    }
    case 'saved':
      reset({ saved: !filters.saved })
      break
    case 'save':
      if (saved.has(+id)) saved.delete(+id)
      else saved.add(+id)
      persist('bd_saved', JSON.stringify([...saved]))
      persist(
        'bd_cells',
        JSON.stringify([
          ...new Set(
            [...saved]
              .map(byId)
              .filter((s) => s?.local)
              .map(cell),
          ),
        ]),
      )
      if (filters.saved) render()
      else syncSaved()
      break
    case 'select':
      clearTimeout(timer)
      ++epoch
      select(byId(id))
      break
    case 'back':
      back()
      atlas.fit()
      break
    case 'stays':
      stays(byId(id))
      break
    case 'filters':
      filterDialog()
      break
    case 'circuits':
      circuits()
      break
    case 'circuit':
      dialog.close()
      reset({ circuit: CIRCUITS[id] })
      break
    case 'area':
      await inView()
      break
    case 'hint':
      dialog.close()
      query.value = id
      await search()
      break
    case 'credits':
      modal(
        'About these places',
        `<p>The 35 guides include example stays and prices. City searches add community-mapped sites. Nearby labels use the nearest indexed town, which can be across a district or state line.</p><p>Pins are approximate and may include private sites, duplicates or outdated entries. Check local access before visiting. Distances are straight lines.</p><p>Location is optional. Nearby calculations run in your browser. Online map tiles reveal the visible area to the tile provider. Directions sends coordinates to the routing service.</p><p>Adapted from © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> via Geofabrik and <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a> (CC BY 4.0). Atlas database under <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL 1.0</a>.</p>`,
      )
      break
    case 'hills':
      modal(
        'Hill stations',
        '<p>Choose a town to see places within 15 km.</p>' +
          Object.entries(hills)
            .map(
              ([region, towns]) =>
                `<section class="hill-region"><h3>${region}</h3><div class="hill-list">${towns.map((n) => `<button data-action="hint" data-id="${n}">${icon('mountain')}${n}</button>`).join('')}</div></section>`,
            )
            .join(''),
      )
      break
    case 'city':
      await nearby(indexData.cities[+id])
      break
    case 'near':
    case 'locate': {
      const ticket = begin()
      try {
        const [lat, lng] = await locate()
        if (ticket === epoch) await nearby({ lat, lng, name: 'Near me', gps: true }, 10)
      } catch {
        if (ticket === epoch) {
          render(false)
          notify('Location unavailable. Search by city instead.')
        }
      }
      break
    }
    case 'around': {
      const s = byId(id)
      await nearby(
        { lat: s.lat, lng: s.lng, name: place(s), state: s.state, site: true },
        s.local ? 5 : 15,
      )
      break
    }
    case 'load':
      const scrollBefore = $('#cards').scrollTop
      pageSize += 24
      paintCards()
      $('#cards').scrollTop = scrollBefore
      break
    case 'mobile':
      expand(!document.body.classList.contains('expanded'))
      break
    case 'plan':
      planner()
      break
    case 'route':
      directions()
      break
    case 'audio':
      audio()
      break
    case 'copy':
      try {
        await navigator.clipboard.writeText(planText)
        b.textContent = 'Copied'
      } catch {
        b.textContent = 'Select text to copy'
      }
      break
    case 'close':
      dialog.close()
      break
    default:
      atlas.mapAction(action)
  }
})
expand(false)
render(false)

async function boot() {
  try {
    indexData = await init()
    if (!epoch) render(false)
    let keys = []
    try {
      keys = JSON.parse(localStorage.getItem('bd_cells') || '[]')
    } catch {}
    for (const i of keys.filter(Number.isInteger)) {
      for (const s of await readCell(i)) if (saved.has(s.id)) pool.set(s.id, s)
    }
    if (filters.saved) render(false)
  } catch {
    notify('Local catalogue unavailable. Showing guides.')
  }
}
boot()
