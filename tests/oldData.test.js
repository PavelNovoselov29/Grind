// Stará data v nové verzi: otisk localStorage, který zapsala verze před
// redesignem (fixtures/old-version-local.json — vyrobily ho skutečné funkce
// staré verze), se otevře novým kódem a nesmí z něj nic zmizet ani se
// přepsat. Hlídá to, co nové obrazovky čtou: tréninky, rozdělaný trénink,
// rutiny, splity, rekordy, nastavení strojů, míry a jídlo.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadBackend, makeStorage, snapshot } from './helpers/loadBackend.mjs'
import { effectiveSet, canLog, firstOpenSet } from '../src/lib/setPrefill.js'
import { loadRest, saveRest } from '../src/lib/rest.js'

const fixture = JSON.parse(readFileSync(new URL('./fixtures/old-version-local.json', import.meta.url), 'utf8'))
const A = fixture.meta.users.a
const B = fixture.meta.users.b

const store = makeStorage(fixture.storage)
const OLD = snapshot(store)
const be = await loadBackend({
  env: {},
  storage: store,
  fetch: () => {
    throw new Error('síť se v lokálním režimu nesmí použít')
  },
})
function reset() {
  for (const k of Object.keys(store)) delete store[k]
  for (const [k, v] of Object.entries(fixture.storage)) store[k] = v
}
const oldWorkouts = JSON.parse(fixture.storage.gymrat_workouts)

test('všechny tréninky obou účtů jsou na místě, žádný navíc ani méně', async () => {
  reset()
  for (const id of [A, B]) {
    const mine = oldWorkouts.filter((w) => w.user_id === id)
    const { data, error } = await be.listWorkouts(id)
    assert.equal(error, null)
    assert.equal(data.length, mine.length)
    assert.deepEqual(data.map((w) => w.id).sort(), mine.map((w) => w.id).sort())
    // Každý se dá otevřít i jednotlivě a má všechny své série.
    for (const w of mine) {
      const one = await be.getWorkout(id, w.id)
      assert.equal(one.error, null)
      const sets = (x) => (x.exercises || []).reduce((n, e) => n + (e.sets || []).length, 0)
      assert.equal(sets(one.data), sets(w))
      assert.equal(one.data.name, w.name)
      assert.equal(one.data.finished_at, w.finished_at)
    }
  }
  assert.equal(snapshot(store), OLD)
})

test('čtení všeho, co čtou nové obrazovky, úložiště nezmění ani o bajt', async () => {
  reset()
  await be.getProfile(A)
  await be.listWorkouts(A)
  await be.listRoutines(A)
  await be.listSplits(A)
  be.getSplitPrefs(A)
  be.loadDraft(A)
  await be.getLastPerformance(A)
  await be.getBestLifts(A)
  await be.getBestE1rms(A)
  await be.getSetHistory(A, 'Bench Press')
  await be.getFormResets(A)
  await be.getExerciseSettings(A)
  await be.getBodyweightLog(A)
  await be.getMeasurements(A)
  await be.getNutritionGoal(A)
  await be.getFoodLog(A)
  await be.listExercises()
  be.pendingWorkouts(A)
  assert.equal(snapshot(store), OLD)
})

test('rozdělaný trénink ze staré verze se načte a nová obrazovka s ním umí pracovat', () => {
  reset()
  const old = JSON.parse(fixture.storage['gymrat_draft_' + A])
  const draft = be.loadDraft(A)
  assert.deepEqual(draft, old)
  // Staré série nemají pole `done`. Nová obrazovka je bere jako nezapsané
  // s vyplněnými čísly: tlačítko „Log set" je hned použitelné a nic se neztratí.
  const sets = draft.exercises[0].sets
  assert.deepEqual(firstOpenSet(draft.exercises), { i: 0, j: 0 })
  const eff = effectiveSet(sets, 0, [])
  assert.equal(Number(eff.weight), 80)
  assert.equal(Number(eff.reps), 5)
  assert.equal(canLog(eff), true)
  assert.equal(snapshot(store), OLD)
})

test('rutiny, rekordy a nastavení strojů ze staré verze zůstaly', async () => {
  reset()
  const routines = await be.listRoutines(A)
  assert.deepEqual(routines.data.custom, JSON.parse(fixture.storage['gymrat_routines_' + A]))
  const lifts = await be.getBestLifts(A)
  assert.deepEqual(lifts.data ?? lifts, JSON.parse(fixture.storage['gymrat_lifts_' + A]))
  const settings = await be.getExerciseSettings(A)
  assert.deepEqual(settings.data ?? settings, JSON.parse(fixture.storage['gymrat_exercise_settings_' + A]))
  assert.equal(snapshot(store), OLD)
})

test('uložené staré téma platí dál — nikomu se po aktualizaci nezmění vzhled', async () => {
  const { THEMES, resolveTheme } = await import('../src/lib/theme.js')
  const saved = fixture.storage['gymrat-theme']
  assert.ok(THEMES.some((t) => t.id === saved), `téma ${saved} v nové verzi chybí`)
  assert.equal(resolveTheme(saved), saved)
})

test('nový klíč časovače odpočinku se s daty nikoho nesráží', () => {
  reset()
  const before = Object.keys(store).sort()
  globalThis.localStorage = store
  saveRest({ endAt: Date.now() + 90000, total: 90 })
  assert.ok(loadRest())
  const added = Object.keys(store).filter((k) => !before.includes(k))
  assert.deepEqual(added, ['grind.rest'])
  saveRest(null)
  assert.equal(snapshot(store), OLD)
})

test('export: obsahuje všechno ze starých dat a při chybě načtení soubor nevznikne', async () => {
  reset()
  const { collectExport } = await import('../src/lib/exportData.js')
  const { data, error } = await collectExport(be, A)
  assert.equal(error, undefined)
  assert.equal(data.workouts.length, oldWorkouts.filter((w) => w.user_id === A).length)
  assert.deepEqual(data.bodyweight, JSON.parse(fixture.storage['gymrat_bodyweight_' + A]))
  assert.deepEqual(data.measurements, JSON.parse(fixture.storage['gymrat_measurements_' + A]))
  assert.deepEqual(data.food_log, JSON.parse(fixture.storage['gymrat_foodlog_' + A]))
  assert.deepEqual(data.nutrition_goal, JSON.parse(fixture.storage['gymrat_nutrition_goal_' + A]))
  assert.deepEqual(data.routines, JSON.parse(fixture.storage['gymrat_routines_' + A]))
  assert.deepEqual(data.exercise_settings, JSON.parse(fixture.storage['gymrat_exercise_settings_' + A]))
  assert.deepEqual(data.workout_in_progress, JSON.parse(fixture.storage['gymrat_draft_' + A]))
  assert.equal(data.profile.username, 'Anna')
  // Export jen čte.
  assert.equal(snapshot(store), OLD)

  // Jedna část selže (server neodpověděl) → žádná „záloha" s nulou tréninků.
  const breakPart = (name, value) => ({
    ...be,
    readForExport: async (id) => {
      const r = await be.readForExport(id)
      r.results[r.names.indexOf(name)] = value
      return r
    },
  })
  const failed = await collectExport(breakPart('workouts', { data: null, error: { message: 'offline' } }), A)
  assert.equal(failed.data, undefined)
  assert.match(failed.error, /workouts/)
  // Odpověď bez chyby, ale i bez dat (prázdné tělo) není seznam → žádný soubor.
  assert.match((await collectExport(breakPart('bodyweight', { data: null, error: null }), A)).error, /bodyweight/)
  assert.match((await collectExport(breakPart('form_resets', { data: null, error: { status: 500 } }), A)).error, /form resets/)
  // Cvik pojmenovaný „error" nebo „data" v mapě nastavení export nerozbije.
  const odd = await collectExport(breakPart('exercise_settings', { data: { error: { kind: 'stack' }, data: { kind: 'plates' } }, error: null }), A)
  assert.deepEqual(Object.keys(odd.data.exercise_settings), ['error', 'data'])
  // Záloha nese i to, co je jen v telefonu.
  for (const k of ['custom_exercises', 'split_prefs', 'routine_layout', 'weight_goal', 'waiting_to_upload', 'not_accepted_by_server']) {
    assert.ok(k in data, `v záloze chybí ${k}`)
  }
})

test('minulý výkon jednostranného cviku nese stranu: přidaný cvik dostane tři série, ne šest', async () => {
  reset()
  const { initialSetCount } = await import('../src/lib/setPrefill.js')
  const all = JSON.parse(store.gymrat_workouts)
  const lr = ['L', 'R', 'L', 'R', 'L', 'R'].map((side) => ({ weight: 20, reps: 10, rir: null, is_warmup: false, side }))
  all.push({
    ...all.find((w) => w.user_id === A),
    id: 'w-unilateral-test',
    finished_at: '2099-01-01T10:00:00.000Z',
    exercises: [{ name: 'Test Single-Arm Row', sets: lr }],
  })
  store.gymrat_workouts = JSON.stringify(all)
  const prev = await be.getLastPerformance(A)
  assert.equal(prev['Test Single-Arm Row'].sets.length, 6)
  assert.equal(initialSetCount(prev['Test Single-Arm Row'].sets), 3)
  reset()
})
