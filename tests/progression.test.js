// Pravidla progrese majitele: horní hranice rozsahu → přidej váhu; přidaná
// váha je vždycky progress; regress je jen méně opakování bez přidané váhy.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compareSets, heaviestSet, parseRepRange, suggestProgression } from '../src/lib/progression.js'
import { buildReview } from '../src/lib/sessionReview.js'

const S = (weight, reps, rir = null) => ({ weight, reps, rir })
const last = (...sets) => ({ sets })
const workout = (id, day, ...sets) => ({
  id,
  name: 'Push',
  finished_at: `2026-12-${day}T18:00:00Z`,
  exercises: [{ name: 'Bench Press', sets }],
})
const verdict = (now, prev) => buildReview(workout('b', 21, ...now), [workout('a', 14, ...prev)]).items[0].verdict

test('rozsah opakování: pomlčky, jedno číslo a nesmysly', () => {
  assert.deepEqual(parseRepRange('4-8'), { lo: 4, hi: 8 })
  assert.deepEqual(parseRepRange('6–10'), { lo: 6, hi: 10 })
  assert.deepEqual(parseRepRange(' 8 reps'), { lo: 8, hi: 8 })
  for (const t of ['', null, undefined, 'AMRAP', '5x5', '0']) assert.equal(parseRepRange(t), null, String(t))
})

test('4–8 a padlo 8 → přidat váhu a začít od 4', () => {
  const s = suggestProgression(last(S(60, 8), S(60, 7), S(60, 6)), '4-8')
  assert.equal(s.addWeight, true)
  assert.equal(s.weight, 62.5)
  assert.equal(s.reps, 4)
})

test('4–8 a padlo 7 → stejná váha, o opakování víc, i když zbývala síla', () => {
  const s = suggestProgression(last(S(60, 7, 3)), '4–8')
  assert.equal(s.addWeight, false)
  assert.equal(s.weight, 60)
  assert.equal(s.reps, 8)
})

test('rozhoduje nejtěžší série, ne lehčí s víc opakováními', () => {
  assert.equal(suggestProgression(last(S(60, 8), S(65, 5)), '4-8').weight, 65)
  assert.deepEqual(heaviestSet([S(60, 8), S(65, 3), S(65, 5)]).reps, 5)
})

test('bez rozsahu platí dosavadní pravidlo', () => {
  assert.equal(suggestProgression(last(S(60, 12)), '').weight, 62.5)
  assert.equal(suggestProgression(last(S(60, 8)), '').reps, 9)
  assert.equal(suggestProgression(null, '4-8'), null)
})

test('přidaná váha je progress i s méně opakováními a menším objemem', () => {
  assert.equal(compareSets(S(62.5, 4), S(60, 8)), 'up')
  assert.equal(verdict([S(62.5, 4)], [S(60, 8), S(60, 8), S(60, 8)]), 'up')
  // Přidáno jen v jedné sérii, lehčí série zůstaly.
  assert.equal(verdict([S(60, 8), S(65, 3)], [S(60, 8), S(60, 8)]), 'up')
})

test('regress jen při méně opakováních bez přidané váhy', () => {
  assert.equal(verdict([S(60, 7)], [S(60, 8)]), 'down')
  assert.equal(verdict([S(60, 8)], [S(60, 8)]), 'same')
  assert.equal(verdict([S(60, 9)], [S(60, 8)]), 'up')
  // Méně sérií = menší objem, ale opakování drží.
  assert.equal(verdict([S(60, 8)], [S(60, 8), S(60, 8), S(60, 8)]), 'same')
  assert.equal(verdict([S(55, 8)], [S(60, 8)]), 'same')
})

test('u progressu rozbor nevaruje ani kvůli objemu', () => {
  const r = buildReview(workout('b', 21, S(62.5, 4)), [workout('a', 14, S(60, 8), S(60, 8), S(60, 8))])
  assert.deepEqual(r.watch, [])
  assert.equal(r.down, 0)
  assert.ok(r.volumeDeltaPct < 0)
})
