// Popisky sérií, rozcvičky a pořadí v supersetu.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nextOpenSet, prevFor, restAfter, setLabel } from '../src/lib/setEntry.js'

const s = (o = {}) => ({ weight: '', reps: '', done: false, is_warmup: false, ...o })

test('rozcvička je W a neposouvá číslování ani minulý výkon', () => {
  const sets = [s({ is_warmup: true }), s(), s()]
  assert.deepEqual(sets.map((_, j) => setLabel(sets, j)), ['W', '1', '2'])
  const prev = [{ weight: 60 }, { weight: 62.5 }]
  assert.deepEqual(sets.map((_, j) => prevFor(sets, j, prev)?.weight), [undefined, 60, 62.5])
})

test('jednoruční cvik: 1L 1R 2L 2R a páruje se s minulem po stranách', () => {
  const sets = [s({ side: 'L' }), s({ side: 'R' }), s({ side: 'L' }), s({ side: 'R' })]
  assert.deepEqual(sets.map((_, j) => setLabel(sets, j)), ['1L', '1R', '2L', '2R'])
  assert.equal(prevFor(sets, 2, [1, 2, 3, 4]), 3)
})

test('superset střídá cviky a pauza začne až po kole', () => {
  const ex = [
    { supersetWithNext: true, sets: [s(), s()] },
    { sets: [s(), s()] },
    { sets: [s()] },
  ]
  assert.deepEqual(nextOpenSet(ex), { i: 0, j: 0 })
  assert.equal(restAfter(ex, 0, 0), false)
  ex[0].sets[0].done = true
  assert.deepEqual(nextOpenSet(ex), { i: 1, j: 0 })
  assert.equal(restAfter(ex, 1, 0), true)
  ex[1].sets[0].done = true
  assert.deepEqual(nextOpenSet(ex), { i: 0, j: 1 })
})

test('bez supersetu jde cvik po cviku a pauza je vždy', () => {
  const ex = [{ sets: [s({ done: true }), s()] }, { sets: [s()] }]
  assert.deepEqual(nextOpenSet(ex), { i: 0, j: 1 })
  assert.equal(restAfter(ex, 0, 1), true)
  assert.equal(nextOpenSet([{ sets: [s({ done: true })] }]), null)
})
