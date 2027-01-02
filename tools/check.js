import { hills } from '../js/hills.js'
import { readFileSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { DESTINATIONS, CIRCUITS } from '../src/data/destinations.js'
import { init, cities, around, distance, lookup, key, cell } from '../js/catalog.js'
const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
globalThis.fetch = async (path) => ({ ok: true, json: () => read(path) })
const index = await init()
const ids = new Set()
for (const [i, n] of Object.entries(index.cells)) {
  const rows = read('atlas/cells/' + i + '.json')
  assert.equal(rows.length, n)
  for (const [id, title, lat, lng, k, a, w, j] of rows) {
    assert(Number.isSafeInteger(id) && !ids.has(id))
    ids.add(id)
    assert(Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && cell({ lat, lng }) === Number(i))
    assert(title && k && Array.isArray(a) && index.cities[j])
  }
}
assert.equal(ids.size, index.count)
for (const i of index.names) for (const row of read('atlas/names/' + i + '.json')) assert(ids.has(row[0]))
for (const s of DESTINATIONS) assert(existsSync('public' + s.image))
for (const c of CIRCUITS) for (const id of c.sites) assert(DESTINATIONS.some((s) => s.id === id))
for (const term of ['Guptarghat', 'Nayaghat', 'राम की पैड़ी', 'Kanak Bhawan', 'Hanuman Garhi'])
  assert((await lookup(term)).length, term)
for (const name of [
  'Ayodhya',
  'Manali',
  'Darjeeling',
  'Munnar',
  'Shimla',
  'Ooty',
  'Mussoorie',
  'Nainital',
  'Kodaikanal',
  'Mount Abu',
  'Gangtok',
  'Lonavala',
  'Kasol',
  'Kasauli',
  'Mahabaleshwar',
  'Gulmarg',
  'Coorg',
  'Coonoor',
  'Tawang',
  'Shillong',
  'Mumbai',
  'Delhi',
  'Jaipur',
  'Chennai',
  'Kolkata',
  'Bengaluru',
  'Hyderabad',
  'Pune',
  'Kochi',
]) {
  const c = cities(name)[0]
  if (!c?.keys.includes(key(name))) {
    console.error('Missing city', name)
    process.exitCode = 1
    continue
  }
  const p = [c.lat, c.lng],
    list = (await around(p, 15)).filter((s) => distance(p, s) <= 15)
  console.log(name, c.state, list.length)
  if (!list.length) process.exitCode = 1
  if (name === 'Ayodhya')
    for (const id of [900001, 900002, 900003, 900004]) assert(list.some((s) => s.id === id))
}
console.log(ids.size, 'mapped places across', index.cities.length, 'search centres')

for (const name of Object.values(hills).flat()) {
  const c = cities(name)[0]
  if (!c?.keys.includes(key(name))) {
    console.error('Invalid shortcut', name)
    process.exitCode = 1
    continue
  }
  const point = [c.lat, c.lng]
  if (!(await around(point, 15)).some((s) => distance(point, s) <= 15)) {
    console.error('Empty shortcut', name)
    process.exitCode = 1
  }
}
console.log('Checked hill shortcuts', Object.values(hills).flat().length)
