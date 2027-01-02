import { escape } from './catalog.js'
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
  attribution:
    '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://www.geonames.org/">GeoNames</a>',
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
let results = [],
  onPick,
  focus
export function fit(animate = true) {
  const points = results.map(coords).concat(path || [])
  if (focus) points.push(coords(focus))
  if (!points.length) return
  const [tl, br] = padding()
  map.stop().fitBounds(points, {
    paddingTopLeft: tl,
    paddingBottomRight: br,
    maxZoom: 15,
    animate: animate && !reduced.matches,
  })
}
function move(pos, zoom) {
  const [tl, br] = padding()
  const offset = L.point(tl).subtract(br).divideBy(2)
  map
    .stop()
    .setView(map.unproject(map.project(pos, zoom).subtract(offset), zoom), zoom, { animate: false })
}
function draw() {
  pins = []
  markers.clearLayers()
  const groups = new Map(),
    z = map.getZoom(),
    view = map.getBounds().pad(0.1)
  for (const site of results) {
    if (!view.contains(coords(site))) continue
    const p = map.project(coords(site))
    const key =
      site.id === selected || z >= 17 || !site.local
        ? 's' + site.id
        : Math.floor(p.x / 64) + '/' + Math.floor(p.y / 55)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(site)
  }
  for (const sites of groups.values()) {
    if (sites.length > 1) {
      const center = L.latLngBounds(sites.map(coords)).getCenter()
      const title = sites.length + ' places · zoom in'
      const marker = L.marker(center, {
        title,
        autoPanOnFocus: false,
        icon: L.divIcon({ className: 'bundle', iconSize: [40, 40], html: String(sites.length) }),
      }).addTo(markers)
      marker.getElement().setAttribute('aria-label', title)
      marker.on('click', () => move(center, Math.min(z + 2, 17)))
      continue
    }
    const site = sites[0]
    const title = place(site)
    const marker = L.marker(coords(site), {
      title,
      autoPanOnFocus: false,
      icon: L.divIcon({
        className: 'pin',
        iconSize: [18, 18],
        html: `<span>${site.local ? '<b class="dot"></b>' : '<img alt="" src="' + photo(site) + '">'}${escape(title.length > 27 ? title.slice(0, 26) + '…' : title)}</span>`,
      }),
    })
      .on('click', () => onPick(site))
      .addTo(markers)
    marker.getElement().setAttribute('aria-label', title)
    pins.push({ marker, site })
  }
  layout()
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
map.on('moveend', draw)
map.on('dragstart boxzoomend', () => ($('#area').hidden = false))
map.getContainer().addEventListener('wheel', () => ($('#area').hidden = false))
export function bounds() {
  const topLeft = narrow.matches ? [0, 120] : [$('#panel').getBoundingClientRect().right, 96]
  const bottomRight = [innerWidth, narrow.matches ? innerHeight * 0.58 : innerHeight]
  return L.latLngBounds(map.containerPointToLatLng(topLeft), map.containerPointToLatLng(bottomRight))
}
export function display(sites, circuit, onSelect, animate = true, center = null, preserve = false) {
  results = sites
  onPick = onSelect
  focus = center
  if (me) me.remove()
  if (center)
    me = L.circleMarker(coords(center), {
      color: 'white',
      fillColor: center.gps ? '#267cf5' : '#132947',
      fillOpacity: 1,
      radius: 8,
      interactive: false,
    }).addTo(map)
  selected = null
  $('#area').hidden = true
  markers.clearLayers()
  lines.clearLayers()
  path = circuit?.polyline
  if (path) {
    L.polyline(path, { weight: 8, color: '#fff', opacity: 0.9 }).addTo(lines)
    L.polyline(path, { weight: 4, color: '#ee3344', dashArray: '8 8', className: 'trail' }).addTo(lines)
  }
  if (!preserve) fit(animate)
  draw()
}
export function focusSite(site) {
  selected = site?.id
  if (site) move(coords(site), Math.max(map.getZoom(), site.local ? 16 : 12))
  draw()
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
}
window.addEventListener('resize', () => {
  map.invalidateSize()
  fit(false)
})
// The offline pane sits above the coastline and below standard street tiles.
const streets = map.createPane('streets')
streets.style.zIndex = 165
streets.style.pointerEvents = 'none'
const baseDetails = L.layerGroup().addTo(map)
let drawing = false
async function fallback() {
  if (
    map.getZoom() < 9 ||
    !map.getBounds().intersects([
      [26.675, 81.96],
      [26.92, 82.37],
    ])
  ) {
    if (map.hasLayer(baseDetails)) map.removeLayer(baseDetails)
    return
  }
  if (!map.hasLayer(baseDetails)) baseDetails.addTo(map)
  if (drawing) return
  drawing = true
  try {
    const data = await (await fetch('./vendor/ayodhya.json')).json()
    const renderer = L.canvas({ pane: 'streets', padding: 0.15 })
    for (const [type, paths] of Object.entries(data)) {
      const water = ['river', 'water', 'canal'].includes(type)
      const green = ['forest', 'park'].includes(type)
      const rail = type === 'rail'
      const main = ['trunk', 'motorway', 'primary'].includes(type)
      const opt = {
        renderer,
        pane: 'streets',
        interactive: false,
        weight: water ? (type === 'river' ? 8 : 2) : main ? 3 : 1.5,
        opacity: 0.9,
        color: water ? '#91cde6' : green ? '#cde2bf' : rail ? '#aaa9a0' : main ? '#e7c188' : '#d8d2c4',
        dashArray: rail ? '4 5' : undefined,
      }
      if (green || type === 'water') {
        for (const path of paths)
          if (path.length > 3 && path[0].join() === path.at(-1).join())
            L.polygon(path, { ...opt, fillOpacity: 0.85 }).addTo(baseDetails)
      } else L.polyline(paths, opt).addTo(baseDetails)
    }
  } catch {
    drawing = false
  }
}
map.on('moveend', fallback)
