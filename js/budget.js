import { $, money, price } from './ui.js'

export const origins = {
  Delhi: [28.61, 77.21],
  Mumbai: [19.08, 72.88],
  Bengaluru: [12.97, 77.59],
  Kolkata: [22.57, 88.36],
  Chennai: [13.08, 80.27],
  Hyderabad: [17.39, 78.49],
  Ahmedabad: [23.02, 72.57],
  Pune: [18.52, 73.86],
  Jaipur: [26.91, 75.79],
  Lucknow: [26.85, 80.95],
  Chandigarh: [30.73, 76.78],
  Kochi: [9.93, 76.27],
}
const initial = { city: 'Delhi', limit: 10000, days: 4, daily: 600, rate: 3 }

export function estimate(site, trip, nightly = price(site)) {
  const origin = L.latLng(origins[trip.city])
  const km = Math.round((2 * origin.distanceTo([site.lat, site.lng])) / 1000)
  const travel = Math.round(km * trip.rate)
  const lodging = (trip.days - 1) * nightly
  const spending = trip.days * trip.daily
  return { km, travel, lodging, spending, total: travel + lodging + spending }
}

export function breakdown(site, trip) {
  const { km, travel, lodging, spending, total } = estimate(site, trip)
  return `<section class="costs">
    <strong>${trip.days} days from ${trip.city} · Solo</strong>
    <div>Round trip · ${km} km × ${money(trip.rate)}<b>${money(travel)}</b></div>
    <div>${trip.days - 1} night${trip.days === 2 ? '' : 's'} × ${money(price(site))}<b>${money(lodging)}</b></div>
    <div>Daily costs × ${trip.days}<b>${money(spending)}</b></div>
    <div>Estimated total<b>${money(total)}</b></div>
    <strong>${money(trip.limit - total)} left in your budget</strong>
    <small>Uses twice the straight-line distance and the lowest sample stay rate. Actual fares, taxes and route lengths vary.</small>
  </section>`
}

export function budgetDialog(modal, active, sites, apply) {
  const trip = active || initial
  modal(
    'Where can I go?',
    `<form id="trip-form">
    <p>Compare solo trips to individual destinations in your current results.</p>
    <label>Leaving from<select name="city">${Object.keys(origins)
      .map((city) => `<option ${city === trip.city ? 'selected' : ''}>${city}</option>`)
      .join('')}</select></label>
    <div class="row">
      <label>Trip budget (₹)<input name="limit" type="number" min="1" max="10000000" required value="${trip.limit}"></label>
      <label>Days<input name="days" type="number" min="2" max="30" required value="${trip.days}"></label>
    </div>
    <div class="row">
      <label>Food & local travel (₹/day)<input name="daily" type="number" min="0" max="100000" required value="${trip.daily}"></label>
      <label>Return travel rate (₹/km)<input name="rate" type="number" min="0" max="1000" step="0.01" required value="${trip.rate}"></label>
    </div>
    <p>Estimates use the cheapest sample room and twice the straight-line distance. Adjust the example rates for your trip.</p>
    <output aria-live="polite"></output>
    <button class="primary">Show destinations</button>
    ${active ? '<button type="button" id="clear-trip">Clear trip budget</button>' : ''}
  </form>`,
  )
  const form = $('#trip-form')
  const read = () => ({
    city: form.city.value,
    limit: +form.limit.value,
    days: +form.days.value,
    daily: +form.daily.value,
    rate: +form.rate.value,
  })
  form.oninput = () => {
    const output = form.querySelector('output')
    if (!form.checkValidity()) {
      output.textContent = 'Check the values above.'
      return
    }
    const draft = read()
    const totals = sites.map((site) => estimate(site, draft).total)
    const matches = totals.filter((total) => total <= draft.limit).length
    output.textContent = totals.length
      ? `${matches} of ${totals.length} within budget · From ${money(Math.min(...totals))}`
      : 'No places match your other filters.'
  }
  form.oninput()
  form.onsubmit = (e) => {
    e.preventDefault()
    apply(read())
  }
  if (active) $('#clear-trip').onclick = () => apply(null)
}
