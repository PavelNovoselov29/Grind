// Libry jsou jen převod při zobrazení; data zůstávají v kilech.
import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'

const mem = new Map()
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) }
const u = await import('../src/lib/units.js')
const { suggestProgression } = await import('../src/lib/progression.js')
const { rankInfo, rankScore } = await import('../src/lib/exerciseRanks.js')
const tx = await import('../src/lib/weightTexts.js')
const { parseWeightInput } = await import('../src/lib/weightTrend.js')

afterEach(() => u.setUnit('kg'))

test('kila: nic se nemění, ani rozepsaný text', () => {
  assert.equal(u.withUnit(62.5), '62.5 kg')
  assert.equal(u.textToKg('62.'), '62.')
  assert.equal(u.kgToText('62.25'), '62.25')
})

test('libry: co člověk napíše, to po uložení uvidí', () => {
  u.setUnit('lb')
  for (let v = 2.5; v <= 700; v += 2.5) assert.equal(u.kgToText(u.textToKg(String(v))), String(v))
  assert.equal(u.withUnit(60), '132.3 lb')
  assert.equal(u.textToKg(''), '')
  assert.equal(u.textToKg('-'), '')
})

test('libry: přidání váhy jde po 5 lb', () => {
  u.setUnit('lb')
  const s = suggestProgression({ sets: [{ weight: u.fromUnit(135), reps: 8 }] }, '4-8')
  assert.equal(u.withUnit(s.weight), '140 lb')
})

test('libry: tělesná váha se zapisuje i kontroluje v librách', () => {
  u.setUnit('lb')
  const p = parseWeightInput('180.5', (n) => Math.round(u.fromUnit(n) * 100) / 100)
  assert.equal(p.ok, true)
  assert.equal(tx.formatKg(p.value), '180.5')
  assert.equal(tx.INPUT_ERRORS.range, 'Enter a weight between 66.1 and 661.4 lb.')
})

const bench = { name: 'Bench Press', equipment: 'barbell' }
test('rank počítá opakování a nikdy neklesne pod nejtěžší váhu', () => {
  const e = (w, r) => w * (1 + r / 30)
  assert.equal(rankScore(60, e(60, 1)), 60)
  assert.equal(rankScore(60, e(60, 5)), 60)
  assert.equal(rankScore(60, e(60, 12)), 72)
  assert.equal(rankScore(60, e(60, 30)), 72, 'strop')
  assert.equal(rankScore(60, 0), 60)
  assert.ok(rankInfo(bench, null, 60, e(60, 12)).score > rankInfo(bench, null, 60, e(60, 1)).score)
})

test('plný zásobník se musí opravdu zvednout', () => {
  const m = { name: 'Lat Pulldown', equipment: 'cable' }
  const set = { kind: 'stack', fullStack: 100, step: 5 }
  const reps = rankInfo(m, set, 95, 95 * 1.4)
  const full = rankInfo(m, set, 100, 100 * 1.4)
  assert.equal(full.score, 100)
  assert.equal(full.progress.index, reps.progress.index + 1)
})
