// Úložiště váhy v LOKÁLNÍM režimu, na skutečném src/lib/backend.js.
//
// Hlavní otázka: přežijí aktualizaci appky všechna stará data? Výchozí stav
// je otisk localStorage, který zapsal kód PŘED trackerem váhy (viz
// fixtures/old-version-local.json — vyrobily ho skutečné funkce staré verze,
// ne ruka). Testy nad ním pouštějí nový kód a hlídají, že se tréninky
// nezmění ani o bajt a že tracker sahá jen na své klíče.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadBackend, makeStorage, snapshot, changedKeys } from './helpers/loadBackend.mjs'
import { readLogResponse, readWriteResponse, runDelete, runWrite, settleWrite, settleDelete } from '../src/lib/weightLog.js'
import { analyzeWeight } from '../src/lib/weightTrend.js'

const fixture = JSON.parse(readFileSync(new URL('./fixtures/old-version-local.json', import.meta.url), 'utf8'))
const A = fixture.meta.users.a
const B = fixture.meta.users.b

const store = makeStorage(fixture.storage)
const OLD = snapshot(store)
let fetchCalls = 0
const be = await loadBackend({
  env: {},
  storage: store,
  fetch: () => {
    fetchCalls++
    throw new Error('síť se v lokálním režimu nesmí použít')
  },
})

// Každý test začíná znovu ze starého otisku.
function reset() {
  for (const k of Object.keys(store)) delete store[k]
  for (const [k, v] of Object.entries(fixture.storage)) store[k] = v
}
const K_BW = (id) => 'gymrat_bodyweight_' + id
const K_GOAL = (id) => 'gymrat_weight_goal_' + id
const profileOf = (id) => JSON.parse(store.gymrat_profiles)[id]
const logOf = (id) => JSON.parse(store[K_BW(id)] || '[]')

test('lokální režim: import modulu do úložiště nic nezapíše', () => {
  assert.equal(be.LOCAL_MODE, true)
  assert.equal(snapshot(store), OLD)
})

test('čtení nové obrazovky nic nemění — žádná migrace, žádné nové klíče', async () => {
  reset()
  const log = await be.getBodyweightLog(A)
  assert.equal(be.getWeightGoal(A), null)
  await be.getProfile(A)
  await be.listWorkouts(A)
  assert.equal(snapshot(store), OLD)
  // Starý log se načte celý, včetně záznamu, který by nová obrazovka nepřijala.
  assert.deepEqual(log.data, JSON.parse(fixture.storage[K_BW(A)]))
  assert.ok(log.data.some((e) => e.date === '2026-12-12' && e.weight === 5))
})

test('tréninky ze staré verze se načtou všechny a beze změny', async () => {
  reset()
  const old = JSON.parse(fixture.storage.gymrat_workouts)
  for (const [id, expected] of [
    [A, 3],
    [B, 1],
  ]) {
    const { data, error } = await be.listWorkouts(id)
    assert.equal(error, null)
    assert.equal(data.length, expected)
    for (const w of data) {
      assert.deepEqual(
        w,
        old.find((o) => o.id === w.id)
      )
    }
  }
})

test('operace trackeru mění jen log váhy, váhu v profilu a cíl — tréninky ani bajt', async () => {
  reset()
  const allowed = new Set([K_BW(A), K_GOAL(A), 'gymrat_profiles'])
  const check = (step) => {
    const changed = changedKeys(OLD, snapshot(store))
    for (const k of changed) assert.ok(allowed.has(k), `${step}: změnil se cizí klíč ${k}`)
    assert.equal(store.gymrat_workouts, fixture.storage.gymrat_workouts, `${step}: tréninky`)
    assert.equal(store[K_BW(B)], fixture.storage[K_BW(B)], `${step}: log druhého účtu`)
    // V profilech se smí lišit jen bodyweight účtu A.
    const before = JSON.parse(fixture.storage.gymrat_profiles)
    const after = JSON.parse(store.gymrat_profiles)
    assert.deepEqual({ ...after[A], bodyweight: null }, { ...before[A], bodyweight: null }, `${step}: profil A`)
    assert.deepEqual(after[B], before[B], `${step}: profil B`)
  }

  assert.equal(be.setWeightGoal(A, 'cut'), true)
  check('výběr cíle')
  assert.equal((await be.addBodyweight(A, 81.2, '2026-12-22')).error, null)
  check('zápis za dnešek')
  assert.equal((await be.addBodyweight(A, 82.0, '2026-12-01')).error, null)
  check('zápis za minulý den')
  assert.equal((await be.addBodyweight(A, 81.4, '2026-12-22')).error, null)
  check('druhý zápis za stejný den')
  assert.equal((await be.addBodyweight(A, 82.2, '2026-12-03')).error, null)
  check('oprava staršího záznamu')
  assert.equal((await be.deleteBodyweight(A, '2026-12-01')).error, null)
  check('smazání')
  assert.equal(be.setWeightGoal(A, 'bulk'), true)
  check('změna cíle')

  // Změna cíle historii váhy nechává být.
  const withGoal = store[K_BW(A)]
  be.setWeightGoal(A, 'maintain')
  assert.equal(store[K_BW(A)], withGoal)
  // Starý záznam mimo dnešní rozsah nikdo potichu nezahodil.
  assert.ok(logOf(A).some((e) => e.date === '2026-12-12' && e.weight === 5))
  // Souhrny, které se z tréninků počítají, zůstaly.
  assert.equal(profileOf(A).total_xp, JSON.parse(fixture.storage.gymrat_profiles)[A].total_xp)
})

test('druhý zápis za stejný den nevytvoří duplikát', async () => {
  reset()
  const before = logOf(A).length
  await be.addBodyweight(A, 80.2, '2026-12-20')
  await be.addBodyweight(A, 80.6, '2026-12-20')
  const sameDay = logOf(A).filter((e) => e.date === '2026-12-20')
  assert.deepEqual(sameDay, [{ date: '2026-12-20', weight: 80.6 }])
  assert.equal(logOf(A).length, before + 1)
  // Log zůstává seřazený podle data.
  const dates = logOf(A).map((e) => e.date)
  assert.deepEqual(dates, [...dates].sort())
})

// Tohle chování je staré (addBodyweight / deleteBodyweight se neměnily).
// Test ho jen zapisuje, protože na něm stojí text potvrzení při mazání:
// váha v profilu jde do objemu cviků s vlastní vahou.
test('váha v profilu vždy odpovídá nejnovějšímu záznamu; bez záznamů je prázdná', async () => {
  reset()
  assert.equal(profileOf(A).bodyweight, 81.6) // poslední záznam 2026-12-17
  await be.addBodyweight(A, 83.0, '2026-12-05') // starší den než poslední záznam
  assert.equal(profileOf(A).bodyweight, 81.6)
  await be.addBodyweight(A, 80.9, '2026-12-21') // nový nejnovější
  assert.equal(profileOf(A).bodyweight, 80.9)
  await be.deleteBodyweight(A, '2026-12-21')
  assert.equal(profileOf(A).bodyweight, 81.6)

  await be.deleteBodyweight(B, '2026-12-01')
  assert.equal(profileOf(B).bodyweight, 94.8)
  await be.deleteBodyweight(B, '2026-12-15') // poslední zbylý záznam
  assert.equal(profileOf(B).bodyweight, null)
  // Uložené tréninky se zpětně nepřepočítávají.
  assert.equal(store.gymrat_workouts, fixture.storage.gymrat_workouts)
})

test('cíl: výchozí nic, uložení, nesmysl se neuloží, poškozená hodnota = nic', () => {
  reset()
  assert.equal(be.getWeightGoal(A), null)
  for (const goal of be.WEIGHT_GOALS) {
    assert.equal(be.setWeightGoal(A, goal), true)
    assert.equal(be.getWeightGoal(A), goal)
  }
  assert.equal(be.setWeightGoal(A, 'shred'), false)
  assert.equal(be.setWeightGoal(A, null), false)
  assert.equal(be.getWeightGoal(A), 'bulk')
  assert.equal(be.getWeightGoal(B), null, 'cíl je vázaný na účet')

  store[K_GOAL(A)] = '"shred"'
  assert.equal(be.getWeightGoal(A), null)
  store[K_GOAL(A)] = '{not json'
  assert.equal(be.getWeightGoal(A), null)
})

test('plné úložiště: cíl se neuloží a funkce to přizná', () => {
  reset()
  assert.equal(be.setWeightGoal(A, 'cut'), true)
  const real = globalThis.localStorage
  // Úložiště, které odmítne každý zápis (plná kvóta telefonu).
  globalThis.localStorage = new Proxy(real, {
    get: (target, prop) =>
      prop === 'setItem'
        ? () => {
            throw new Error('QuotaExceededError')
          }
        : Reflect.get(target, prop),
  })
  try {
    assert.equal(be.setWeightGoal(A, 'bulk'), false)
  } finally {
    globalThis.localStorage = real
  }
  assert.equal(be.getWeightGoal(A), 'cut', 'platí poslední cíl, který se opravdu uložil')
})

// Úložiště, které odmítne každý zápis (plná kvóta) nebo i čtení (zakázané
// úložiště v soukromém režimu prohlížeče).
function withBrokenStorage(broken, fn) {
  const real = globalThis.localStorage
  globalThis.localStorage = new Proxy(real, {
    get: (target, prop) =>
      broken.includes(prop)
        ? () => {
            throw new Error('QuotaExceededError')
          }
        : Reflect.get(target, prop),
  })
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      globalThis.localStorage = real
    })
}

test('úložiště vyhazuje výjimky: cíl se nenačte ani neuloží, nic nespadne a nic se nepoškodí', async () => {
  reset()
  assert.equal(be.setWeightGoal(A, 'cut'), true)
  const before = snapshot(store)
  await withBrokenStorage(['setItem', 'getItem'], () => {
    assert.equal(be.getWeightGoal(A), null, 'nečitelné úložiště = cíl nevybrán, ne pád obrazovky')
    for (const goal of be.WEIGHT_GOALS) assert.equal(be.setWeightGoal(A, goal), false)
    assert.equal(be.setWeightGoal(A, 'shred'), false)
  })
  assert.equal(snapshot(store), before)
  assert.equal(be.getWeightGoal(A), 'cut')
})

test('plné úložiště: zápis ani smazání váhy se nevydávají za úspěch a data zůstanou', async () => {
  reset()
  const before = snapshot(store)
  const first = await be.getBodyweightLog(A)
  await withBrokenStorage(['setItem'], async () => {
    const written = await runWrite({ write: () => be.addBodyweight(A, 81.3, '2026-12-22'), reread: () => be.getBodyweightLog(A), currentLog: first.data })
    assert.deepEqual(written, { ok: false, reason: 'unconfirmed', log: first.data, fresh: false })
    const deleted = await runDelete({ remove: () => be.deleteBodyweight(A, '2026-12-17'), reread: () => be.getBodyweightLog(A), currentLog: first.data, date: '2026-12-17' })
    assert.deepEqual(deleted, { ok: false, reason: 'unconfirmed', log: first.data, fresh: false })
  })
  assert.equal(snapshot(store), before, 'neúspěšný pokus nesmí v úložišti nic změnit')
})

test('celý průběh v lokálním režimu: zápis, přepis téhož dne, smazání, smazání neexistujícího dne', async () => {
  reset()
  const first = await be.getBodyweightLog(A)
  const flow = { reread: () => be.getBodyweightLog(A) }
  const added = await runWrite({ ...flow, write: () => be.addBodyweight(A, 81.3, '2026-12-22'), currentLog: first.data })
  assert.equal(added.ok, true)
  assert.equal(added.fresh, true)
  const again = await runWrite({ ...flow, write: () => be.addBodyweight(A, 81.1, '2026-12-22'), currentLog: added.log })
  assert.equal(again.log.filter((e) => e.date === '2026-12-22').length, 1)
  assert.equal(again.log.length, first.data.length + 1)
  // doplnění minulého dne se zařadí podle data
  const past = await runWrite({ ...flow, write: () => be.addBodyweight(A, 82.2, '2026-11-30'), currentLog: again.log })
  assert.deepEqual(past.log.map((e) => e.date), [...past.log.map((e) => e.date)].sort())
  assert.equal(profileOf(A).bodyweight, 81.1, 'váha v profilu je pořád ta nejnovější podle data')

  const removed = await runDelete({ ...flow, remove: () => be.deleteBodyweight(A, '2026-12-22'), currentLog: past.log, date: '2026-12-22' })
  assert.equal(removed.ok, true)
  assert.ok(!removed.log.some((e) => e.date === '2026-12-22'))
  const missing = await runDelete({ ...flow, remove: () => be.deleteBodyweight(A, '2020-01-01'), currentLog: removed.log, date: '2020-01-01' })
  assert.equal(missing.ok, true)
  assert.deepEqual(missing.log, removed.log)
})

test('stará data s neplatnou vahou: záznam zůstane v úložišti, do výpočtu nejde a jde opravit i smazat', async () => {
  reset()
  const raw = (await be.getBodyweightLog(A)).data
  assert.ok(raw.some((e) => e.weight === 5), 'kontrola testu: otisk obsahuje váhu 5 kg ze starého formuláře')
  const a = analyzeWeight(raw, { today: '2026-12-22', goal: null })
  assert.deepEqual(a.invalid, [{ date: '2026-12-12', weight: 5, reason: 'range' }])
  assert.equal(a.series.length, raw.length - 1)
  assert.equal(a.last.weight, 81.6)
  assert.equal(store[K_BW(A)], fixture.storage[K_BW(A)], 'čtení a výpočet starý záznam nemažou ani neopravují')

  // oprava: nová váha na tentýž den záznam přepíše
  const fixed = await runWrite({ write: () => be.addBodyweight(A, 81.8, '2026-12-12'), reread: () => be.getBodyweightLog(A), currentLog: raw })
  assert.equal(fixed.ok, true)
  assert.deepEqual(analyzeWeight(fixed.log, { today: '2026-12-22', goal: null }).invalid, [])
  assert.equal(profileOf(A).bodyweight, 81.6, 'oprava staršího dne váhu v profilu nemění')
})

test('smazání účtu uklidí i cíl — a jen svůj', async () => {
  reset()
  be.setWeightGoal(A, 'cut')
  be.setWeightGoal(B, 'bulk')
  assert.equal((await be.deleteAccount(A)).error, null)
  assert.equal(store[K_GOAL(A)], undefined)
  assert.equal(store[K_BW(A)], undefined)
  assert.equal(be.getWeightGoal(B), 'bulk')
  assert.equal(store[K_BW(B)], fixture.storage[K_BW(B)])
})

test('odpovědi lokální větve projdou vyhodnocením obrazovky', async () => {
  reset()
  const first = await be.getBodyweightLog(A)
  assert.equal(readLogResponse(first).kind, 'ok')

  const written = await be.addBodyweight(A, 81.3, '2026-12-22')
  assert.deepEqual(readWriteResponse(written), { ok: true, entry: { date: '2026-12-22', weight: 81.3 } })
  const afterWrite = settleWrite(first.data, written, await be.getBodyweightLog(A))
  assert.equal(afterWrite.ok, true)
  assert.ok(afterWrite.log.some((e) => e.date === '2026-12-22' && e.weight === 81.3))

  const deleted = await be.deleteBodyweight(A, '2026-12-22')
  const afterDelete = settleDelete(afterWrite.log, '2026-12-22', deleted, await be.getBodyweightLog(A))
  assert.equal(afterDelete.ok, true)
  assert.ok(!afterDelete.log.some((e) => e.date === '2026-12-22'))
})

test('lokální režim si na síť nesáhl', () => {
  assert.equal(fetchCalls, 0)
})
