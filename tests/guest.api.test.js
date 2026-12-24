// Bez účtu v API appce → registrace → přenos. A oprava hotového tréninku.
// Skutečný backend.js, místo serveru podvržený fetch.
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { loadBackend, makeStorage } from './helpers/loadBackend.mjs'

const API = 'http://api.test'
const store = makeStorage()
let mode = 'ok'
let calls = []
let saved = [] // tréninky na „serveru"
let n = 0
const json = (b, status = 200) => new Response(JSON.stringify(b), { status })

async function fakeFetch(url, o = {}) {
  const path = String(url).replace(API, '')
  const method = o.method || 'GET'
  const body = o.body ? JSON.parse(o.body) : null
  calls.push({ key: `${method} ${path}`, body })
  if (mode === 'portal' && !path.startsWith('/auth')) return new Response('<html>Wi-Fi</html>', { status: 200 })
  if (path === '/auth/register') return json({ token: 't', user: { id: 'acc1', email: 'a@b.test' } })
  if (path === '/auth/me') return json({ user: { id: 'acc1', email: 'a@b.test' } })
  if (path === '/workouts' && method === 'POST') {
    const w = { id: `srv${++n}`, ...body }
    if (!saved.some((x) => x.client_id === body.client_id)) saved.push(w)
    return json({ workout: w, xp: { total: 1 }, prCount: 0, oldXp: 0, newXp: 1 })
  }
  if (path.startsWith('/workouts/') && method === 'DELETE') {
    const id = path.slice(10)
    if (mode === 'keepOld' && id === 'old') return json({ error: 'db' }, 500)
    saved = saved.filter((w) => w.id !== id)
    return json({ removedXp: 0 })
  }
  if (path === '/splits' && method === 'POST') return mode === 'split500' ? json({ error: 'db' }, 500) : json({ ...body, id: 'srv-split' })
  if (path === '/bodyweight' && method === 'GET') return json([{ date: '2026-12-01', weight: 90 }])
  if (path === '/profile' && method === 'GET') return json({ id: 'acc1', bodyweight: 90 })
  if (path === '/nutrition/goal' && method === 'GET') return json(null)
  return json(body || {})
}

const be = await loadBackend({
  env: { VITE_API_URL: API },
  storage: store,
  fetch: fakeFetch,
  window: { addEventListener() {}, dispatchEvent() {} },
})
const sets = (w, r) => [{ weight: w, reps: r, rir: null, is_warmup: false }]
const settle = async () => {
  await be.importGuestData().catch(() => {})
  await new Promise((r) => setTimeout(r, 20))
  await be.flushOutbox()
}
const has = (k) => calls.some((c) => c.key === k)

beforeEach(() => {
  for (const k of Object.keys(store)) store.removeItem(k)
  mode = 'ok'
  calls = []
  saved = []
})

async function guestWithData() {
  await be.auth.logout()
  be.loginAsGuest()
  assert.equal(be.LOCAL_MODE, true)
  assert.equal((await be.listWorkouts('guest')).data.length, 0, 'žádná ukázková data')
  await be.saveWorkout('guest', { name: 'Push', exercises: [{ name: 'Bench Press', sets: sets(60, 8) }] })
  const { data: split } = await be.saveSplit('guest', { name: 'PPL', days: [] })
  be.setActiveSplit('guest', split.id)
  await be.addBodyweight('guest', 80, '2026-12-01')
  await be.addBodyweight('guest', 81, '2026-12-02')
  assert.equal(calls.length, 0, 'bez účtu se na server nesahá')
}

test('registrace přenese trénink, split i váhu a v telefonu nic nezůstane dvakrát', async () => {
  await guestWithData()
  await be.auth.register('a@b.test', 'test-pass', 'a')
  assert.equal(be.LOCAL_MODE, false)
  await settle()
  assert.equal(saved.length, 1)
  assert.equal(saved[0].exercises[0].sets[0].weight, 60)
  assert.equal(be.getSplitPrefs('acc1').activeId, 'srv-split')
  const bw = calls.filter((c) => c.key === 'POST /bodyweight').map((c) => c.body.date)
  assert.deepEqual(bw, ['2026-12-02'], 'den, který účet už má, se nepřepíše')
  assert.ok(!has('PATCH /profile'), 'váha účtu zůstala')
  assert.equal(store.getItem('grind_guest_import'), null)
  assert.ok(!Object.keys(store).some((k) => k.endsWith('_guest')), Object.keys(store).join())
  calls = []
  await settle()
  assert.ok(!has('POST /workouts') && !has('POST /splits'), 'podruhé se nepošle nic')
})

for (const bad of ['split500', 'portal']) {
  test(`přerušený přenos (${bad}) nic neztratí a příště se dokončí`, async () => {
    await guestWithData()
    mode = bad
    await be.auth.register('a@b.test', 'test-pass', 'a')
    await settle()
    assert.equal(store.getItem('grind_guest_import'), 'acc1')
    assert.equal(JSON.parse(store.getItem('gymrat_splits_guest')).length, 1)
    mode = 'ok'
    await settle()
    await settle()
    assert.equal(saved.length, 1)
    assert.ok(has('POST /splits'))
    assert.equal(store.getItem('grind_guest_import'), null)
  })
}

test('oprava: nejdřív uloží novou verzi se stejným časem, pak smaže starou', async () => {
  store.setItem('gymrat_token', 't')
  const at = new Date(Date.now() - 3 * 86400000).toISOString()
  const old = { id: 'old', name: 'Push', started_at: at, finished_at: at }
  saved = [old]
  const { data, error } = await be.updateWorkoutSets('acc1', old, [{ name: 'Bench Press', sets: sets(62.5, 8) }])
  assert.equal(error, null)
  assert.deepEqual(calls.map((c) => c.key), ['POST /workouts', 'DELETE /workouts/old'])
  assert.equal(saved.length, 1)
  assert.equal(saved[0].id, data.id)
  assert.equal(saved[0].finished_at, at)
})

test('oprava: když starou nejde smazat, nová se vrátí a trénink není dvakrát', async () => {
  store.setItem('gymrat_token', 't')
  mode = 'keepOld'
  const at = new Date().toISOString()
  saved = [{ id: 'old', finished_at: at }]
  const { error } = await be.updateWorkoutSets('acc1', { id: 'old', name: 'x', finished_at: at }, [{ name: 'A', sets: sets(1, 1) }])
  assert.ok(error)
  assert.deepEqual(saved.map((w) => w.id), ['old'])
})

test('oprava staršího než 59 dní se odmítne (server by změnil datum)', async () => {
  const at = new Date(Date.now() - 70 * 86400000).toISOString()
  const { error } = await be.updateWorkoutSets('acc1', { id: 'old', finished_at: at }, [{ name: 'A', sets: sets(1, 1) }])
  assert.match(error.message, /two months/)
  assert.equal(calls.length, 0)
})

test('oprava bez účtu přepočítá objem i rekord', async () => {
  await be.auth.logout()
  be.loginAsGuest()
  await be.saveWorkout('guest', { name: 'Push', exercises: [{ name: 'Bench Press', sets: sets(600, 8) }] })
  const w = (await be.listWorkouts('guest')).data[0]
  await be.updateWorkoutSets('guest', w, [{ name: 'Bench Press', sets: sets(60, 8) }])
  assert.equal((await be.getBestLifts('guest'))['Bench Press'], 60)
  assert.equal((await be.listWorkouts('guest')).data[0].total_volume, 480)
})
