import { DESTINATIONS, CIRCUITS } from '../src/data/destinations.js'
import { $, icon, categories, money, price, photo, place, notify, locate } from './ui.js'
import * as atlas from './map.js'
import { createJourney } from './journey.js'
import { budgetDialog, estimate, breakdown } from './budget.js'

const featured = [201, 105, 401, 204, 103, 402, 501, 115, 119, 117, 61, 110]
const sites = [
  ...new Set([...featured.map((id) => DESTINATIONS.find((s) => s.id === id)), ...DESTINATIONS]),
]
const byId = (id) => sites.find((s) => s.id === Number(id))
const dialog = $('dialog')
const query = $('#query')
const journey = createJourney(sites, () => render(), planner)
const defaults = {
  category: 'all',
  year: 2026,
  budget: Infinity,
  trip: null,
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
  saved = new Set(JSON.parse(localStorage.getItem('bd_saved'))?.filter(byId))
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
  `<button class="heart" data-action="save" data-id="${s.id}" aria-label="Save ${place(s)}" aria-pressed="${saved.has(s.id)}">${icon('heart')}</button>`
function syncSaved() {
  $('#saved b').textContent = saved.size || ''
  $('#saved').setAttribute('aria-pressed', filters.saved)
  document
    .querySelectorAll('.heart')
    .forEach((b) => b.setAttribute('aria-pressed', saved.has(+b.dataset.id)))
}
function card(s) {
  const trip = filters.trip
  const rate = trip
    ? `Est. <b>${money(estimate(s, trip).total)}</b> / trip`
    : `Stays from <b>${money(price(s))}</b> / night`
  return `<article data-site="${s.id}">
    <button class="cover" data-action="select" data-id="${s.id}">
      <img src="${photo(s)}" alt="">
      <span class="tag">${icon(categories[s.category][1])}${categories[s.category][0]}</span>
      <span class="caption"><strong>${place(s)}</strong><small>${icon('map-pin')}${s.state}</small></span>
      <span class="rating">${icon('star')}${s.rating.toFixed(1)}</span>
    </button>${heart(s)}
    <button class="deal" data-action="${trip ? 'cost' : 'stays'}" data-id="${s.id}">${icon(trip ? 'banknote' : 'bed-double')}<span>${rate}</span><em>${trip ? 'Breakdown' : 'View stays'} ${icon('arrow-right')}</em></button>
  </article>`
}
function expand(value) {
  document.body.classList.toggle('expanded', value)
  $('#mobile').innerHTML = value
    ? icon('map') + 'Map'
    : icon('list') + (journey.active ? 'Trip' : current ? 'Details' : 'List')
}
function back() {
  current = null
  expand(document.body.classList.contains('expanded'))
  $('#browse').hidden = false
  $('#detail').hidden = true
  $('#detail').replaceChildren()
  atlas.focusSite(null)
}
function candidates() {
  const f = filters
  const term = query.value.trim().toLowerCase()
  const source = f.circuit ? f.circuit.sites.map(byId) : sites
  return source.filter(
    (s) =>
      (!f.saved || saved.has(s.id)) &&
      (!f.area || f.area.contains([s.lat, s.lng])) &&
      (f.category === 'all' || f.category === s.category) &&
      s.era <= f.year &&
      price(s) <= f.budget &&
      [s.title, s.state, place(s), ...s.tags].some((v) => v.toLowerCase().includes(term)),
  )
}
function render(animate = true) {
  journey.close()
  back()
  const f = filters
  const term = query.value.trim()
  visible = candidates()
  if (f.trip) {
    const cost = (s) => estimate(s, f.trip).total
    visible = visible.filter((s) => cost(s) <= f.trip.limit)
    if (!f.circuit) visible.sort((a, b) => cost(a) - cost(b))
  }
  $('#trip-budget').setAttribute('aria-pressed', Boolean(f.trip))
  const limited = f.year < 2026 || isFinite(f.budget)
  $('h1').textContent = f.circuit?.badge || (f.saved ? 'Saved places' : 'Discover India')
  $('.heading [data-action=filters]').classList.toggle('active', limited)
  $('#count').innerHTML =
    `${visible.length} destination${visible.length === 1 ? '' : 's'}` +
    (f.trip
      ? ` · ${f.trip.days} days · ${money(f.trip.limit)}`
      : f.circuit
        ? ` · ${f.circuit.distance} · ${f.circuit.duration}`
        : ' · Sample stay prices') +
    (f.trip || limited || f.area || term || f.saved || f.circuit || f.category !== 'all'
      ? ' <button data-action="home">Reset</button>'
      : '')
  $('#categories').innerHTML = Object.entries(categories)
    .map(
      ([key, [name, i]]) =>
        `<button data-action="category" data-id="${key}" aria-pressed="${f.category === key}">${icon(i)}${name}</button>`,
    )
    .join('')
  const route = f.circuit ? `<p class="stops">${f.circuit.stops.join(' → ')}</p>` : ''
  $('#cards').innerHTML =
    route +
    (visible.map(card).join('') ||
      `<div class="empty"><h2>${f.saved && !saved.size ? 'No saved places yet' : 'No matching places'}</h2><p>${f.saved && !saved.size ? 'Tap a heart to save a destination.' : 'Try another search or reset the filters.'}</p><button class="primary" data-action="home">Explore India</button></div>`)
  $('#cards').scrollTop = 0
  syncSaved()
  atlas.display(visible, f.circuit, select, animate)
}
function reset(extra = {}) {
  filters = { ...defaults, ...extra }
  query.value = ''
  $('#categories').scrollLeft = 0
  expand(false)
  render()
}
function select(s) {
  current = s
  expand(false)
  $('#browse').hidden = true
  const detail = $('#detail')
  detail.hidden = false
  detail.innerHTML = `<div class="hero"><img src="${photo(s)}" alt="${s.title}">
    <button data-action="back" class="round" title="Back to destinations">${icon('arrow-left')}</button>${heart(s)}
    <span class="caption"><strong>${place(s)}</strong><small>${icon('map-pin')}${s.state}</small></span></div>
    <div class="info"><h2>${s.title}</h2>${filters.trip ? breakdown(s, filters.trip) : ''}<p>${s.desc}</p>
    <div class="row"><button data-action="audio">${icon('headphones')}Listen</button><button data-action="route">${icon('navigation')}Directions</button></div>
    <div class="row"><button data-action="plan">${icon('route')}Add to journey</button></div>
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
    <b>${money(h.price)} / night</b>${filters.trip ? `<small>Trip estimate ${money(estimate(s, filters.trip, h.price).total)} · ${estimate(s, filters.trip, h.price).total > filters.trip.limit ? 'Over budget' : 'Within budget'}</small>` : ''}</section>`,
        )
        .join('') +
      `<a class="primary" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=hotels%20near%20${q}">Find hotels on Google Maps ${icon('arrow-right')}</a>` +
      `<p class="links"><a href="https://www.booking.com/searchresults.html?ss=${q}" target="_blank" rel="noopener">Booking.com</a> · <a href="https://www.makemytrip.com/hotels/hotel-listing/?searchText=${q}" target="_blank" rel="noopener">MakeMyTrip</a> · <a target="_blank" rel="noopener" href="https://www.redbus.in/bus-tickets/search?toCity=${q}">RedBus</a></p>`,
  )
}
function filterDialog() {
  modal(
    'Refine your search',
    `<form id="refine">
    <label>Places dating back to or before <output id="era"></output>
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
  filters.area = null
  expand(true)
  render(false)
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !dialog.open && journey.active) return render()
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
      if (filters.saved) render()
      else syncSaved()
      break
    case 'select':
      select(byId(id))
      break
    case 'back':
      back()
      atlas.fit()
      break
    case 'stays':
      stays(byId(id))
      break
    case 'budget':
      budgetDialog(modal, filters.trip, candidates(), (trip) => {
        filters.trip = trip
        dialog.close()
        render()
      })
      break
    case 'cost':
      modal(
        place(byId(id)),
        breakdown(byId(id), filters.trip) +
          `<div class="row"><button data-action="budget">Edit budget</button><button class="primary" data-action="stays" data-id="${id}">View stays</button></div>`,
      )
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
      filters.area = atlas.bounds()
      render()
      break
    case 'mobile':
      expand(!document.body.classList.contains('expanded'))
      break
    case 'plan':
      if (!journey.active) {
        const start = current
        back()
        journey.open(start, filters.trip)
      }
      expand(false)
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
function loadJourney() {
  if (location.hash.startsWith('#trip=')) {
    back()
    if (!journey.load(location.hash)) {
      notify('Invalid trip link. Check the stops and try again.')
      render()
    }
    expand(false)
  }
}
window.addEventListener('hashchange', loadJourney)
loadJourney()
