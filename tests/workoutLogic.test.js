// Logika zápisu série: předvyplnění, kroky, kotouče na ose, pauza.
// Hlídá hlavně chybu, kterou noční směna našla: série odškrtnutá bez čísel
// se při dokončení tréninku tiše zahodila.
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { effectiveSet, weightStep, stepValue, canLog, nextOpenSet, firstOpenSet } from '../src/lib/setPrefill.js'
import { platesPerSide, platesText } from '../src/lib/plates.js'

const empty = (extra = {}) => ({ weight: '', reps: '', rir: '', is_warmup: false, done: false, ...extra })

describe('předvyplnění série', () => {
  const prev = [
    { weight: 60, reps: 8 },
    { weight: 60, reps: 6 },
  ]

  test('prázdná série převezme minulý výkon stejné pozice', () => {
    const sets = [empty(), empty()]
    assert.deepEqual(effectiveSet(sets, 0, prev), { weight: '60', reps: '8' })
    assert.deepEqual(effectiveSet(sets, 1, prev), { weight: '60', reps: '6' })
  })

  test('dnešní zapsaná váha má přednost před minulou, opakování zůstávají z minula', () => {
    const sets = [empty({ weight: '62.5', reps: '8', done: true }), empty()]
    assert.deepEqual(effectiveSet(sets, 1, prev), { weight: '62.5', reps: '6' })
  })

  test('zadaná hodnota vyhrává nad vším', () => {
    const sets = [empty({ weight: '62.5', reps: '8', done: true }), empty({ weight: '55', reps: '12' })]
    assert.deepEqual(effectiveSet(sets, 1, prev), { weight: '55', reps: '12' })
  })

  test('série navíc oproti minulu bere poslední minulou', () => {
    const sets = [empty(), empty(), empty()]
    assert.deepEqual(effectiveSet(sets, 2, prev), { weight: '60', reps: '6' })
  })

  test('cíl z návrhu progrese má přednost před minulými opakováními', () => {
    const sets = [empty({ weight: '62.5', target: '8' })]
    assert.deepEqual(effectiveSet(sets, 0, [{ weight: 60, reps: 10 }]), { weight: '62.5', reps: '8' })
  })

  test('cvik bez historie: nic se nevymýšlí a zapsat nejde', () => {
    const eff = effectiveSet([empty()], 0, [])
    assert.deepEqual(eff, { weight: '', reps: '' })
    assert.equal(canLog(eff), false)
  })

  test('bez historie se druhá série předvyplní z první zapsané', () => {
    const sets = [empty({ weight: '40', reps: '10', done: true }), empty()]
    assert.deepEqual(effectiveSet(sets, 1, []), { weight: '40', reps: '10' })
  })

  test('jednoruční cvik: strana bere poslední zapsanou sérii STEJNÉ strany', () => {
    const sets = [
      empty({ side: 'L', weight: '14', reps: '10', done: true }),
      empty({ side: 'R', weight: '12', reps: '9', done: true }),
      empty({ side: 'L' }),
      empty({ side: 'R' }),
    ]
    assert.equal(effectiveSet(sets, 2, []).weight, '14')
    assert.equal(effectiveSet(sets, 3, []).weight, '12')
  })

  test('starý rozdělaný trénink (čísla místo textů, bez `done`) se čte dál', () => {
    const sets = [{ weight: 80, reps: 5, rir: 2, is_warmup: false }]
    assert.deepEqual(effectiveSet(sets, 0, []), { weight: '80', reps: '5' })
  })

  test('váha 0 s opakováními jde zapsat (cviky s vlastní vahou)', () => {
    assert.equal(canLog({ weight: '', reps: '8' }), true)
    assert.equal(canLog({ weight: '0', reps: '0' }), false)
  })
})

describe('kroky − / +', () => {
  test('krok váhy: kilo pod 20 kg, jinak 2.5; stroj má krok cihličky', () => {
    assert.equal(weightStep('8'), 1)
    assert.equal(weightStep('20'), 2.5)
    assert.equal(weightStep('60', { kind: 'stack', step: 5 }), 5)
    assert.equal(weightStep('60', { kind: 'plates' }), 2.5)
  })

  test('bez plovoucích chyb a přes čárku', () => {
    assert.equal(stepValue('62.5', 2.5), '65')
    assert.equal(stepValue('82,5', 2.5), '85')
    assert.equal(stepValue('0.1', 0.2), '0.3')
  })

  test('nejde pod nulu ani nad 999.5', () => {
    assert.equal(stepValue('1', -2.5), '0')
    assert.equal(stepValue('999.5', 2.5), '999.5')
    assert.equal(stepValue('', 1), '1')
  })
})

describe('další série k zápisu', () => {
  const done = () => empty({ done: true })
  test('pokračuje v témže cviku, pak v dalším', () => {
    const ex = [{ sets: [done(), empty(), empty()] }, { sets: [empty()] }]
    assert.deepEqual(nextOpenSet(ex, 0, 0), { i: 0, j: 1 })
    const ex2 = [{ sets: [done(), done()] }, { sets: [empty()] }]
    assert.deepEqual(nextOpenSet(ex2, 0, 1), { i: 1, j: 0 })
  })

  test('kdo cvičí napřeskáčku, vrátí se k vynechanému až nakonec', () => {
    const ex = [{ sets: [empty()] }, { sets: [done(), done()] }]
    assert.deepEqual(nextOpenSet(ex, 1, 1), { i: 0, j: 0 })
  })

  test('všechno hotovo → null', () => {
    const ex = [{ sets: [done()] }]
    assert.equal(nextOpenSet(ex, 0, 0), null)
    assert.equal(firstOpenSet(ex), null)
    assert.equal(firstOpenSet([]), null)
  })
})

describe('kotouče na osu', () => {
  test('60 kg = 20 na stranu, 62.5 = 20 + 1.25', () => {
    assert.deepEqual(platesPerSide(60).plates, [20])
    assert.deepEqual(platesPerSide(62.5).plates, [20, 1.25])
    assert.equal(platesPerSide(62.5).exact, true)
  })

  test('100 kg = 25 + 15, 35 kg = 5 + 2.5', () => {
    assert.deepEqual(platesPerSide(100).plates, [25, 15])
    assert.deepEqual(platesPerSide(35).plates, [5, 2.5])
  })

  test('prázdná osa a váha pod osou', () => {
    assert.deepEqual(platesPerSide(20).plates, [])
    assert.equal(platesPerSide(15), null)
    assert.equal(platesPerSide(''), null)
    assert.equal(platesPerSide('abc'), null)
  })

  test('váha, která sadou nevyjde, se přizná', () => {
    const load = platesPerSide(61)
    assert.equal(load.exact, false)
    assert.deepEqual(load.plates, [20])
  })

  test('999.5 kg nespadne a součet sedí', () => {
    const load = platesPerSide(500)
    assert.equal(load.plates.reduce((a, b) => a + b, 0), 240)
    assert.equal(platesPerSide(999.5), null)
  })

  test('text pro čtečku a vedle obrázku', () => {
    assert.equal(platesText([25, 25, 5]), '2×25 + 5')
    assert.equal(platesText([]), 'empty bar')
  })
})

describe('pauza přežije zavření appky', () => {
  test('uložená běžící pauza se vrátí, doběhlá ne', async () => {
    const store = {}
    globalThis.localStorage = {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => (store[k] = String(v)),
      removeItem: (k) => delete store[k],
    }
    const { saveRest, loadRest } = await import('../src/lib/rest.js')
    const now = 1_000_000
    saveRest({ endAt: now + 60_000, total: 90 })
    assert.deepEqual(loadRest(now), { endAt: now + 60_000, total: 90 })
    assert.equal(loadRest(now + 61_000), null)
    saveRest(null)
    assert.equal(loadRest(now), null)
    store['grind.rest'] = '{nesmysl'
    assert.equal(loadRest(now), null)
  })
})

// ---- Co se uloží při dokončení (nálezy revize logiky) ----
const { finishPayload, adoptOldDraft, logAllFilled, cleanWeightInput, cleanRepsInput } = await import('../src/lib/setPrefill.js')
const set = (o = {}) => ({ weight: '', reps: '', rir: '', is_warmup: false, done: false, ...o })
const ex = (sets, o = {}) => ({ exercise_id: 'bench-press', name: 'Bench Press', sets, ...o })

test('rozsah opakování z plánu („8–12") nezablokuje zápis jedním ťuknutím', () => {
  const sets = [set({ target: '8–12' })]
  const eff = effectiveSet(sets, 0, [{ weight: 60, reps: 9 }])
  assert.deepEqual(eff, { weight: '60', reps: '9' })
  assert.equal(canLog(eff), true)
  // Cvik poprvé: spodní hranice rozsahu, ne text „8–12".
  assert.deepEqual(effectiveSet([set({ target: '4–8' })], 0, []), { weight: '', reps: '4' })
  assert.equal(canLog(effectiveSet([set({ target: 'AMRAP' })], 0, [])), false)
  // Přesný cíl z návrhu progrese má dál přednost před minulem.
  assert.equal(effectiveSet([set({ target: '10' })], 0, [{ weight: 60, reps: 8 }]).reps, '10')
})

test('ukládají se jen zapsané série — přidaná ani odznačená série se nepřičte', () => {
  const sets = [
    set({ weight: '100', reps: '8', done: true }),
    set({ weight: '100', reps: '8', done: true }),
    set({ weight: '100', reps: '8', done: false }), // „Mark as not done"
    set(), // „Add set"
  ]
  const { payload, unlogged } = finishPayload([ex(sets)])
  assert.equal(payload[0].sets.length, 2)
  assert.equal(unlogged, 1)
})

test('zapsaná série se smazaným polem se neztratí ani nevynuluje — uloží se, co je na obrazovce', () => {
  const prev = [{ weight: 60, reps: 8 }]
  const noReps = finishPayload([ex([set({ weight: '100', reps: '', done: true })])], () => prev)
  assert.deepEqual(noReps.payload[0].sets[0], { reps: 8, weight: 100, rir: null, is_warmup: false })
  const noWeight = finishPayload([ex([set({ weight: '', reps: '8', done: true })])], () => prev)
  assert.equal(noWeight.payload[0].sets[0].weight, 60)
})

test('rozepsaná nezapsaná série se neuloží s nulovou vahou — neuloží se vůbec a obrazovka se zeptá', () => {
  const list = [ex([set({ reps: '8' })])]
  const before = finishPayload(list, () => [{ weight: 60, reps: 8 }])
  assert.deepEqual(before.payload, [])
  assert.equal(before.unlogged, 1)
  // „Log them and finish": uloží se s vahou, kterou obrazovka ukazovala.
  const after = finishPayload(logAllFilled(list), () => [{ weight: 60, reps: 8 }])
  assert.deepEqual(after.payload[0].sets[0], { reps: 8, weight: 60, rir: null, is_warmup: false })
  assert.equal(after.unlogged, 0)
})

test('strana, rozcvička, RIR a poznámka projdou do uložení beze změny', () => {
  const { payload } = finishPayload([
    ex(
      [
        set({ weight: '20', reps: '10', done: true, is_warmup: true }),
        set({ weight: '22.5', reps: '9', rir: '1', side: 'L', done: true }),
        set({ weight: '22,5', reps: '8', rir: '0', side: 'R', done: true }),
      ],
      { note: '  seat 4  ' }
    ),
  ])
  assert.equal(payload[0].note, 'seat 4')
  assert.deepEqual(payload[0].sets, [
    { reps: 10, weight: 20, rir: null, is_warmup: true },
    { reps: 9, weight: 22.5, rir: 1, is_warmup: false, side: 'L' },
    { reps: 8, weight: 22.5, rir: 0, is_warmup: false, side: 'R' },
  ])
})

test('cvik s vlastní vahou (0 kg) a váha 999.5 se uloží', () => {
  const { payload } = finishPayload([ex([set({ weight: '0', reps: '12', done: true }), set({ weight: '999.5', reps: '1', done: true })])])
  assert.deepEqual(payload[0].sets.map((s) => s.weight), [0, 999.5])
})

test('rozdělaný trénink z vydané verze se uloží tak, jak by ho uložila ona', async () => {
  const { DRAFT_VERSION } = await import('../src/lib/setPrefill.js')
  // Vydaná 1.0.22: série mají done:false a ukládalo se vše s opakováními.
  const released = [
    {
      exercise_id: 'squat',
      name: 'Squat',
      sets: [
        set({ weight: '80', reps: '5' }), // vyplněná, neodškrtnutá → uložit
        set({ weight: '80', reps: '5' }),
        set({ done: true }), // odškrtnutá prázdná → stará verze ji neuložila
      ],
    },
  ]
  const adopted = adoptOldDraft(released, undefined)
  assert.deepEqual(adopted[0].sets.map((s) => s.done), [true, true, false])
  const { payload, unlogged } = finishPayload(adopted, () => [{ weight: 77.5, reps: 6 }])
  assert.deepEqual(payload[0].sets.map((s) => [s.weight, s.reps]), [[80, 5], [80, 5]])
  assert.equal(unlogged, 0)
  // Ještě starší formát úplně bez pole done.
  const older = [{ exercise_id: 'squat', name: 'Squat', sets: [{ weight: 80, reps: 5, rir: 2, is_warmup: false }, { weight: 80, reps: '', rir: '', is_warmup: false }] }]
  assert.deepEqual(adoptOldDraft(older)[0].sets.map((s) => s.done), [true, false])
  // Draft nové verze se nepřepisuje: nezapsaná série zůstane nezapsaná.
  const fresh = [ex([set({ weight: '60', reps: '8', done: false })])]
  assert.equal(adoptOldDraft(fresh, DRAFT_VERSION), fresh)
})

test('ruční vstup: dvě tečky, čárka, strop a opakování s desetinou', () => {
  assert.equal(cleanWeightInput('62..5'), '62.5')
  assert.equal(cleanWeightInput('62,5'), '62.5')
  assert.equal(cleanWeightInput('1.2.3'), '1.23')
  assert.equal(cleanWeightInput('5000'), '1500')
  assert.equal(cleanWeightInput('abc'), '')
  assert.equal(cleanWeightInput('999.5'), '999.5')
  assert.equal(cleanRepsInput('8,5'), '8')
  assert.equal(cleanRepsInput('12'), '12')
  assert.equal(cleanRepsInput(''), '')
})

test('rozbor: víc opakování s menší vahou není přírůstek; srovnání ví, jestli je se stejným dnem', async () => {
  // sessionReview importuje bez přípon (psané pro Vite) — háčky z pomocníka
  // testů to pod Node doplní, stejně jako u backendu.
  const { loadBackend, makeStorage } = await import('./helpers/loadBackend.mjs')
  await loadBackend({ env: {}, storage: makeStorage(), fetch: () => { throw new Error('síť ne') } })
  const { buildReview } = await import('../src/lib/sessionReview.js')
  const w = (name, weight, reps, at) => ({ id: at, name, finished_at: at, exercises: [{ name: 'Bench Press', sets: [{ weight, reps }] }] })
  const lighter = buildReview(w('Upper', 60, 10, '2026-12-03'), [w('Upper', 100, 8, '2026-12-01')])
  assert.deepEqual(lighter.added.reps, [])
  assert.equal(lighter.comparedSameName, true)
  const other = buildReview(w('Upper', 60, 10, '2026-12-03'), [w('Lower', 100, 8, '2026-12-02')])
  assert.equal(other.comparedSameName, false)
  const more = buildReview(w('Upper', 100, 9, '2026-12-03'), [w('Upper', 100, 8, '2026-12-01')])
  assert.equal(more.added.reps.length, 1)
})

test('initialSetCount: přidaný cvik má tolik sérií jako minule, jinak tři', async () => {
  const { initialSetCount } = await import('../src/lib/setPrefill.js')
  assert.equal(initialSetCount(undefined), 3)
  assert.equal(initialSetCount([]), 3)
  assert.equal(initialSetCount([{ weight: 60, reps: 8 }, { weight: 60, reps: 7 }]), 2)
  // rozcvičky se nepočítají
  assert.equal(initialSetCount([{ is_warmup: true }, { weight: 60, reps: 8 }]), 1)
  // jen rozcvičky → výchozí tři
  assert.equal(initialSetCount([{ is_warmup: true }]), 3)
  assert.equal(initialSetCount(Array.from({ length: 12 }, () => ({ weight: 1, reps: 1 }))), 6)
  assert.equal(initialSetCount('nesmysl'), 3)
  // jednostranný cvik minule: 3× L + 3× R jsou tři série, ne šest
  const lr = ['L', 'R', 'L', 'R', 'L', 'R'].map((side) => ({ weight: 20, reps: 10, side }))
  assert.equal(initialSetCount(lr), 3)
})
