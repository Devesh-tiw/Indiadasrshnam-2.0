import test from 'node:test'
import assert from 'node:assert/strict'
import { decodeTrip, roads, summarize } from '../js/itinerary.js'

const sites = [
  { id: 1, stays: [{ price: 2000 }, { price: 1400 }] },
  { id: 2, stays: [{ price: 1500 }] },
]

test('round trip charges each night once and includes the return day', () => {
  const legs = [30000, 40000, 50000].map((distance) => ({ distance, duration: 3600 }))
  const trip = summarize(sites, legs, 2.5, 600)
  assert.equal(trip.lodging, 2900)
  assert.equal(trip.travel, 300)
  assert.equal(trip.spending, 1800)
  assert.equal(trip.total, 5000)
  assert.equal(trip.seconds, 10800)
  assert.throws(() => summarize(sites, legs.slice(1), 2.5, 600), /Incomplete/)
})

test('shared links preserve the stop order and allow zero travel costs', () => {
  const trip = decodeTrip('#trip=2%2C1&from=Delhi&rate=0&daily=100', { Delhi: [] }, sites)
  assert.deepEqual(trip.stops, [sites[1], sites[0]])
  assert.equal(trip.rate, 0)
})

test('bad links cannot introduce unknown stops, cities or invalid spending', () => {
  const valid = '#trip=1,2&from=Delhi&rate=3&daily=600'
  for (const hash of [
    valid.replace('1,2', '2,2'),
    valid.replace('1,2', '99'),
    valid.replace('Delhi', 'constructor'),
    valid.replace('600', '-1'),
    valid.replace('3', 'NaN'),
  ])
    assert.equal(decodeTrip(hash, { Delhi: [] }, sites), null)
})

test('OSRM coordinates are converted both ways and incomplete routes are rejected', async (t) => {
  const points = [
    [28, 77],
    [31, 78],
    [28, 77],
  ]
  const route = {
    legs: [
      { distance: 200, duration: 30 },
      { distance: 250, duration: 50 },
    ],
    geometry: {
      coordinates: [
        [77, 28],
        [78, 31],
        [77, 28],
      ],
    },
  }
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.match(url, /driving\/77,28;78,31;77,28\?/)
    return { ok: true, json: async () => ({ code: 'Ok', routes: [route] }) }
  })
  assert.deepEqual((await roads(points)).line, points)
  route.legs.pop()
  await assert.rejects(roads(points), /No complete driving route/)
})
