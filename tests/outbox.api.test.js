// Fronta neodeslaných tréninků v API režimu, na skutečném backend.js
// s podvrženým serverem. Hlídá jedinou věc: odcvičený trénink se z telefonu
// nikdy neztratí beze stopy, ať server odpoví cokoli.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadBackend, makeStorage } from './helpers/loadBackend.mjs'

const API = 'http://api.test'
const USER = 'u_api_user'
const W = (id) => ({ name: 'Trénink ' + id, client_id: id, started_at: id, finished_at: id, exercises: [{ name: 'Squat', sets: [{ weight: 100, reps: 5 }] }] })

const store = makeStorage({ gymrat_token: 'test-token' })
let answer = () => new Response('{}', { status: 200 })
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const be = await loadBackend({
  env: { VITE_API_URL: API },
  storage: store,
  fetch: async (url, opts = {}) => answer(String(url).replace(API, ''), opts),
  window: new EventTarget(),
})

function setup(queue) {
  for (const k of Object.keys(store)) delete store[k]
  store.gymrat_token = 'test-token'
  store['gymrat_cache:/auth/me'] = JSON.stringify({ user: { id: USER } })
  store['gymrat_outbox_' + USER] = JSON.stringify(queue)
}
const outbox = () => JSON.parse(store['gymrat_outbox_' + USER] || '[]').map((w) => w.client_id)
const rejected = () => be.rejectedWorkouts(USER).map((w) => w.client_id)

test('přijatý trénink z fronty zmizí a nikam stranou se neodkládá', async () => {
  setup([W('a')])
  answer = (path, opts) => json({ workout: { id: 1, ...JSON.parse(opts.body) }, xp: { total: 10 }, prCount: 0, oldXp: 0, newXp: 10 })
  assert.equal(await be.flushOutbox(), 1)
  assert.deepEqual(outbox(), [])
  assert.deepEqual(rejected(), [])
})

test('trénink odmítnutý serverem (400) se neztratí — přesune se stranou i s důvodem', async () => {
  setup([W('a'), W('b')])
  answer = (path, opts) =>
    JSON.parse(opts.body).client_id === 'a'
      ? json({ error: 'Neplatný trénink.' }, 400)
      : json({ workout: { id: 2 }, xp: { total: 5 }, prCount: 0, oldXp: 0, newXp: 5 })
  assert.equal(await be.flushOutbox(), 1)
  assert.deepEqual(outbox(), [])
  assert.deepEqual(rejected(), ['a'])
  const kept = be.rejectedWorkouts(USER)[0]
  assert.equal(kept.exercises[0].sets[0].weight, 100)
  assert.ok(kept.rejected_at)
})

test('opakované odmítnutí téhož tréninku nevytvoří duplikát', async () => {
  setup([W('a')])
  answer = () => json({ error: 'Neplatný trénink.' }, 422)
  await be.flushOutbox()
  store['gymrat_outbox_' + USER] = JSON.stringify([W('a')])
  await be.flushOutbox()
  assert.deepEqual(rejected(), ['a'])
})

for (const status of [401, 408, 429, 500, 503]) {
  test(`odpověď ${status} trénink ve frontě nechá na příště`, async () => {
    setup([W('a')])
    answer = () => json({ error: 'x' }, status)
    await be.flushOutbox()
    assert.deepEqual(outbox(), ['a'])
    assert.deepEqual(rejected(), [])
  })
}

test('server neodpovídá nebo odpoví cizí stránkou — fronta zůstane celá', async () => {
  setup([W('a'), W('b')])
  answer = () => {
    throw new TypeError('fetch failed')
  }
  await be.flushOutbox()
  assert.deepEqual(outbox(), ['a', 'b'])
  answer = () => new Response('<html>Sign in to Wi-Fi</html>', { status: 200 })
  await be.flushOutbox()
  assert.deepEqual(outbox(), ['a', 'b'])
  assert.deepEqual(rejected(), [])
})
