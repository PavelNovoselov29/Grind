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
