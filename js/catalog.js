// One-degree cells and name-prefix buckets keep national queries small.
const cache = new Map()
async function load(path) {
  if (cache.has(path)) return cache.get(path)
  const res = await fetch('./atlas/' + path + '.json')
  if (!res.ok) throw new Error(path)
  const data = await res.json()
  if (cache.size >= 24) cache.delete(cache.keys().next().value)
  cache.set(path, data)
  return data
}
export const key = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]/gu, '')
export const escape = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
export function distance([y, x], { lat, lng }) {
  const r = Math.PI / 180
  const a =
    Math.sin(((y - lat) * r) / 2) ** 2 +
    Math.cos(y * r) * Math.cos(lat * r) * Math.sin(((x - lng) * r) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(1, a)))
}
let index, pending
export async function init() {
  if (index) return index
  if (!pending)
    pending = load('index')
      .then((d) => {
        d.cities = d.cities.map(([name, lat, lng, state, aliases], id) => ({
          name,
          lat,
          lng,
          state,
          id,
          keys: [name, ...aliases].map(key),
        }))
        index = d
        return index
      })
      .catch((e) => {
        pending = null
        throw e
      })
  return pending
}
export function cities(term) {
  const q = key(term)
  if (!index || q.length < 2) return []
  const prefer = {
    manali: 'Himachal Pradesh',
    kullu: 'Himachal Pradesh',
    kasol: 'Himachal Pradesh',
    kasauli: 'Himachal Pradesh',
    ayodhya: 'Uttar Pradesh',
    shimla: 'Himachal Pradesh',
    auli: 'Uttarakhand',
    kaza: 'Himachal Pradesh',
    chail: 'Himachal Pradesh',
    darjeeling: 'West Bengal',
    lonavala: 'Maharashtra',
    mountabu: 'Rajasthan',
  }
  const focus = {
    mahabaleshwar: [17.92, 73.66],
    auli: [30.536, 79.572],
    khandala: [18.759, 73.37],
    chail: [30.97, 77.2],
  }
  const score = (c) =>
    (c.keys.includes(q) ? 1000 : 0) +
    (prefer[q] === c.state ? 100 : 0) +
    (focus[q] && distance(focus[q], c) < 4 ? 90 : 0)
  return index.cities
    .filter((c) => c.keys.some((k) => k.startsWith(q)))
    .sort((a, b) => score(b) - score(a))
    .slice(0, 6)
}
function group(kind) {
  if (kind === 'ghat') return 'ghat'
  if (/temple|worship|mosque|church|cathedral|shrine|gurdwara|gurudwara|monastery|buddhist/.test(kind))
    return 'spiritual'
  if (/peak|viewpoint|volcano|cave/.test(kind)) return 'mountain'
  if (/beach|waterfall|spring|lake/.test(kind)) return 'water'
  if (/^park$|garden|zoo|reserve|national_park|picnic/.test(kind)) return 'wildlife'
  if (
    /monument|historic|castle|fort|ruins|gate|museum|memorial|archaeological|tomb|palace|battlefield/.test(
      kind,
    )
  )
    return 'heritage'
  return 'sight'
}
function decode([id, title, lat, lng, kind, aliases, wiki, j]) {
  const city = index.cities[j]
  return {
    id,
    title,
    lat,
    lng,
    kind,
    aliases,
    wiki,
    category: group(kind),
    city: city?.name || '',
    state: city?.state || 'India',
    local: true,
  }
}
export function cell(s) {
  return Math.floor(s.lat) * 100 + Math.floor(s.lng)
}
export async function readCell(i) {
  return index.cells[i] ? (await load('cells/' + i)).map(decode) : []
}
export async function area([south, west, north, east]) {
  const cells = Object.keys(index.cells).filter(
    (i) =>
      Math.floor(i / 100) <= north &&
      Math.floor(i / 100) + 1 >= south &&
      i % 100 <= east &&
      (i % 100) + 1 >= west,
  )
  if (cells.length > 18) throw new RangeError('Zoom closer to see individual sites.')
  return (await Promise.all(cells.map(readCell)))
    .flat()
    .filter((p) => p.lat >= south && p.lat <= north && p.lng >= west && p.lng <= east)
}
export function around([y, x], km) {
  const dy = km / 110,
    dx = dy / Math.max(0.01, Math.cos(((Math.abs(y) + dy) * Math.PI) / 180))
  return area([y - dy, x - dx, y + dy, x + dx])
}
export async function lookup(term) {
  const q = key(term),
    [a, b] = [...q]
  if (!b) return []
  const bucket = (a.codePointAt(0) * 31 + b.codePointAt(0)) % 251
  if (!index.names.includes(bucket)) return []
  return (await load('names/' + bucket))
    .filter((r) => [r[1], ...r[5]].some((n) => key(n).startsWith(q)))
    .map(decode)
    .sort(
      (a, b) =>
        Number(key(b.title) === q) - Number(key(a.title) === q) || a.title.length - b.title.length,
    )
}
