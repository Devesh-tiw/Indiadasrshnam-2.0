import { $, icon, photo, place, money, notify } from './ui.js'
import { origins } from './budget.js'
import { journeyMap } from './map.js'
import { decodeTrip, roads, summarize } from './itinerary.js'

const km = (metres) => (metres / 1000).toLocaleString('en-IN', { maximumFractionDigits: 1 }) + ' km'
function time(seconds) {
  const minutes = Math.round(seconds / 60)
  return Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'm'
}

export function createJourney(sites, exit, circuits) {
  const panel = $('#journey')
  let city = 'Delhi',
    stops = [],
    rate = 3,
    daily = 600,
    request,
    result
  const sorted = [...sites].sort((a, b) => place(a).localeCompare(place(b)))
  function invalidate() {
    request?.abort()
    request = null
    result = null
    if (location.hash.startsWith('#trip='))
      history.replaceState(null, '', location.pathname + location.search)
  }
  function add(site) {
    if (stops.includes(site)) {
      notify(place(site) + ' is already in your trip')
      return
    }
    invalidate()
    stops.push(site)
    draw(true)
    notify('Added ' + place(site))
  }
  function stopRow(site, i) {
    const move = (action, label, symbol, disabled = false) =>
      `<button type="button" data-step="${action}" data-index="${i}" aria-label="${label} ${place(site)}" ${disabled ? 'disabled' : ''}>${symbol}</button>`
    return `<li><img alt="" src="${photo(site)}"><strong>${i + 1}. ${place(site)}</strong>
      ${move('up', 'Move up', '↑', !i)}${move('down', 'Move down', '↓', i === stops.length - 1)}${move('remove', 'Remove', icon('x'))}</li>`
  }
  function draw(keep = false) {
    const scroll = keep ? panel.scrollTop : 0
    panel.innerHTML = `<div class="heading"><button class="round" data-step="exit" aria-label="Back to discovery">${icon('arrow-left')}</button>
      <h2>My journey</h2><button data-step="circuits">Use circuit</button></div>
      <p>Tap map pins or pick a stop below. Spend one night at each stop, then return home.</p>
      <form id="route-form">
      <label>Start and return<select name="city">${Object.keys(origins)
        .map((c) => `<option ${c === city ? 'selected' : ''}>${c}</option>`)
        .join('')}</select></label>
      <ol>${stops.map(stopRow).join('')}</ol>
      <select aria-label="Add a stop" name="destination"><option value="">＋ Add a stop</option>${sorted
        .filter((s) => !stops.includes(s))
        .map((s) => `<option value="${s.id}">${place(s)} · ${s.state}</option>`)
        .join('')}</select>
      <div class="row"><label>Travel (₹/km)<input required type="number" name="rate" min="0" max="1000" step="0.01" value="${rate}"></label>
      <label>Daily costs (₹)<input required type="number" name="daily" min="0" max="100000" value="${daily}"></label></div>
      <small>Solo estimate using sample room rates. Calculating sends the stop coordinates to OSRM.</small>
      <button class="primary" ${stops.length ? '' : 'disabled'}>${icon('route')}Calculate route</button>
      </form><div id="route-result" aria-live="polite"></div>`
    const form = $('#route-form')
    form.city.onchange = () => {
      city = form.city.value
      invalidate()
      draw(false)
    }
    form.destination.onchange = () => {
      if (form.destination.value) add(sites.find((s) => s.id === +form.destination.value))
    }
    form.oninput = () => {
      if (!form.checkValidity()) {
        $('#route-result').replaceChildren()
        return
      }
      rate = +form.rate.value
      daily = +form.daily.value
      if (result) showResult()
    }
    form.onsubmit = (e) => {
      e.preventDefault()
      calculate()
    }
    journeyMap(sites, stops, origins[city], null, add, keep)
    panel.scrollTop = scroll
  }
  async function calculate() {
    if (!stops.length) return
    const form = $('#route-form')
    const button = form.querySelector('button.primary')
    request?.abort()
    result = null
    const controller = (request = new AbortController())
    const timer = setTimeout(() => controller.abort(), 15000)
    button.disabled = true
    button.textContent = 'Finding roads…'
    $('#route-result').replaceChildren()
    const origin = origins[city]
    const points = [origin, ...stops.map((s) => [s.lat, s.lng]), origin]
    try {
      const route = await roads(points, controller.signal)
      if (request !== controller) return
      result = route
    } catch {
      if (request !== controller) return
      result = {
        legs: points
          .slice(1)
          .map((end, i) => ({ distance: L.latLng(points[i]).distanceTo(end), duration: 0 })),
        offsets: [],
      }
    } finally {
      clearTimeout(timer)
    }
    request = null
    button.disabled = false
    button.textContent = 'Recalculate route'
    journeyMap(sites, stops, origin, result.line, add, true)
    if (form.checkValidity()) {
      showResult()
      panel.scrollTop = $('#route-result').offsetTop - 12
    }
  }
  function showResult() {
    const { legs, line, offsets } = result
    const summary = summarize(stops, legs, rate, daily)
    const { distance, seconds, travel, spending, lodging, total } = summary
    const labels = [city, ...stops.map(place), city]
    const days = legs
      .map((leg, i) => {
        const hotel = summary.stays[i]
        return `<section class="journey-day"><strong>Day ${i + 1} · ${labels[i]} → ${labels[i + 1]}</strong>
        <small>${km(leg.distance)}${line ? ' · ' + time(leg.duration) + ' driving' : ' straight line'}</small>
        ${hotel ? `<p>${hotel.name} · ${money(hotel.price)}</p><button data-action="stays" data-id="${stops[i].id}">Compare nearby stays ${icon('arrow-right')}</button>` : '<small>Return home</small>'}</section>`
      })
      .join('')
    $('#route-result').innerHTML = `<div class="costs">
      <strong>${legs.length} days · ${km(distance)}${line ? ' · ' + time(seconds) + ' driving' : ' straight line'}</strong>
      ${line ? '' : '<p>Road routing unavailable. Dashed lines and costs use straight-line distances. Driving time is unknown.</p>'}
      ${offsets.some((d) => d > 1000) ? '<p>Some stops are over 1 km from a routed road. Check the final approach.</p>' : ''}
      <div>Travel<b>${money(travel)}</b></div><div>Sample stays<b>${money(lodging)}</b></div>
      <div>Daily expenses<b>${money(spending)}</b></div><div>Estimated trip<b>${money(total)}</b></div>
      <small>Draft schedule. Check road access, driving hours and actual rates before booking.</small></div>
      <button class="primary" data-step="share">${icon('copy')}Copy trip link</button>
      <div id="share-status" role="status"></div>${days}`
  }
  async function share() {
    const url = new URL(location.href)
    url.hash = new URLSearchParams({ trip: stops.map((s) => s.id).join(','), from: city, rate, daily })
    const status = $('#share-status')
    try {
      await navigator.clipboard.writeText(url.href)
      status.textContent = 'Link copied. Open it to reload the stops and rates.'
    } catch {
      const field = document.createElement('input')
      field.readOnly = true
      field.value = url.href
      field.setAttribute('aria-label', 'Trip link')
      status.replaceChildren(field)
      field.select()
    }
    if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
      status.append(' Local preview link. Host the site to share across devices.')
  }
  panel.onclick = (e) => {
    const b = e.target.closest('[data-step]')
    if (!b) return
    const { step, index } = b.dataset
    if (step === 'exit') return exit()
    if (step === 'circuits') return circuits()
    if (step === 'share') return share()
    invalidate()
    const i = +index
    const [site] = stops.splice(i, 1)
    if (step !== 'remove') stops.splice(i + (step === 'up' ? -1 : 1), 0, site)
    draw(true)
  }
  function open(start, budget) {
    if (!stops.length && budget) ({ city, rate, daily } = budget)
    if (start && !stops.includes(start)) stops.push(start)
    $('#browse').hidden = true
    panel.hidden = false
    document.body.classList.add('planning')
    draw()
  }
  return {
    get active() {
      return !panel.hidden
    },
    open,
    close() {
      if (panel.hidden) return
      invalidate()
      panel.hidden = true
      document.body.classList.remove('planning')
    },
    load(hash) {
      const state = decodeTrip(hash, origins, sites)
      if (!state) return false
      request?.abort()
      request = result = null
      ;({ city, stops, rate, daily } = state)
      open()
      return true
    },
  }
}
