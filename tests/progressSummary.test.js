// Věty nad grafy (Statistiky, Detail cviku) a formáty dat v historii.
// Hlídá hlavně to, aby appka netvrdila trend, který v datech není:
// málo dat, jiný poměr tréninků ve splitu, rozjetý týden.
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  formatDay,
  formatMonth,
  formatDuration,
  toLocalDate,
  spanLabel,
  countSets,
  groupByMonth,
  volumeSummary,
  weeklyCounts,
  frequencySummary,
  seriesChange,
  changeSentence,
} from '../src/lib/progressSummary.js'

const NOW = new Date(2026, 11, 23, 12, 0) // středa 23. 12. 2026
const at = (daysAgo, h = 18) => new Date(2026, 11, 23 - daysAgo, h, 0).toISOString()
const wk = (daysAgo, name, vol) => ({ name, total_volume: vol, finished_at: at(daysAgo) })

describe('formáty dat', () => {
  test('den v seznamu: letos bez roku, jindy s rokem', () => {
    assert.equal(formatDay(new Date(2026, 11, 21, 18), NOW), 'Mon, Dec 21')
    assert.equal(formatDay(new Date(2025, 0, 5, 18), NOW), 'Sun, Jan 5, 2025')
  })

  test('holé datum se čte jako místní den, ne jako půlnoc UTC', () => {
    const d = toLocalDate('2026-03-01')
    assert.equal(d.getDate(), 1)
    assert.equal(d.getMonth(), 2)
    assert.equal(formatDay('2026-03-01', NOW), 'Sun, Mar 1')
  })

  test('nadpis měsíce má vždy rok', () => {
    assert.equal(formatMonth(2026, 11), 'December 2026')
  })

  test('trvání: minuty, hodiny, nesmysl vrací null', () => {
    assert.equal(formatDuration('2026-12-21T17:00:00Z', '2026-12-21T17:58:00Z'), '58 min')
    assert.equal(formatDuration('2026-12-21T17:00:00Z', '2026-12-21T18:05:00Z'), '1 h 5 min')
    assert.equal(formatDuration('2026-12-21T17:00:00Z', '2026-12-21T19:00:00Z'), '2 h')
    assert.equal(formatDuration('2026-12-21T17:00:00Z', '2026-12-21T16:00:00Z'), null)
    assert.equal(formatDuration(null, '2026-12-21T16:00:00Z'), null)
  })

  test('rozpětí slovy', () => {
    assert.equal(spanLabel(1), '1 day')
    assert.equal(spanLabel(10), '10 days')
    assert.equal(spanLabel(42), '6 weeks')
    assert.equal(spanLabel(91), '3 months')
    assert.equal(spanLabel(730), '2 years')
  })
})

describe('historie', () => {
  test('počet sérií bere lokální i online tvar', () => {
    assert.equal(countSets({ exercises: [{ sets: [1, 2, 3] }, { sets: [1] }] }), 4)
    assert.equal(countSets({ workout_exercises: [{ sets: [1, 2] }] }), 2)
    assert.equal(countSets({}), 0)
  })

  test('skupiny po měsících drží pořadí a nesloučí dva prosince', () => {
    const g = groupByMonth([
      { id: 1, finished_at: new Date(2026, 11, 20).toISOString() },
      { id: 2, finished_at: new Date(2026, 11, 2).toISOString() },
      { id: 3, finished_at: new Date(2026, 10, 28).toISOString() },
      { id: 4, finished_at: new Date(2025, 11, 28).toISOString() },
    ])
    assert.deepEqual(g.map((x) => x.label), ['December 2026', 'November 2026', 'December 2025'])
    assert.deepEqual(g.map((x) => x.items.length), [2, 1, 1])
  })
})

describe('objem', () => {
  test('málo tréninků: žádný trend, řekne kolik chybí', () => {
    const s = volumeSummary([wk(1, 'Push', 3000), wk(3, 'Pull', 6000)])
    assert.equal(s.enough, false)
    assert.match(s.text, /4 more workouts/)
    assert.equal(volumeSummary([]).enough, false)
  })

  test('stejné tréninky o 8 % těžší → „up 8%"', () => {
    const list = []
    for (let i = 0; i < 20; i++) list.push(wk(i * 2 + 1, 'Full body', i < 10 ? 5400 : 5000))
    const s = volumeSummary(list)
    assert.equal(s.enough, true)
    assert.equal(s.pct, 8)
    assert.match(s.text, /^Volume is up 8% over your last 10 workouts/)
  })

  test('jiný poměr dnů splitu není růst: Pull navíc v okně nic nezmění', () => {
    // Pull 9000, Push 3000 — čísla se nemění, jen v posledním okně je
    // Pull čtyřikrát a předtím třikrát. Prostý průměr by hlásil +14 %.
    const list = []
    const recent = ['Pull', 'Push', 'Push', 'Pull', 'Push', 'Pull', 'Push', 'Push', 'Pull', 'Push']
    const before = ['Push', 'Pull', 'Push', 'Push', 'Pull', 'Push', 'Push', 'Pull', 'Push', 'Push']
    ;[...recent, ...before].forEach((n, i) => list.push(wk(i * 2 + 1, n, n === 'Pull' ? 9000 : 3000)))
    const s = volumeSummary(list)
    assert.equal(s.likeForLike, true)
    assert.equal(s.pct, 0)
    assert.match(s.text, /holding steady/)
  })

  test('pokles se hlásí jako pokles', () => {
    const list = []
    for (let i = 0; i < 12; i++) list.push(wk(i * 2 + 1, 'Legs', i < 6 ? 4000 : 5000))
    const s = volumeSummary(list)
    assert.equal(s.n, 6)
    assert.equal(s.pct, -20)
    assert.match(s.text, /down 20%/)
  })

  test('každý trénink jiné jméno: prostý průměr oken a věta to přizná', () => {
    const list = []
    for (let i = 0; i < 8; i++) list.push(wk(i * 2 + 1, 'Day ' + i, i < 4 ? 6000 : 5000))
    const s = volumeSummary(list)
    assert.equal(s.likeForLike, false)
    assert.equal(s.pct, 20)
    assert.match(s.text, /compared with the 4 before/)
  })
})

describe('tréninky za týden', () => {
  test('rozjetý týden je poslední a do průměru se nepočítá', () => {
    const list = []
    // 3 tréninky v každém z 8 dokončených týdnů, 1 v tomto.
    for (let w = 1; w <= 8; w++) for (const d of [0, 2, 4]) list.push(wk(w * 7 + 2 - d, 'A', 1000))
    list.push(wk(1, 'A', 1000))
    const weeks = weeklyCounts(list, NOW)
    assert.equal(weeks.length, 9)
    assert.equal(weeks[8].current, true)
    assert.equal(weeks[8].count, 1)
    assert.deepEqual(weeks.slice(0, 8).map((x) => x.count), [3, 3, 3, 3, 3, 3, 3, 3])
    const s = frequencySummary(list, NOW)
    assert.equal(s.text, '3 workouts a week on average, steady for 8 weeks.')
  })

  test('nováček: týdny před prvním tréninkem průměr nesráží', () => {
    const list = [wk(15, 'A', 1), wk(13, 'A', 1), wk(8, 'A', 1), wk(6, 'A', 1)]
    const s = frequencySummary(list, NOW)
    assert.equal(s.enough, true)
    assert.equal(s.text, '2 workouts a week on average over 2 full weeks.')
  })

  test('první týden: žádný průměr', () => {
    const s = frequencySummary([wk(1, 'A', 1)], NOW)
    assert.equal(s.enough, false)
    assert.match(s.text, /Too early/)
  })

  test('změna tempa se řekne čísly', () => {
    const list = []
    for (let w = 5; w <= 8; w++) for (const d of [0, 3]) list.push(wk(w * 7 + 2 - d, 'A', 1))
    for (let w = 1; w <= 4; w++) for (const d of [0, 1, 3, 4]) list.push(wk(w * 7 + 2 - d, 'A', 1))
    const s = frequencySummary(list, NOW)
    assert.equal(s.text, '4 workouts a week over the last 4 weeks, up from 2 in the 4 before.')
  })

  test('pauza se nezamlčí', () => {
    const list = []
    for (let w = 5; w <= 8; w++) list.push(wk(w * 7, 'A', 1))
    const s = frequencySummary(list, NOW)
    assert.equal(s.text, 'No workouts in the last 4 full weeks.')
  })
})

describe('řada v čase', () => {
  test('růst za tři měsíce', () => {
    const pts = [
      { date: at(200), value: 50 },
      { date: at(90), value: 55 },
      { date: at(45), value: 60 },
      { date: at(0), value: 62.5 },
    ]
    const s = changeSentence(pts)
    assert.equal(s.delta, 7.5)
    assert.equal(s.text, 'Up 7.5 kg in 3 months.')
  })

  test('dva záznamy nestačí', () => {
    const s = changeSentence([{ date: at(7), value: 50 }, { date: at(0), value: 55 }])
    assert.equal(s.enough, false)
    assert.match(s.text, /1 more session needed/)
  })

  test('krátká historie: bere se celá a rozpětí je skutečné', () => {
    const pts = [
      { date: at(20), value: 80 },
      { date: at(10), value: 80 },
      { date: at(0), value: 77.5 },
    ]
    assert.equal(changeSentence(pts).text, 'Down 2.5 kg in 3 weeks.')
  })

  test('šum pod prahem je „holding"', () => {
    const pts = [
      { date: '2026-11-01', value: 81.4 },
      { date: '2026-11-20', value: 81.9 },
      { date: '2026-12-20', value: 81.5 },
    ]
    assert.equal(changeSentence(pts, { flat: 0.3 }).text, 'Holding at 81.5 kg for 7 weeks.')
  })

  test('pořadí vstupu nehraje roli a nečísla se zahodí', () => {
    const c = seriesChange([
      { date: at(0), value: 60 },
      { date: at(30), value: 'x' },
      { date: at(60), value: 50 },
      { date: at(30), value: 55 },
    ])
    assert.equal(c.first, 50)
    assert.equal(c.last, 60)
    assert.equal(c.count, 3)
  })

  test('vše z jednoho dne není trend', () => {
    const pts = [1, 2, 3].map((v) => ({ date: at(0, 10 + v), value: v }))
    assert.equal(changeSentence(pts).enough, false)
  })
})
