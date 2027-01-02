import { $, place, photo, reduced, locate, notify } from './ui.js'

const map = L.map('map', {
  zoomControl: false,
  zoomAnimation: false,
  zoomSnap: 0.15,
  minZoom: 2,
  maxZoom: 17,
  attributionControl: true,
}).setView([22, 79], 5)
map.attributionControl.setPrefix('<a href="https://leafletjs.com/">Leaflet</a>')
// Keep an outline behind the online tiles for presentations with unreliable Wi-Fi.
const base = map.createPane('outline')
base.style.zIndex = 150
base.style.pointerEvents = 'none'
fetch('./vendor/land.json')
  .then((r) => r.json())
  .then((land) => {
    L.geoJSON(land, {
      pane: 'outline',
      interactive: false,
      stroke: false,
      fillColor: '#f5f3e9',
      fillOpacity: 1,
    }).addTo(map)
  })
  .catch(() => notify('Offline outline unavailable'))
const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(map)
let loaded = false
tiles.on('tileload', () => (loaded = true))
tiles.once('tileerror', () =>
  setTimeout(() => {
    if (!loaded) notify('Offline map · street tiles unavailable')
  }, 1500),
)

const markers = L.layerGroup().addTo(map)
const lines = L.layerGroup().addTo(map)
let pins = [],
  selected,
  path,
  me
const coords = (s) => [s.lat, s.lng]
const narrow = matchMedia('(max-width: 760px)')
function padding() {
  if (narrow.matches)
    return [
      [28, Math.min(195, innerHeight * 0.25)],
      [28, innerHeight * 0.42 + 46],
    ]
  return [
    [$('#panel').offsetWidth + 75, 150],
    [94, 62],
  ]
}
export function fit(animate = true) {
  const points = pins.map((p) => coords(p.site)).concat(path || [])
  if (!points.length) return
  const [tl, br] = padding()
  map.stop().fitBounds(points, {
    paddingTopLeft: tl,
    paddingBottomRight: br,
    maxZoom: 10,
    animate: animate && !reduced.matches,
  })
}
function layout() {
  const taken = []
  for (const { marker, site } of [...pins].sort(
    (a, b) => Number(b.site.id === selected) - Number(a.site.id === selected),
  )) {
    const el = marker.getElement()
    const { x, y } = map.latLngToContainerPoint(marker.getLatLng())
    const w = 26 + place(site).length * 3.65
    const compact = taken.some((p) => Math.abs(p.x - x) < p.w + w + 6 && Math.abs(p.y - y) < 49)
    el.classList.toggle('compact', compact)
    el.classList.toggle('picked', site.id === selected)
    marker.setZIndexOffset(site.id === selected ? 3000 : compact ? 0 : 1000)
    if (!compact) taken.push({ x, y, w })
  }
}
map.on('zoomend moveend', layout)
map.on('dragstart boxzoomend', () => ($('#area').hidden = false))
map.getContainer().addEventListener('wheel', () => ($('#area').hidden = false))
export function bounds() {
  const topLeft = narrow.matches ? [0, 120] : [$('#panel').getBoundingClientRect().right, 96]
  const bottomRight = [innerWidth, narrow.matches ? innerHeight * 0.58 : innerHeight]
  return L.latLngBounds(map.containerPointToLatLng(topLeft), map.containerPointToLatLng(bottomRight))
}
export function display(sites, circuit, onSelect, animate = true, keepView = false) {
  selected = null
  $('#area').hidden = true
  markers.clearLayers()
  lines.clearLayers()
  path = circuit?.polyline
  if (path) {
    L.polyline(path, { weight: 8, color: '#fff', opacity: 0.9 }).addTo(lines)
    L.polyline(path, { weight: 4, color: '#ee3344', dashArray: '8 8', className: 'trail' }).addTo(lines)
  }
  pins = sites.map((site) => {
    const marker = L.marker(coords(site), {
      title: site.title,
      autoPanOnFocus: false,
      icon: L.divIcon({
        className: 'pin',
        iconSize: [18, 18],
        html: `<span><img alt="" src="${photo(site)}">${place(site)}</span>`,
      }),
    })
      .on('click', () => onSelect(site))
      .addTo(markers)
    marker.getElement().setAttribute('aria-label', site.title)
    return { marker, site }
  })
  layout()
  if (!keepView) fit(animate)
}
export function journeyMap(sites, stops, origin, route, onAdd, keepView) {
  const points = [origin, ...stops.map(coords), origin]
  display([...stops, ...sites.filter((s) => !stops.includes(s))], null, onAdd, false, true)
  path = route || points
  if (stops.length) {
    L.polyline(path, { weight: 8, color: 'white', opacity: 0.85, interactive: false }).addTo(lines)
    L.polyline(path, {
      weight: 4,
      color: '#e51c32',
      dashArray: route ? null : '6 9',
      interactive: false,
    }).addTo(lines)
  }
  L.circleMarker(origin, {
    radius: 7,
    color: 'white',
    fillColor: '#1668dd',
    fillOpacity: 1,
    interactive: false,
  }).addTo(lines)
  pins.slice(0, stops.length).forEach(({ marker }, i) => {
    const el = marker.getElement()
    el.classList.add('waypoint')
    el.querySelector('span').prepend(i + 1 + ' · ')
  })
  if (route) {
    const [tl, br] = padding()
    map
      .stop()
      .fitBounds(route, { paddingTopLeft: tl, paddingBottomRight: br, maxZoom: 10, animate: false })
  } else if (!keepView) fit(false)
}
export function focusSite(site) {
  selected = site?.id
  layout()
  if (!site) return
  const [tl, br] = padding()
  const zoom = Math.max(map.getZoom(), 9)
  const offset = L.point(tl).subtract(br).divideBy(2)
  const center = map.unproject(map.project(coords(site), zoom).subtract(offset), zoom)
  map.stop().flyTo(center, zoom, { animate: !reduced.matches, duration: 0.78 })
}
export function highlight(id, active) {
  pins
    .find((p) => p.site.id === id)
    ?.marker.getElement()
    ?.classList.toggle('hover', active)
}
export async function mapAction(action) {
  if (action === 'fit') fit()
  if (action === 'in' || action === 'out') {
    map.setZoom(map.getZoom() + (action === 'in' ? 1 : -1))
    $('#area').hidden = false
  }
  if (action === 'locate') {
    try {
      const pos = await locate()
      if (me) me.remove()
      me = L.circleMarker(pos, {
        color: 'white',
        fillColor: '#267cf5',
        fillOpacity: 1,
        radius: 9,
      }).addTo(map)
      map.setView(pos, 10)
      $('#area').hidden = false
    } catch {
      notify('Location unavailable. Check location permissions.')
    }
  }
}
window.addEventListener('resize', () => {
  map.invalidateSize()
  fit(false)
})
