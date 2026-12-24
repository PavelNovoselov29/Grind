// Zápis série, týdenní streak a upozornění na konec pauzy.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { weekStreak } from '../src/lib/streak.js'
import { commitSet, openSets } from '../src/lib/setEntry.js'
import { createRestNotifier } from '../src/lib/restNotify.js'

const on = (...days) => days.map((d) => ({ finished_at: new Date(`${d}T18:00:00`).toISOString() }))
const set = (o = {}) => ({ reps: '', weight: '', rir: '', is_warmup: false, done: false, ...o })
const now = new Date('2026-12-24T12:00:00') // čtvrtek, týden 21.–27. 12.

test('streak počítá týdny a dny volna ho neshodí', () => {
  assert.deepEqual(weekStreak(on('2026-12-21', '2026-12-19', '2026-12-17', '2026-12-08'), now), {
    current: 3,
    longest: 3,
    thisWeek: 1,
  })
})

test('rozjetý týden bez tréninku streak drží, vynechaný celý týden ho ukončí', () => {
  assert.equal(weekStreak(on('2026-12-20'), now).current, 1)
  assert.equal(weekStreak(on('2026-12-13'), now).current, 0)
  assert.deepEqual(weekStreak([], now), { current: 0, longest: 0, thisWeek: 0 })
})

test('neděle a pondělí jsou dva týdny, přelom roku a změna času nevadí', () => {
  assert.equal(weekStreak(on('2026-12-20', '2026-12-21'), now).longest, 2)
  assert.equal(weekStreak(on('2026-12-31', '2027-01-04'), new Date('2027-01-05T08:00:00')).current, 2)
  assert.equal(weekStreak(on('2026-03-22', '2026-03-29', '2026-03-30', '2026-10-25', '2026-10-26'), now).longest, 3)
})

test('odškrtnutí uloží šedá čísla, která jsou vidět', () => {
  const s = commitSet(set(), { weight: 60, reps: 8 })
  assert.equal(s.weight, '60')
  assert.equal(s.reps, '8')
  assert.equal(s.done, true)
  assert.equal(commitSet(set({ target: '9' }), { weight: 60, reps: 8 }).reps, '9')
})

test('napsaná čísla se nepřepíšou; rozsah nebo nic → fajfka se nedá', () => {
  const s = commitSet(set({ weight: '65', reps: '5', target: '4-8' }), { weight: 60, reps: 8 })
  assert.deepEqual([s.weight, s.reps], ['65', '5'])
  assert.equal(commitSet(set({ target: '8–12' }), { weight: 60, reps: 8 }), null)
  assert.equal(commitSet(set({ weight: '60' }), null), null)
  assert.equal(commitSet(set({ reps: '0' }), null), null)
})

test('před uložením se najdou série bez fajfky i fajfky bez opakování', () => {
  const ex = { name: 'Bench', sets: [set({ reps: '8', done: true }), set({ reps: '8' }), set({ weight: '60' })] }
  assert.deepEqual(openSets([ex]), { unticked: 1, blank: null })
  assert.deepEqual(openSets([{ name: 'Squat', sets: [set({ done: true })] }]).blank, { name: 'Squat', set: 1 })
})

function fakePlugin(display = 'granted') {
  const p = { pending: new Map(), asked: 0, display }
  p.cancel = async ({ notifications }) => notifications.forEach((n) => p.pending.delete(n.id))
  p.checkPermissions = async () => ({ display: p.display })
  p.requestPermissions = async () => {
    p.asked++
    p.display = 'granted'
    return { display: 'granted' }
  }
  p.schedule = async ({ notifications }) => notifications.forEach((n) => p.pending.set(n.id, n.schedule.at.getTime()))
  return p
}

test('pauza: posunutí nechá jediné upozornění s novým časem, zrušení žádné', async () => {
  const p = fakePlugin()
  const sync = createRestNotifier(p, () => true)
  const end = Date.now() + 90000
  sync(end)
  sync(null)
  await sync(end + 15000)
  assert.deepEqual([...p.pending.values()], [end + 15000])
  await sync(null)
  assert.equal(p.pending.size, 0)
})

test('pauza: povolení se ptá jednou, odmítnutí nic nerozbije, web nedělá nic', async () => {
  const p = fakePlugin('prompt')
  const sync = createRestNotifier(p, () => true)
  await sync(Date.now() + 60000)
  await sync(Date.now() + 61000)
  assert.equal(p.asked, 1)
  assert.equal(p.pending.size, 1)

  const denied = fakePlugin('denied')
  await createRestNotifier(denied, () => true)(Date.now() + 60000)
  assert.equal(denied.pending.size, 0)

  const web = fakePlugin()
  await createRestNotifier(web, () => false)(Date.now() + 60000)
  assert.equal(web.pending.size, 0)
})
