// Úložiště váhy v API režimu, na skutečném src/lib/backend.js a api.js.
// Místo serveru je tu podvržený fetch — na ostrý server se nesahá.
//
// V App Storu běží právě tenhle režim. Hlídáme dvě věci:
//  1) tracker váhy mluví jen s /bodyweight a nesáhne na frontu neodeslaných
//     tréninků ani na rozdělaný trénink (to jsou data, která existují jen
//     v telefonu a nesmí se ztratit),
//  2) obrazovka pozná skutečný úspěch od odpovědí, které jako úspěch jen
//     vypadají (Wi-Fi portál, spící server, výpadek).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadBackend, makeStorage, snapshot, changedKeys } from './helpers/loadBackend.mjs'
import { readLogResponse, readWriteResponse, runDelete, runWrite, settleWrite, settleDelete } from '../src/lib/weightLog.js'

const API = 'http://api.test'
const USER = 'u_api_user'
const OUTBOX = JSON.stringify([{ name: 'Neodeslaný trénink', exercises: [{ name: 'Squat', sets: [{ weight: 100, reps: 5 }] }] }])
const DRAFT = JSON.stringify({ name: 'Rozdělaný', exercises: [{ name: 'Bench Press', sets: [{ weight: 60, reps: 8 }] }] })

const store = makeStorage({
  gymrat_token: 'test-token',
  ['gymrat_outbox_' + USER]: OUTBOX,
  ['gymrat_draft_' + USER]: DRAFT,
  'gymrat_cache:/workouts': JSON.stringify([{ id: 1, name: 'Push' }]),
  'gymrat_cache:/profile': JSON.stringify({ id: USER, bodyweight: '81.0' }),
})

// ---- podvržený server ----
let serverLog = [] // to, co by bylo v tabulce bodyweight_log
let mode = 'ok' // 'ok' | 'portal' | 'down' | 'delete500' | 'delete404' | 'ghost' | 'write400' | 'account500'
const calls = []
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

async function fakeFetch(url, opts = {}) {
  const path = String(url).replace(API, '')
  const method = opts.method || 'GET'
  calls.push(`${method} ${path}`)
  if (mode === 'down') throw new TypeError('fetch failed')
  if (mode === 'portal') return new Response('<html><body>Sign in to Wi-Fi</body></html>', { status: 200 })
  if (path === '/bodyweight' && method === 'GET') return json(serverLog)
  if (path === '/bodyweight' && method === 'POST' && mode === 'write400') return json({ error: 'Neplatná váha.' }, 400)
  if (path === '/bodyweight' && method === 'POST') {
    const { weight, date } = JSON.parse(opts.body)
    serverLog = [...serverLog.filter((e) => e.date !== date), { date, weight }].sort((a, b) => a.date.localeCompare(b.date))
    return json({ date, weight })
  }
  if (path.startsWith('/bodyweight/') && method === 'DELETE') {
    if (mode === 'delete500') return json({ error: 'db down' }, 500)
    if (mode === 'delete404') return json({ error: 'not found' }, 404)
    // Server tvrdí „smazáno", ale záznam v tabulce nechal.
    if (mode === 'ghost') return json({ ok: true })
    const date = path.slice('/bodyweight/'.length)
    serverLog = serverLog.filter((e) => e.date !== date)
    return json({ ok: true })
  }
  if (path === '/auth/me' && method === 'DELETE') return mode === 'account500' ? json({ error: 'db down' }, 500) : json({ ok: true })
  return json({ error: 'not found' }, 404)
}

const be = await loadBackend({
  env: { VITE_API_URL: API },
  storage: store,
  fetch: fakeFetch,
  window: new EventTarget(),
})

function start(log = []) {
  serverLog = log
  mode = 'ok'
  calls.length = 0
}

test('API režim je zapnutý', () => {
  assert.equal(be.LOCAL_MODE, false)
})

test('tracker mluví jen s /bodyweight; fronta tréninků a rozdělaný trénink zůstanou bajt po bajtu', async () => {
  start([{ date: '2026-12-20', weight: 82 }])
  const before = snapshot(store)

  const first = await be.getBodyweightLog(USER)
  assert.equal(readLogResponse(first).kind, 'ok')
  const written = await be.addBodyweight(USER, 81.4, '2026-12-22')
  assert.deepEqual(readWriteResponse(written), { ok: true, entry: { date: '2026-12-22', weight: 81.4 } })
  await be.addBodyweight(USER, 81.6, '2026-12-22') // stejný den znovu
  await be.deleteBodyweight(USER, '2026-12-20')
  const last = await be.getBodyweightLog(USER)
  // Cíl je v telefonu — na server se kvůli němu nejde.
  assert.equal(be.setWeightGoal(USER, 'cut'), true)
  assert.equal(be.getWeightGoal(USER), 'cut')

  assert.deepEqual(last.data, [{ date: '2026-12-22', weight: 81.6 }], 'stejný den = jeden záznam s poslední vahou')
  for (const c of calls) assert.match(c, /^(GET|POST|DELETE) \/bodyweight(\/|$)/, `nečekaný požadavek: ${c}`)
  assert.deepEqual(changedKeys(before, snapshot(store)), ['gymrat_cache:/bodyweight', 'gymrat_weight_goal_' + USER])
  assert.equal(store['gymrat_outbox_' + USER], OUTBOX)
  assert.equal(store['gymrat_draft_' + USER], DRAFT)
})

test('zápis a smazání se potvrzují čerstvým seznamem ze serveru', async () => {
  start([{ date: '2026-12-20', weight: 82 }])
  const first = await be.getBodyweightLog(USER)

  const written = await be.addBodyweight(USER, 81.4, '2026-12-22')
  const afterWrite = settleWrite(first.data, written, await be.getBodyweightLog(USER))
  assert.equal(afterWrite.ok, true)
  assert.deepEqual(afterWrite.log, serverLog)

  const deleted = await be.deleteBodyweight(USER, '2026-12-20')
  const afterDelete = settleDelete(afterWrite.log, '2026-12-20', deleted, await be.getBodyweightLog(USER))
  assert.equal(afterDelete.ok, true)
  assert.deepEqual(afterDelete.log, [{ date: '2026-12-22', weight: 81.4 }])
})

test('spící server: načtení vrátí uloženou kopii a obrazovka ji pozná jako neaktuální', async () => {
  start([{ date: '2026-12-20', weight: 82 }])
  await be.getBodyweightLog(USER) // uloží kopii
  mode = 'down'
  const res = await be.getBodyweightLog(USER)
  const read = readLogResponse(res)
  assert.equal(read.kind, 'stale')
  assert.deepEqual(read.log, [{ date: '2026-12-20', weight: 82 }])
})

test('po zápisu je uložená kopie seznamu stará — nový záznam se z obrazovky neztratí', async () => {
  start([{ date: '2026-12-20', weight: 82 }])
  const first = await be.getBodyweightLog(USER)
  const written = await be.addBodyweight(USER, 81.4, '2026-12-22')
  mode = 'down' // seznam se po zápisu nepodaří načíst znovu
  const reread = await be.getBodyweightLog(USER)
  assert.equal(readLogResponse(reread).kind, 'stale')
  assert.ok(!reread.data.some((e) => e.date === '2026-12-22'), 'kopie o novém záznamu neví')

  const settled = settleWrite(first.data, written, reread)
  assert.equal(settled.ok, true)
  assert.deepEqual(settled.log, [
    { date: '2026-12-20', weight: 82 },
    { date: '2026-12-22', weight: 81.4 },
  ])
})

test('smazání potvrzené serverem platí, i když se seznam nepodaří načíst znovu', async () => {
  start([
    { date: '2026-12-20', weight: 82 },
    { date: '2026-12-22', weight: 81.4 },
  ])
  const first = await be.getBodyweightLog(USER)
  const deleted = await be.deleteBodyweight(USER, '2026-12-20')
  mode = 'down'
  const settled = settleDelete(first.data, '2026-12-20', deleted, await be.getBodyweightLog(USER))
  assert.equal(settled.ok, true)
  assert.deepEqual(settled.log, [{ date: '2026-12-22', weight: 81.4 }])
})

test('Wi-Fi portál (200 + HTML) není úspěch: nic se neuloží a seznam nevypadá prázdný', async () => {
  start([{ date: '2026-12-20', weight: 82 }])
  const first = await be.getBodyweightLog(USER)
  mode = 'portal'

  const written = await be.addBodyweight(USER, 81.4, '2026-12-22')
  // Klient dřív vracel { data: null, error: null } a rozpoznání nechával na
  // obrazovce; teď stránku portálu sám hlásí jako výpadek.
  assert.equal(written.data, null)
  assert.equal(written.error.offline, true)
  assert.equal(readWriteResponse(written).ok, false)

  const list = await be.getBodyweightLog(USER)
  const read = readLogResponse(list)
  // Je tu kopie z dřívějška, takže se ukáže ona (označená jako neaktuální),
  // ne prázdný seznam ani HTML portálu.
  assert.equal(read.kind, 'stale')
  assert.deepEqual(read.log, first.data)

  const deleted = await be.deleteBodyweight(USER, '2026-12-20')
  const settled = settleDelete(first.data, '2026-12-20', deleted, list)
  assert.equal(settled.ok, false)
  assert.deepEqual(settled.log, first.data)
  assert.deepEqual(serverLog, [{ date: '2026-12-20', weight: 82 }], 'na serveru se nic nezměnilo')
})

// Klient zápis čtyřikrát zopakuje s dvousekundovou pauzou, takže tenhle
// test trvá asi 6 s. Je jeden, zbylé větve pokrývají testy weightLog.
test('bez spojení: zápis skončí chybou offline, ne tichým úspěchem', async () => {
  start([])
  mode = 'down'
  const written = await be.addBodyweight(USER, 81.4, '2026-12-22')
  assert.equal(written.data, null)
  assert.equal(written.error.offline, true)
  assert.deepEqual(readWriteResponse(written), { ok: false, reason: 'offline' })
  assert.equal(calls.filter((c) => c === 'POST /bodyweight').length, 4)
})

// ---------- celý průběh smazání a zápisu tak, jak ho pouští obrazovka ----------
const TWO = [
  { date: '2026-12-20', weight: 82 },
  { date: '2026-12-22', weight: 81.4 },
]
const flowDelete = (currentLog, date) =>
  runDelete({ remove: () => be.deleteBodyweight(USER, date), reread: () => be.getBodyweightLog(USER), currentLog, date })

test('smazání: server vrátí chybu → nic se nesmaže, seznam zůstane a znovu se nenačítá', async () => {
  start(TWO)
  const first = await be.getBodyweightLog(USER)
  calls.length = 0

  mode = 'delete500'
  const down = await flowDelete(first.data, '2026-12-20')
  assert.deepEqual(down, { ok: false, reason: 'offline', log: first.data, fresh: false })

  mode = 'delete404'
  const rejected = await flowDelete(first.data, '2026-12-20')
  assert.deepEqual(rejected, { ok: false, reason: 'rejected', log: first.data, fresh: false })

  assert.deepEqual(calls, ['DELETE /bodyweight/2026-12-20', 'DELETE /bodyweight/2026-12-20'], 'po chybě se seznam nenačítá — o výsledku by nic neřekl')
  assert.deepEqual(serverLog, TWO, 'na serveru se nic nezměnilo')
})

test('smazání: server odpoví „ok", ale záznam v čerstvém seznamu pořád je → nesmazáno', async () => {
  start(TWO)
  const first = await be.getBodyweightLog(USER)
  mode = 'ghost'
  const settled = await flowDelete(first.data, '2026-12-20')
  assert.equal(settled.ok, false)
  assert.equal(settled.reason, 'unconfirmed')
  assert.equal(settled.fresh, true)
  assert.deepEqual(settled.log, TWO, 'obrazovka ukáže to, co na serveru opravdu je')
})

test('smazání: úspěch, výpadek při smazání a výjimka uprostřed', async () => {
  start(TWO)
  const first = await be.getBodyweightLog(USER)
  const done = await flowDelete(first.data, '2026-12-20')
  assert.deepEqual(done, { ok: true, log: [{ date: '2026-12-22', weight: 81.4 }], fresh: true })

  // Záznam, který na serveru není (smazaný z jiného zařízení): čerstvý seznam ho neobsahuje → hotovo.
  const again = await flowDelete(first.data, '2026-12-20')
  assert.equal(again.ok, true)

  const thrown = await runDelete({
    remove: () => {
      throw new Error('úložiště spadlo')
    },
    reread: () => {
      throw new Error('sem se nemá dojít')
    },
    currentLog: first.data,
    date: '2026-12-22',
  })
  assert.deepEqual(thrown, { ok: false, reason: 'unconfirmed', log: first.data, fresh: false })
  assert.deepEqual(serverLog, [{ date: '2026-12-22', weight: 81.4 }])
})

test('zápis: odmítnutí serverem a výjimka nejsou úspěch; úspěch vrací čerstvý seznam', async () => {
  start([{ date: '2026-12-20', weight: 82 }])
  const first = await be.getBodyweightLog(USER)
  const flowWrite = (weight, date) =>
    runWrite({ write: () => be.addBodyweight(USER, weight, date), reread: () => be.getBodyweightLog(USER), currentLog: first.data })

  mode = 'write400'
  calls.length = 0
  assert.deepEqual(await flowWrite(81.4, '2026-12-22'), { ok: false, reason: 'rejected', log: first.data, fresh: false })
  assert.deepEqual(calls, ['POST /bodyweight'])

  const thrown = await runWrite({
    write: () => {
      throw new Error('QuotaExceededError')
    },
    reread: () => be.getBodyweightLog(USER),
    currentLog: null,
  })
  assert.deepEqual(thrown, { ok: false, reason: 'unconfirmed', log: [], fresh: false })

  mode = 'ok'
  const ok = await flowWrite(81.4, '2026-12-22')
  assert.equal(ok.ok, true)
  assert.equal(ok.fresh, true)
  assert.deepEqual(ok.entry, { date: '2026-12-22', weight: 81.4 })
  assert.deepEqual(ok.log, TWO)
  // tentýž den znovu: jeden záznam, nová váha
  const twice = await flowWrite(81.9, '2026-12-22')
  assert.deepEqual(twice.log, [TWO[0], { date: '2026-12-22', weight: 81.9 }])
})

test('smazání účtu se nepovedlo → cíl trackeru v telefonu zůstává', async () => {
  start([])
  assert.equal(be.setWeightGoal(USER, 'maintain'), true)
  mode = 'account500'
  const res = await be.deleteAccount(USER)
  assert.ok(res.error, 'server smazání odmítl')
  assert.equal(be.getWeightGoal(USER), 'maintain')
  assert.equal(store.gymrat_token, 'test-token', 'přihlášení zůstává')
})

// Poslední test souboru: smazání účtu zahodí přihlašovací token.
test('smazání účtu uklidí z telefonu i cíl trackeru — a jen svůj', async () => {
  start([])
  assert.equal(be.setWeightGoal(USER, 'bulk'), true)
  store.gymrat_weight_goal_u_other = JSON.stringify('cut')
  const res = await be.deleteAccount(USER)
  assert.equal(res.error, null)
  assert.deepEqual(calls, ['DELETE /auth/me'])
  assert.equal(store['gymrat_weight_goal_' + USER], undefined)
  assert.equal(be.getWeightGoal(USER), null)
  assert.equal(store.gymrat_weight_goal_u_other, JSON.stringify('cut'), 'cíl jiného účtu zůstává')
})

test('Wi-Fi portál: seznam bez kopie hlásí chybu a dobrou kopii v keši HTML nepřepíše', async () => {
  start([])
  // Dřívější testy keš mažou (smazání účtu) — kopii si tu založíme znovu.
  store.setItem('gymrat_cache:/workouts', JSON.stringify([{ id: 1, name: 'Push' }]))
  store.removeItem('gymrat_cache:/measurements')
  mode = 'portal'
  const cacheBefore = store.getItem('gymrat_cache:/workouts')
  // /measurements v keši není → žádná kopie, musí přijít chyba, ne „prázdno".
  const m = await be.getMeasurements(USER)
  assert.equal(m.data, null)
  assert.equal(m.error.offline, true)
  // /workouts kopii má → ukáže se ona a v keši zůstane.
  const w = await be.listWorkouts(USER)
  assert.deepEqual(w.data, [{ id: 1, name: 'Push' }])
  assert.equal(w.stale, true)
  assert.equal(store.getItem('gymrat_cache:/workouts'), cacheBefore)
})

test('export v API režimu: stará kopie z keše ani výpadek nejsou záloha', async () => {
  const { collectExport } = await import('../src/lib/exportData.js')
  start([])
  mode = 'portal'
  const viaPortal = await collectExport(be, USER)
  assert.equal(viaPortal.data, undefined)
  assert.match(viaPortal.error, /^Could not load /)
  // Server odpovídá, ale /form-resets a další cesty vrací 404 → taky žádný soubor.
  mode = 'ok'
  const partial = await collectExport(be, USER)
  assert.equal(partial.data, undefined)
  assert.match(partial.error, /^Could not load /)
})
