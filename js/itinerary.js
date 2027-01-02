// The final leg returns to the departure city. Each destination adds one night.
export function summarize(stops, legs, rate, daily) {
  if (!stops.length || legs.length !== stops.length + 1) throw new Error('Incomplete route')
  const stays = stops.map((s) => s.stays.reduce((best, h) => (h.price < best.price ? h : best)))
  const lodging = stays.reduce((sum, h) => sum + h.price, 0)
  const distance = legs.reduce((sum, l) => sum + l.distance, 0)
  const seconds = legs.reduce((sum, l) => sum + l.duration, 0)
  const travel = Math.round((distance / 1000) * rate)
  const spending = legs.length * daily
  return { stays, lodging, distance, seconds, travel, spending, total: travel + lodging + spending }
}

export function decodeTrip(hash, origins, sites) {
  const params = new URLSearchParams(hash.slice(1))
  const ids = params.get('trip')?.split(',') || []
  const stops = ids.map((id) => sites.find((s) => String(s.id) === id))
  const city = params.get('from')
  const rate = Number(params.get('rate'))
  const daily = Number(params.get('daily'))
  if (
    !Object.hasOwn(origins, city) ||
    !ids.length ||
    stops.some((s) => !s) ||
    new Set(ids).size !== ids.length ||
    !params.get('rate') ||
    !params.get('daily') ||
    !Number.isFinite(rate) ||
    rate < 0 ||
    rate > 1000 ||
    !Number.isInteger(daily) ||
    daily < 0 ||
    daily > 100000
  )
    return null
  return { city, stops, rate, daily }
}

export async function roads(points, signal) {
  const coordinates = points.map(([lat, lng]) => lng + ',' + lat).join(';')
  const response = await fetch(
    'https://router.project-osrm.org/route/v1/driving/' +
      coordinates +
      '?overview=full&geometries=geojson',
    { signal },
  )
  if (!response.ok) throw new Error('Routing unavailable')
  const result = await response.json()
  const route = result.routes?.[0]
  if (
    result.code !== 'Ok' ||
    route?.legs?.length !== points.length - 1 ||
    !route.legs.every(
      (l) =>
        Number.isFinite(l.distance) && Number.isFinite(l.duration) && l.distance >= 0 && l.duration >= 0,
    ) ||
    !route.geometry?.coordinates?.length
  )
    throw new Error('No complete driving route')
  const line = route.geometry.coordinates.map(([lng, lat]) => {
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) throw new Error('Invalid geometry')
    return [lat, lng]
  })
  return { line, legs: route.legs, offsets: result.waypoints?.map((p) => p.distance) || [] }
}
