// Obrazovka Weight bez prohlížeče: texty (src/lib/weightTexts.js), pomocné
// funkce historie a grafu (src/lib/weightLog.js) a hlídači zdrojáků trackeru.
//
// Očekávané texty a čísla jsou literály — test má selhat, když se změní
// tón, formát nebo měřítko grafu, ne se tiše přizpůsobit kódu.
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as wt from '../src/lib/weightTrend.js'
import * as log from '../src/lib/weightLog.js'
import * as tx from '../src/lib/weightTexts.js'

// ---------- pomocníci testů ----------
// Klíč dne o `add` dní dál — vlastní výpočet testu.
function keyPlus(startKey, add) {
  const [y, m, d] = startKey.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + add)).toISOString().slice(0, 10)
}
const TODAY = '2026-12-22'
// Řada pro graf tak, jak ji vrací analyzeWeight: platné záznamy s trendem.
function seriesFrom(entries, today = TODAY) {
  return wt.analyzeWeight(entries, { today, goal: null }).series
}
// Záznamy ve dnech `offsets` počítaných od dneška (0 = dnes, -1 = včera).
const entriesAt = (offsets, weightAt = () => 80, today = TODAY) => offsets.map((o) => ({ date: keyPlus(today, o), weight: weightAt(o) }))
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

// Přepne časové pásmo procesu po dobu fn (Node čte process.env.TZ za běhu).
function withTimeZone(tz, fn) {
  const before = process.env.TZ
  process.env.TZ = tz
  try {
    return fn()
  } finally {
    if (before === undefined) delete process.env.TZ
    else process.env.TZ = before
  }
}
const ZONES = ['Europe/Prague', 'America/Los_Angeles', 'Pacific/Auckland', 'Pacific/Kiritimati', 'Pacific/Pago_Pago', 'UTC']

// Všechny věty, které obrazovka umí ukázat: konstanty i výstupy funkcí
// pro reprezentativní vstupy. Hlídači tónu procházejí tenhle seznam.
function allTexts() {
  const out = []
  const add = (value) => {
    if (typeof value === 'string') out.push(value)
    else if (value && typeof value === 'object') Object.values(value).forEach(add)
  }
  for (const [name, value] of Object.entries(tx)) {
    if (typeof value !== 'function') add(value)
    else if (name.startsWith('format')) continue // čísla a data, ne věty
  }
  add(tx.loadErrorText(true))
  add(tx.loadErrorText(false))
  add(tx.collectingProgress({ entries: 3, spanDays: 5 }))
  add(tx.collectingNeeded(1))
  add(tx.collectingNeeded(7))
  add(tx.staleText(8))
  add(tx.staleText(120))
  add(tx.alreadyLogged(82.4))
  add(tx.savedNotice(TODAY, 82.4))
  add(tx.deletedNotice(TODAY))
  add(tx.deleteNote(TODAY, 82.4, undefined))
  add(tx.deleteNote(TODAY, 82.4, null))
  add(tx.deleteNote(TODAY, 82.4, 83.1))
  add(tx.historyRowLabel('Today', 82.4))
  add(tx.trendLabel(82.44))
  add(tx.paceText(-0.5))
  for (const status of ['deficit', 'surplus', 'maintenance']) for (const zone of ['band', 'noise', 'leaning', 'clear']) add(tx.statusTitle({ status, zone }))
  for (const range of [{ kind: 'within', hi: 100 }, { kind: 'upTo', hi: 150 }, { kind: 'range', lo: 300, hi: 500 }, { kind: 'about', hi: 400 }]) add(tx.rangeText(range))
  add(tx.chartSummary('1m', []))
  add(tx.chartSummary('3m', seriesFrom(entriesAt([-2, -1, 0]))))
  return out
}

// =============================================================
describe('texty: nápověda u bilance', () => {
  test('každý kód nápovědy má svůj text a žádný text není navíc', () => {
    assert.deepEqual(Object.keys(tx.HINT_TEXTS).sort(), [...wt.HINT_CODES].sort())
    for (const code of wt.HINT_CODES) {
      assert.ok(typeof tx.HINT_TEXTS[code] === 'string' && tx.HINT_TEXTS[code].length > 20, `prázdný text pro ${code}`)
    }
  })

  test('příklady ze zadání: dobré tempo sušení a nabírání, při kterém váha stojí', () => {
    assert.equal(tx.HINT_TEXTS.CUT_ON_TRACK, "You're in a deficit, and the pace fits a cut.")
    assert.equal(tx.HINT_TEXTS.BULK_FLAT, 'Your goal is a bulk, but your weight is holding steady \u2014 not enough food yet.')
  })

  test('příliš rychlé hubnutí: klidné varování s návrhem zpomalit, žádná pochvala', () => {
    const text = tx.HINT_TEXTS.TOO_FAST
    assert.match(text, /faster than 1% a week/)
    assert.match(text, /slow/, 'má navrhnout zpomalení')
    assert.doesNotMatch(text, /great|good|nice|well done|awesome|amazing|impressive|excellent|congrat|keep it up|proud|crushing|strong/i)
    assert.doesNotMatch(text, /danger|unhealthy|risk|warning|stop|must|never/i, 'varování má být klidné, ne strašit')
  })

  test('texty u cíle se nepletou: sušení mluví o deficitu, nabírání o přebytku', () => {
    for (const [code, text] of Object.entries(tx.HINT_TEXTS)) {
      if (code.startsWith('CUT_')) assert.match(text, /cut/, code)
      if (code.startsWith('BULK_')) assert.match(text, /bulk/, code)
      if (code.startsWith('MAINTAIN_')) assert.match(text, /maint|holding steady/, code)
    }
    assert.match(tx.HINT_TEXTS.LEANING_DEFICIT, /deficit/)
    assert.match(tx.HINT_TEXTS.LEANING_SURPLUS, /surplus/)
    assert.doesNotMatch(tx.HINT_TEXTS.NOISY, /deficit|surplus/, 'při šumu se o deficitu ani přebytku nemluví')
  })
})

describe('texty: tón', () => {
  test('žádný stud ani tlak za vynechané dny nebo přibrání', () => {
    const banned = /\b(fail(ed|ure|ing)?|lazy|shame(ful)?|guilt(y)?|cheat(ed|ing)?|missed|skipped|slack(ing)?|bad|worse|worst|disappoint\w*|excuse\w*|fat|overweight|obese|streak|punish\w*|sorry|unfortunately|you should have|you need to|you must|you have to)\b/i
    for (const text of allTexts()) assert.doesNotMatch(text, banned, `tlak nebo stud v textu: „${text}"`)
  })

  test('klidný tón: žádné vykřičníky ani VERZÁLKY', () => {
    for (const text of allTexts()) {
      assert.ok(!text.includes('!'), `vykřičník v textu: „${text}"`)
      assert.doesNotMatch(text, /\b[A-Z]{4,}\b/, `křičící slovo v textu: „${text}"`)
    }
  })

  test('jedna řádka říká, že jde o odhad z váhy, ne o přesný počet kalorií', () => {
    assert.equal(tx.DISCLAIMER, 'An estimate from your weight trend, not an exact calorie count.')
    assert.ok(!tx.DISCLAIMER.includes('\n'))
  })

  test('po pauze se jen požádá o zvážení — bez výčitek', () => {
    assert.equal(tx.staleText(10), "Your last entry was 10 days ago. Log today's weight to pick the trend back up.")
    assert.equal(tx.staleText(1), "Your last entry was 1 day ago. Log today's weight to pick the trend back up.")
  })
})

describe('texty: čísla', () => {
  test('váha na obrazovce: vždy jedno desetinné místo, druhé jen když je zadané', () => {
    assert.equal(tx.formatKg(82), '82.0')
    assert.equal(tx.formatKg(82.4), '82.4')
    assert.equal(tx.formatKg(82.45), '82.45')
    assert.equal(tx.formatKg(82.4), '82.4')
    assert.equal(tx.formatKg(100), '100.0')
    assert.equal(tx.formatKg('5'), '5', 'poškozená hodnota se ukáže tak, jak je')
    assert.equal(tx.formatKg(null), '')
    assert.equal(tx.formatKg(NaN), 'NaN')
  })

  test('váha do pole: bez zbytečných nul, nesmysl je prázdné pole', () => {
    assert.equal(tx.formatKgInput(82), '82')
    assert.equal(tx.formatKgInput(81.5), '81.5')
    assert.equal(tx.formatKgInput(82.45), '82.45')
    assert.equal(tx.formatKgInput(82.456), '82.46')
    assert.equal(tx.formatKgInput(NaN), '')
    assert.equal(tx.formatKgInput('82'), '')
    assert.equal(tx.formatKgInput(null), '')
  })

  test('předvyplněné číslo projde kontrolou vstupu beze změny', () => {
    for (const w of [30, 82, 81.5, 82.45, 99.99, 150.05, 300]) {
      const parsed = wt.parseWeightInput(tx.formatKgInput(w))
      assert.deepEqual(parsed, { ok: true, value: w }, `váha ${w}`)
    }
  })

  test('tempo: skutečné minus, plus u přibývání a nikdy „−0.0%"', () => {
    assert.equal(tx.formatSignedPct(-0.5), '\u22120.5%')
    assert.equal(tx.formatSignedPct(0.3), '+0.3%')
    assert.equal(tx.formatSignedPct(-1.343), '\u22121.3%')
    assert.equal(tx.formatSignedPct(0.04), '0.0%')
    assert.equal(tx.formatSignedPct(-0.04), '0.0%')
    assert.equal(tx.formatSignedPct(0), '0.0%')
    assert.equal(tx.paceText(-0.4147), '\u22120.4% of body weight a week')
  })

  test('rozsah kcal: všechny čtyři tvary', () => {
    assert.equal(tx.rangeText({ kind: 'range', lo: 300, hi: 500 }), 'about 300\u2013500 kcal/day')
    assert.equal(tx.rangeText({ kind: 'about', hi: 400 }), 'about 400 kcal/day')
    assert.equal(tx.rangeText({ kind: 'upTo', hi: 150 }), 'up to 150 kcal/day')
    assert.equal(tx.rangeText({ kind: 'within', hi: 100 }), 'within \u00b1100 kcal/day')
    assert.equal(tx.rangeText(null), '')
  })

  test('rozsah po částech: slovo, velké číslo a jednotka dají dohromady stejnou větu', () => {
    assert.deepEqual(tx.rangeParts({ kind: 'range', lo: 300, hi: 500 }), { prefix: 'about', figure: '300\u2013500', unit: 'kcal/day' })
    assert.deepEqual(tx.rangeParts({ kind: 'about', hi: 400 }), { prefix: 'about', figure: '400', unit: 'kcal/day' })
    assert.deepEqual(tx.rangeParts({ kind: 'upTo', hi: 150 }), { prefix: 'up to', figure: '150', unit: 'kcal/day' })
    assert.deepEqual(tx.rangeParts({ kind: 'within', hi: 100 }), { prefix: 'within', figure: '\u00b1100', unit: 'kcal/day' })
    assert.equal(tx.rangeParts(null), null)
    for (const r of [{ kind: 'range', lo: 300, hi: 500 }, { kind: 'about', hi: 400 }, { kind: 'upTo', hi: 150 }, { kind: 'within', hi: 100 }]) {
      const p = tx.rangeParts(r)
      assert.equal(`${p.prefix} ${p.figure} ${p.unit}`, tx.rangeText(r))
      assert.doesNotMatch(p.figure, /NaN|undefined|-|\u2212/, 'číslo rozsahu nemá znaménko minus — směr říká slovo statusu')
    }
  })

  test('tlačítka říkají, co se stane, a jedna akce se jmenuje všude stejně', () => {
    assert.equal(tx.LOG_BUTTON, 'Log weight')
    assert.equal(tx.SHEET_ADD_TITLE, 'Log weight')
    assert.equal(tx.SAVE, 'Save weight')
    assert.equal(tx.UPDATE, 'Update weight')
    assert.equal(tx.DELETE, 'Delete')
    assert.equal(tx.CANCEL, 'Cancel')
    assert.equal(tx.RETRY, 'Try again')
  })

  test('rozsah z výpočtu má vždy text (kcalRange → rangeText)', () => {
    for (const [status, balance, error] of [['deficit', -385, 0], ['deficit', -400, 100], ['deficit', -120, 110], ['surplus', 231, 8], ['maintenance', 0, 233], ['maintenance', 40, 0]]) {
      const text = tx.rangeText(wt.kcalRange(status, balance, error))
      assert.match(text, /^(about|up to|within) .*\d+ kcal\/day$/, `${status} ${balance} ± ${error}: „${text}"`)
    }
  })

  test('status slovem: jistý, nejistý a kolem udržování', () => {
    assert.equal(tx.statusTitle({ status: 'deficit', zone: 'clear' }), 'Deficit')
    assert.equal(tx.statusTitle({ status: 'surplus', zone: 'clear' }), 'Surplus')
    assert.equal(tx.statusTitle({ status: 'deficit', zone: 'leaning' }), 'Probably a deficit')
    assert.equal(tx.statusTitle({ status: 'surplus', zone: 'leaning' }), 'Probably a surplus')
    assert.equal(tx.statusTitle({ status: 'maintenance', zone: 'band' }), 'Around maintenance')
    assert.equal(tx.statusTitle({ status: 'maintenance', zone: 'noise' }), 'Around maintenance')
  })
})

describe('texty: dny', () => {
  test('den se píše stejně v každém časovém pásmu telefonu', () => {
    for (const tz of ZONES) {
      withTimeZone(tz, () => {
        assert.equal(tx.formatDayShort('2026-12-22'), 'Dec 22', tz)
        assert.equal(tx.formatDayWeekday('2026-12-22'), 'Tue, Dec 22', tz)
        assert.equal(tx.formatDayYear('2026-12-22'), 'Dec 22, 2026', tz)
        assert.equal(tx.formatDayFull('2026-12-22'), 'Tue, Dec 22, 2026', tz)
        assert.equal(tx.formatMonthYear('2026-12-22'), 'Dec \u201926', tz)
        // den přechodu na letní čas (Evropa i USA) a přestupný den
        assert.equal(tx.formatDayFull('2026-03-29'), 'Sun, Mar 29, 2026', tz)
        assert.equal(tx.formatDayFull('2026-03-08'), 'Sun, Mar 8, 2026', tz)
        assert.equal(tx.formatDayFull('2028-02-29'), 'Tue, Feb 29, 2028', tz)
        assert.equal(tx.formatDayFull('2027-01-01'), 'Fri, Jan 1, 2027', tz)
      })
    }
  })

  test('nečitelné datum se nepřepočítává, ukáže se tak, jak je', () => {
    assert.equal(tx.formatDayShort('bad-date'), 'bad-date')
    assert.equal(tx.formatDayFull('2026-02-30'), '2026-02-30')
    assert.equal(tx.formatMonthYear('bad-date'), 'bad-date')
    assert.equal(tx.formatDayYear(null), '')
    assert.equal(tx.formatDayRelative('bad-date', TODAY), 'bad-date')
  })

  test('řádek historie: Today, Yesterday, den v týdnu a u jiného roku rok', () => {
    assert.equal(tx.formatDayRelative('2026-12-22', TODAY), 'Today')
    assert.equal(tx.formatDayRelative('2026-12-21', TODAY), 'Yesterday')
    assert.equal(tx.formatDayRelative('2026-12-20', TODAY), 'Sun, Dec 20')
    assert.equal(tx.formatDayRelative('2026-01-05', TODAY), 'Mon, Jan 5')
    assert.equal(tx.formatDayRelative('2025-12-22', TODAY), 'Dec 22, 2025')
    // přes hranici měsíce a roku
    assert.equal(tx.formatDayRelative('2026-12-31', '2027-01-01'), 'Yesterday')
    assert.equal(tx.formatDayRelative('2026-12-30', '2027-01-01'), 'Dec 30, 2026')
    assert.equal(tx.formatDayRelative('2026-02-28', '2026-03-01'), 'Yesterday')
    // záznam „ze zítřka" (tolerance při cestování) není Today
    assert.equal(tx.formatDayRelative('2026-12-23', TODAY), 'Wed, Dec 23')
  })
})

describe('texty: sběr dat, graf a mazání', () => {
  test('postup sběru: čísla se zastaví na minimu a pravidlo cituje konstanty', () => {
    assert.equal(tx.collectingProgress({ entries: 3, spanDays: 5 }), '3 of 10 weigh-ins \u00b7 5 of 14 days')
    assert.equal(tx.collectingProgress({ entries: 12, spanDays: 9 }), '10 of 10 weigh-ins \u00b7 9 of 14 days')
    assert.equal(tx.collectingProgress({ entries: 6, spanDays: 20 }), '6 of 10 weigh-ins \u00b7 14 of 14 days')
    assert.equal(tx.collectingNeeded(1), 'One more daily weigh-in until the first estimate.')
    assert.equal(tx.collectingNeeded(7), 'About 7 more daily weigh-ins until the first estimate.')
    assert.equal(tx.COLLECTING_RULE, 'An estimate needs at least 10 weigh-ins spread over 14 days or more, within the last 3 weeks.')
    assert.equal(wt.MIN_ENTRIES_IN_WINDOW, 10)
    assert.equal(wt.MIN_SPAN_DAYS, 14)
    assert.equal(wt.SLOPE_WINDOW_DAYS, 21)
  })

  test('ve stavu sběru se o deficitu ani přebytku netvrdí nic', () => {
    for (const text of [tx.COLLECTING_TITLE, tx.COLLECTING_RULE, tx.collectingNeeded(3), tx.collectingProgress({ entries: 3, spanDays: 5 }), tx.STALE_TITLE, tx.staleText(9)]) {
      assert.doesNotMatch(text, /deficit|surplus|maintenance/i, text)
    }
  })

  test('shrnutí grafu pro čtečku obrazovky', () => {
    const series = seriesFrom(entriesAt([-2, -1, 0], (o) => 82 + o * 0.5))
    assert.equal(tx.chartSummary('1m', []), 'Weight chart, last month. No weigh-ins in this period. Try a longer one.')
    assert.equal(tx.chartSummary('all', series.slice(0, 1)), 'Weight chart, all time. 1 weigh-in on Dec 20, 2026. Latest weight 81.0 kg, trend 81.0 kg.')
    assert.equal(tx.chartSummary('3m', series), 'Weight chart, last 3 months. 3 weigh-ins from Dec 20, 2026 to Dec 22, 2026. Latest weight 82.0 kg, trend 81.1 kg.')
  })

  test('potvrzení smazání říká, co se stane s váhou v profilu', () => {
    assert.equal(tx.deleteNote(TODAY, 82.4, undefined), 'Dec 22, 2026 \u00b7 82.4 kg.')
    assert.match(tx.deleteNote(TODAY, 82.4, 83.1), /^Dec 22, 2026 \u00b7 82\.4 kg\. It's your latest entry, so your profile weight goes back to 83\.1 kg/)
    assert.match(tx.deleteNote(TODAY, 82.4, null), /^Dec 22, 2026 \u00b7 82\.4 kg\. It's your only entry, so your profile weight will be cleared/)
    assert.equal(tx.savedNotice(TODAY, 82.4), 'Saved 82.4 kg for Dec 22, 2026.')
    assert.equal(tx.deletedNotice(TODAY), 'Deleted the weigh-in for Dec 22, 2026.')
    assert.equal(tx.alreadyLogged(84.3), 'Already logged for this day: 84.3 kg. Saving replaces it.')
    assert.equal(tx.historyRowLabel('Today', 84.3), 'Edit weigh-in, Today, 84.3 kg')
    assert.equal(tx.trendLabel(85.06), 'trend 85.1')
  })

  test('každý důvod, který umí kód vrátit, má svůj text', () => {
    // chyby vstupu z parseWeightInput + kontrola data v listu
    for (const reason of ['empty', 'format', 'range', 'dateMissing', 'dateFuture']) assert.ok(tx.INPUT_ERRORS[reason], reason)
    assert.equal(tx.INPUT_ERRORS.range, 'Enter a weight between 30 and 300 kg.')
    assert.equal(wt.parseWeightInput('').reason, 'empty')
    assert.equal(wt.parseWeightInput('abc').reason, 'format')
    assert.equal(wt.parseWeightInput('20').reason, 'range')
    // důvody neplatných záznamů z prepareEntries
    const { invalid } = wt.prepareEntries([{ date: 'x', weight: 80 }, { date: '2026-12-01', weight: 5 }, { date: '2027-06-01', weight: 80 }], TODAY)
    assert.deepEqual(invalid.map((e) => e.reason).sort(), ['date', 'future', 'range'])
    for (const e of invalid) assert.ok(tx.INVALID_REASONS[e.reason], e.reason)
    // důvody neúspěšného zápisu a smazání
    for (const reason of ['offline', 'rejected', 'unconfirmed']) {
      assert.ok(tx.SAVE_ERRORS[reason], `SAVE_ERRORS.${reason}`)
      assert.ok(tx.DELETE_ERRORS[reason], `DELETE_ERRORS.${reason}`)
    }
    assert.equal(log.readWriteResponse({ data: null, error: null }).reason, 'unconfirmed')
    assert.equal(log.readWriteResponse({ data: null, error: { offline: true } }).reason, 'offline')
    assert.equal(log.readWriteResponse({ data: null, error: { status: 400 } }).reason, 'rejected')
  })

  test('každé období grafu a každý cíl má popisek', () => {
    for (const p of log.CHART_PERIODS) {
      assert.ok(tx.PERIOD_LABELS[p.id], `PERIOD_LABELS.${p.id}`)
      assert.ok(tx.PERIOD_NAMES[p.id], `PERIOD_NAMES.${p.id}`)
    }
    assert.deepEqual(log.CHART_PERIODS.map((p) => tx.PERIOD_LABELS[p.id]), ['1M', '3M', '1Y', 'All'])
    assert.deepEqual(log.CHART_PERIODS.map((p) => p.days), [30, 90, 365, null])
    for (const goal of Object.keys(wt.GOAL_RANGES)) assert.ok(tx.GOAL_LABELS[goal], `GOAL_LABELS.${goal}`)
    assert.deepEqual(Object.keys(tx.GOAL_LABELS).sort(), Object.keys(wt.GOAL_RANGES).sort())
  })
})

// =============================================================
describe('zápis: předvyplnění a dopad smazání', () => {
  test('pole se předvyplní poslední platnou vahou, jinak vahou z profilu', () => {
    assert.equal(log.prefillWeight({ date: TODAY, weight: 84.3 }, 77.5), 84.3)
    assert.equal(log.prefillWeight(null, 77.5), 77.5)
    assert.equal(log.prefillWeight(null, '77.5'), 77.5, 'ze serveru chodí váha profilu jako text')
    assert.equal(log.prefillWeight(undefined, ' 80 '), 80)
  })

  test('nesmysl z profilu se nepředvyplňuje', () => {
    for (const bad of [null, undefined, '', '   ', 'abc', 0, 5, 29.99, 300.01, 400, NaN, Infinity, {}, []]) {
      assert.equal(log.prefillWeight(null, bad), null, `profil ${JSON.stringify(bad)}`)
    }
  })

  test('poslední váha v logu je vždy ta nejnovější platná (i když je log zpřeházený)', () => {
    const raw = [{ date: '2026-12-20', weight: 83 }, { date: '2026-12-22', weight: 5 }, { date: '2026-12-21', weight: 84.1 }, { date: '2026-12-10', weight: 86 }]
    const { last } = wt.analyzeWeight(raw, { today: TODAY, goal: null })
    assert.equal(log.prefillWeight(last, 70), 84.1)
  })

  test('smazání nejnovějšího záznamu vrací váhu profilu o záznam zpět', () => {
    const raw = [{ date: '2026-12-20', weight: 83 }, { date: '2026-12-22', weight: 84.6 }, { date: '2026-12-21', weight: 85.1 }]
    assert.equal(log.profileWeightAfterDelete(raw, '2026-12-22'), 85.1)
    assert.equal(log.profileWeightAfterDelete(raw, '2026-12-21'), undefined, 'starší záznam profil nemění')
    assert.equal(log.profileWeightAfterDelete(raw, '2026-12-20'), undefined)
    assert.equal(log.profileWeightAfterDelete(raw, '2026-01-01'), undefined, 'den, který v logu není')
    assert.equal(log.profileWeightAfterDelete([{ date: TODAY, weight: 82.4 }], TODAY), null, 'jediný záznam → profil se vymaže')
    assert.equal(log.profileWeightAfterDelete([], TODAY), undefined)
    assert.equal(log.profileWeightAfterDelete(null, TODAY), undefined)
    assert.deepEqual(raw.map((e) => e.date), ['2026-12-20', '2026-12-22', '2026-12-21'], 'vstupní pole se nesmí seřadit na místě')
  })

  test('mergeEntry: přidá nebo přepíše den, řadí a nemění původní pole', () => {
    const before = [{ date: '2026-12-20', weight: 83 }, { date: '2026-12-22', weight: 84.6 }]
    const frozen = JSON.stringify(before)
    const added = log.mergeEntry(before, { date: '2026-12-21', weight: 85.1 })
    assert.deepEqual(added, [{ date: '2026-12-20', weight: 83 }, { date: '2026-12-21', weight: 85.1 }, { date: '2026-12-22', weight: 84.6 }])
    const replaced = log.mergeEntry(before, { date: '2026-12-22', weight: 84 })
    assert.deepEqual(replaced, [{ date: '2026-12-20', weight: 83 }, { date: '2026-12-22', weight: 84 }], 'stejný den = jeden záznam, žádný duplikát')
    assert.deepEqual(log.mergeEntry(null, { date: TODAY, weight: 80 }), [{ date: TODAY, weight: 80 }])
    assert.deepEqual(log.removeEntry(before, '2026-12-20'), [{ date: '2026-12-22', weight: 84.6 }])
    assert.deepEqual(log.removeEntry(null, TODAY), [])
    assert.equal(JSON.stringify(before), frozen)
  })
})

describe('smazání: co se počítá jako smazané', () => {
  const DAY = '2026-12-22'
  const current = [{ date: '2026-12-21', weight: 85.1 }, { date: DAY, weight: 84.6 }]
  const without = [{ date: '2026-12-21', weight: 85.1 }]
  const fresh = (data) => ({ data, error: null })

  test('chyba serveru = nesmazáno; důvod podle chyby a seznam zůstává, jak byl', () => {
    assert.deepEqual(log.settleDelete(current, DAY, { data: null, error: { offline: true } }, null), { ok: false, reason: 'offline', log: current })
    assert.deepEqual(log.settleDelete(current, DAY, { data: null, error: { status: 404, offline: false } }, fresh(without)), { ok: false, reason: 'rejected', log: current })
  })

  test('čerstvý seznam rozhoduje: záznam v něm pořád je = nesmazáno', () => {
    assert.deepEqual(log.settleDelete(current, DAY, fresh({ ok: true }), fresh(current)), { ok: false, reason: 'unconfirmed', log: current })
  })

  test('čerstvý seznam bez záznamu = smazáno (lokální větev vrací jen { error: null })', () => {
    assert.deepEqual(log.settleDelete(current, DAY, { error: null }, fresh(without)), { ok: true, log: without })
  })

  test('seznam se nepodařilo načíst: smazáno jen s výslovným potvrzením serveru', () => {
    assert.deepEqual(log.settleDelete(current, DAY, fresh({ ok: true }), { data: null, error: { offline: true } }), { ok: true, log: without })
    // Wi-Fi portál: odpověď bez chyby, ale i bez potvrzení
    assert.deepEqual(log.settleDelete(current, DAY, { data: null, error: null }, { data: null, error: null }), { ok: false, reason: 'unconfirmed', log: current })
    // uložená kopie seznamu (stale) smazání nepotvrzuje
    assert.deepEqual(log.settleDelete(current, DAY, { data: null, error: null }, { data: without, error: null, stale: true }), { ok: false, reason: 'unconfirmed', log: current })
  })
})

describe('historie', () => {
  test('od nejnovějšího, s trendem u každého platného záznamu', () => {
    const { series, invalid } = wt.analyzeWeight(entriesAt([-3, -1, 0], (o) => 82 + o), { today: TODAY, goal: null })
    const rows = log.historyRows(series, invalid)
    assert.deepEqual(rows.map((r) => r.date), ['2026-12-22', '2026-12-21', '2026-12-19'])
    for (const r of rows) {
      assert.equal(r.invalid, null)
      assert.equal(typeof r.trend, 'number')
    }
    assert.equal(rows[2].trend, 79, 'první trend = první váha')
  })

  test('neplatné záznamy zůstávají vidět s důvodem; nečitelné datum je nahoře', () => {
    const raw = [
      { date: '2026-12-19', weight: 82 },
      { date: '2026-12-20', weight: 5 },
      { date: '2026-12-22', weight: 81.5 },
      { date: '2027-03-01', weight: 80 },
      { date: 'bad-date', weight: 79 },
    ]
    const { series, invalid } = wt.analyzeWeight(raw, { today: TODAY, goal: null })
    const rows = log.historyRows(series, invalid)
    assert.deepEqual(rows.map((r) => [r.date, r.invalid]), [
      ['bad-date', 'date'],
      ['2027-03-01', 'future'],
      ['2026-12-22', null],
      ['2026-12-20', 'range'],
      ['2026-12-19', null],
    ])
    assert.equal(rows.length, raw.length, 'v historii nesmí žádný záznam chybět')
    for (const r of rows.filter((x) => x.invalid)) assert.equal(r.trend, null)
  })

  test('prázdný log dává prázdnou historii', () => {
    assert.deepEqual(log.historyRows([], []), [])
  })
})

// =============================================================
describe('graf: období a výřez', () => {
  // 400 dní denních záznamů končících dnes, s mezerou v každém 7. dni
  const longEntries = entriesAt(range(-399, 0).filter((o) => o % 7 !== 0 || o === 0), (o) => 90 + o * 0.01)
  const longSeries = seriesFrom(longEntries)

  test('měsíc = posledních 30 dní včetně dneška, nic staršího', () => {
    const view = log.chartView(longSeries, '1m', TODAY)
    const today = wt.dayNumber(TODAY)
    assert.deepEqual(view.xDomain, [today - 29, today])
    assert.equal(view.periodId, '1m')
    assert.ok(view.points.every((p) => p.day >= today - 29 && p.day <= today))
    assert.equal(view.points.length, longSeries.filter((p) => p.day >= today - 29).length)
    assert.equal(view.longSpan, false)
  })

  test('3 měsíce a rok mají správnou šířku; rok píše na ose měsíc a rok', () => {
    const today = wt.dayNumber(TODAY)
    assert.deepEqual(log.chartView(longSeries, '3m', TODAY).xDomain, [today - 89, today])
    assert.equal(log.chartView(longSeries, '3m', TODAY).longSpan, false)
    const year = log.chartView(longSeries, '1y', TODAY)
    assert.deepEqual(year.xDomain, [today - 364, today])
    assert.equal(year.longSpan, true)
  })

  test('„All" začíná prvním záznamem a ukáže všechno', () => {
    const view = log.chartView(longSeries, 'all', TODAY)
    assert.equal(view.xDomain[0], longSeries[0].day)
    assert.equal(view.xDomain[1], wt.dayNumber(TODAY))
    assert.equal(view.points.length, longSeries.length)
  })

  test('dny bez záznamu se nedoplňují: graf dostane jen skutečná vážení', () => {
    const view = log.chartView(longSeries, '3m', TODAY)
    const real = new Set(longEntries.map((e) => e.date))
    for (const p of view.points) {
      assert.ok(real.has(p.date), `bod ${p.date} není ze zadaných záznamů`)
      assert.ok(longSeries.includes(p), 'bod je tentýž objekt z řady, ne dopočítaná kopie')
      assert.ok(p.weight > 0 && p.trend > 0, 'žádná nula místo chybějícího dne')
    }
    const days = view.points.map((p) => p.day)
    assert.ok(days.some((d, i) => i > 0 && d - days[i - 1] === 2), 'mezera v datech zůstává mezerou')
    assert.equal(view.points.length, longEntries.filter((e) => wt.dayNumber(e.date) >= view.xDomain[0]).length)
  })

  test('pár záznamů: osa má aspoň dva týdny, ať body nesedí na krajích', () => {
    const series = seriesFrom(entriesAt([-2, -1, 0]))
    const view = log.chartView(series, 'all', TODAY)
    const today = wt.dayNumber(TODAY)
    assert.deepEqual(view.xDomain, [today - 13, today])
    assert.equal(view.points.length, 3)
  })

  test('záznam „ze zítřka" se neztratí za pravým okrajem', () => {
    const series = seriesFrom(entriesAt([-3, -1, 1]))
    const view = log.chartView(series, '1m', TODAY)
    assert.equal(view.xDomain[1], wt.dayNumber(TODAY) + 1)
    assert.equal(view.points.length, 3)
  })

  test('popisky osy dat: nejvýš čtyři, od kraje do kraje, vzestupně a celé dny', () => {
    for (const id of ['1m', '3m', '1y', 'all']) {
      const view = log.chartView(longSeries, id, TODAY)
      assert.ok(view.xTicks.length >= 2 && view.xTicks.length <= 4, `${id}: ${view.xTicks.length} popisků`)
      assert.equal(view.xTicks[0], view.xDomain[0])
      assert.equal(view.xTicks[view.xTicks.length - 1], view.xDomain[1])
      assert.ok(view.xTicks.every((t, i) => Number.isInteger(t) && (i === 0 || t > view.xTicks[i - 1])), `${id}: ${view.xTicks}`)
    }
  })

  test('období bez záznamů: žádné body, graf ukáže text místo prázdných os', () => {
    const series = seriesFrom(entriesAt(range(-80, -60)))
    const view = log.chartView(series, '1m', TODAY)
    assert.deepEqual(view.points, [])
    assert.deepEqual(view.yTicks, [])
  })

  test('prázdná řada a neznámé období nespadnou', () => {
    const empty = log.chartView([], 'all', TODAY)
    assert.deepEqual(empty.points, [])
    assert.equal(empty.xDomain[1], wt.dayNumber(TODAY))
    assert.equal(log.chartView(longSeries, 'nonsense', TODAY).periodId, '1m')
  })

  test('číslo dne z osy se převede zpět na stejný den', () => {
    for (const key of ['2026-12-22', '2026-03-29', '2028-02-29', '2027-01-01']) assert.equal(log.chartDayKey(wt.dayNumber(key)), key)
  })
})

describe('graf: osa váhy', () => {
  const axisOf = (entries) => log.chartView(seriesFrom(entries), 'all', TODAY)

  test('nezačíná nulou a obepíná váhy i trend', () => {
    const entries = entriesAt(range(-29, 0), (o) => 88 + o * 0.16) // rychlý pokles: trend je nad vahami
    const view = axisOf(entries)
    const [min, max] = view.yDomain
    assert.ok(min > 50, `osa začíná na ${min}`)
    for (const p of view.points) {
      assert.ok(p.weight >= min && p.weight <= max, `váha ${p.weight} mimo osu ${min}–${max}`)
      assert.ok(p.trend >= min && p.trend <= max, `trend ${p.trend} mimo osu ${min}–${max}`)
    }
    assert.ok(max - min < 12, `osa je zbytečně vysoká: ${min}–${max}`)
  })

  test('dílky jsou pravidelné, „hezké" a je jich rozumně', () => {
    const cases = [
      entriesAt(range(-29, 0), (o) => 85 + o * 0.05),
      entriesAt(range(-29, 0), (o) => 70 + o * 0.03),
      entriesAt(range(-399, 0), (o) => 95 + o * 0.02),
      entriesAt(range(-20, 0), (o) => (o % 2 ? 79.2 : 80.8)),
      entriesAt([-40, 0], (o) => (o ? 140 : 62)), // obrovský skok
      entriesAt(range(-10, 0), (o) => 299.5 + o * 0.01),
      entriesAt(range(-10, 0), (o) => 30.2 - o * 0.01),
    ]
    for (const entries of cases) {
      const view = axisOf(entries)
      const [min, max] = view.yDomain
      assert.ok(view.yTicks.length >= 2 && view.yTicks.length <= 6, `${view.yTicks.length} dílků: ${view.yTicks}`)
      assert.equal(view.yTicks[0], min)
      assert.equal(view.yTicks[view.yTicks.length - 1], max)
      const step = view.yTicks[1] - view.yTicks[0]
      assert.ok([0.5, 1, 2, 5, 10, 20, 50, 100].includes(step), `krok ${step}`)
      for (let i = 1; i < view.yTicks.length; i++) assert.equal(view.yTicks[i] - view.yTicks[i - 1], step)
      assert.equal(view.yDecimals, step < 1 ? 1 : 0)
      assert.ok(min > 0, 'osa váhy nikdy nezačíná nulou ani pod ní')
    }
  })

  test('trend hluboko pod vahami (po skoku nahoru) se do osy vejde taky', () => {
    // Měsíc ukazuje jen váhy 90 kg, ale trend se k nim teprve šplhá z 80.
    const entries = [...entriesAt(range(-60, -31), () => 80), ...entriesAt(range(-29, 0), () => 90)]
    const view = log.chartView(seriesFrom(entries), '1m', TODAY)
    const [min, max] = view.yDomain
    const lowestTrend = Math.min(...view.points.map((p) => p.trend))
    assert.ok(lowestTrend < 85, `kontrola testu: nejnižší trend ${lowestTrend} má být hluboko pod 90`)
    assert.ok(view.points.every((p) => p.weight === 90))
    for (const p of view.points) assert.ok(p.trend >= min && p.trend <= max, `trend ${p.trend} mimo osu ${min}–${max}`)
  })

  test('trend vysoko nad vahami (po skoku dolů) se do osy vejde taky', () => {
    const entries = [...entriesAt(range(-60, -31), () => 95), ...entriesAt(range(-29, 0), () => 84)]
    const view = log.chartView(seriesFrom(entries), '1m', TODAY)
    const [min, max] = view.yDomain
    assert.ok(Math.max(...view.points.map((p) => p.trend)) > 89, 'kontrola testu: trend má být vysoko nad 84')
    for (const p of view.points) assert.ok(p.trend > min && p.trend < max && p.weight > min && p.weight < max, `bod mimo osu ${min}–${max}`)
  })

  test('jakákoli data a období: každý bod i trend leží uvnitř osy a dílků je rozumně', () => {
    // Malý generátor se semínkem — stejná data při každém běhu.
    let seed = 987654321
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296)
    let drawn = 0
    for (let run = 0; run < 400; run++) {
      const jumpAt = -Math.floor(rnd() * 200)
      const jump = (rnd() - 0.5) * 60 // skok váhy: trend zůstane daleko od vah
      const base = 60 + rnd() * 180
      const entries = entriesAt(range(-220, 0).filter(() => rnd() < 0.6), (o) => Math.min(300, Math.max(30, Math.round((base + (o > jumpAt ? jump : 0) + (rnd() - 0.5) * 2) * 10) / 10)))
      const series = seriesFrom(entries)
      for (const id of ['1m', '3m', '1y', 'all']) {
        const view = log.chartView(series, id, TODAY)
        if (!view.points.length) continue
        drawn++
        const [min, max] = view.yDomain
        assert.ok(Number.isFinite(min) && Number.isFinite(max) && min > 0 && max > min, `osa ${min}–${max}`)
        for (const p of view.points) {
          assert.ok(p.weight >= min && p.weight <= max, `${id}: váha ${p.weight} mimo osu ${min}–${max}`)
          assert.ok(p.trend >= min && p.trend <= max, `${id}: trend ${p.trend} mimo osu ${min}–${max}`)
        }
        assert.ok(view.yTicks.length >= 2 && view.yTicks.length <= 6, `${id}: ${view.yTicks.length} dílků`)
        assert.ok(view.yTicks.every((t) => Number.isFinite(t)), `${id}: ${view.yTicks}`)
      }
    }
    assert.ok(drawn > 1000, `nakresleno jen ${drawn} grafů`)
  })

  test('stálá váha a jediný záznam: osa má výšku a bod neleží na jejím okraji', () => {
    for (const entries of [entriesAt(range(-20, 0), () => 80), entriesAt([0], () => 82.4)]) {
      const view = axisOf(entries)
      const [min, max] = view.yDomain
      assert.ok(max - min >= 0.5, `osa ${min}–${max}`)
      assert.ok(max - min <= 2, `osa ${min}–${max} je pro jednu hodnotu moc vysoká`)
      for (const p of view.points) assert.ok(p.weight > min && p.weight < max)
    }
  })
})

describe('graf: období po otevření', () => {
  test('čerstvá data → měsíc; starší data → nejkratší období, kde jsou vidět', () => {
    assert.equal(log.defaultChartPeriod(seriesFrom(entriesAt(range(-20, 0))), TODAY), '1m')
    assert.equal(log.defaultChartPeriod(seriesFrom(entriesAt(range(-80, -60))), TODAY), '3m')
    assert.equal(log.defaultChartPeriod(seriesFrom(entriesAt(range(-220, -200))), TODAY), '1y')
    assert.equal(log.defaultChartPeriod(seriesFrom(entriesAt(range(-520, -500))), TODAY), 'all')
  })

  test('jeden záznam se ukáže, ať je jakkoli starý; prázdný log začíná měsícem', () => {
    assert.equal(log.defaultChartPeriod(seriesFrom(entriesAt([0])), TODAY), '1m')
    assert.equal(log.defaultChartPeriod(seriesFrom(entriesAt([-50])), TODAY), '3m')
    assert.equal(log.defaultChartPeriod(seriesFrom(entriesAt([-700])), TODAY), 'all')
    assert.equal(log.defaultChartPeriod([], TODAY), '1m')
  })

  test('jeden čerstvý záznam a zbytek starý: vezme se období, kde jsou vidět aspoň dva', () => {
    const series = seriesFrom([...entriesAt(range(-70, -60)), ...entriesAt([0])])
    assert.equal(log.defaultChartPeriod(series, TODAY), '3m')
    assert.ok(log.chartView(series, '3m', TODAY).points.length >= 2)
  })
})

// =============================================================
// Hlídači zdrojáků. Nenahrazují kontrolu člověkem, ale chytí nejčastější
// uklouznutí: výpis váhy do konzole, síť mimo vrstvu úložiště a zápis
// mimo ni, funkce JavaScriptu novější než iOS 15, barvu natvrdo a emoji.
describe('zdrojáky trackeru', () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
  const LIB = ['src/lib/weightTrend.js', 'src/lib/weightLog.js', 'src/lib/weightTexts.js']
  const UI = ['src/pages/Weight.jsx', 'src/components/WeightChart.jsx', 'src/components/WeightEntrySheet.jsx']
  // Komentáře se nehlídají — smí se v nich psát třeba o konzoli.
  const code = (path) =>
    read(path)
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:'"`])\/\/.*$/gm, '$1')

  test('váha se neposílá do logů ani analytiky', () => {
    for (const path of [...LIB, ...UI]) {
      const src = code(path)
      assert.doesNotMatch(src, /\bconsole\s*\./, `${path}: výpis do konzole`)
      assert.doesNotMatch(src, /analytics|gtag|posthog|sentry|mixpanel|amplitude|firebase|crashlytics|sendBeacon/i, `${path}: analytika`)
    }
  })

  test('data jdou jen přes vrstvu úložiště: žádná síť ani localStorage napřímo', () => {
    for (const path of [...LIB, ...UI]) {
      const src = code(path)
      assert.doesNotMatch(src, /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource/, `${path}: síť napřímo`)
      assert.doesNotMatch(src, /localStorage|sessionStorage|indexedDB|document\.cookie/, `${path}: úložiště napřímo`)
    }
    for (const path of LIB) assert.doesNotMatch(code(path), /from '\.\/(backend|api)(\.js)?'/, `${path}: čistý modul nesmí znát úložiště`)
    assert.match(read('src/pages/Weight.jsx'), /from '\.\.\/lib\/backend'/, 'obrazovka mluví s úložištěm přes lib/backend')
  })

  test('výpočet a texty neznají React ani prohlížeč', () => {
    for (const path of LIB) {
      const src = code(path)
      assert.doesNotMatch(src, /from 'react|from "react|\bwindow\.|\bdocument\./, path)
      assert.doesNotMatch(src, /Math\.random|Date\.now\(\)|new Date\(\)/, `${path}: čistá funkce nesmí číst hodiny ani náhodu`)
    }
  })

  test('nic novějšího než iOS 15 (nejstarší podporovaný systém)', () => {
    for (const path of [...LIB, ...UI]) {
      const src = code(path)
      assert.doesNotMatch(src, /\.at\(|\.findLast(Index)?\(|\.toSorted\(|\.toReversed\(|\.toSpliced\(|\.with\(|structuredClone|Object\.hasOwn\b|Object\.groupBy|Array\.fromAsync|\.replaceAll\(/, `${path}: funkce novější než iOS 15`)
      assert.doesNotMatch(src, /\(\?<[=!]/, `${path}: lookbehind v regulárním výrazu`)
      assert.doesNotMatch(src, /\d(dvh|svh|lvh)\b/, `${path}: jednotka dvh`)
    }
  })

  test('obrazovka drží pravidla designu: tokeny místo hex barev, žádné emoji, žádný alert', () => {
    for (const path of UI) {
      const src = code(path)
      assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b/, `${path}: barva natvrdo`)
      assert.doesNotMatch(src, /\b(alert|confirm|prompt)\s*\(/, `${path}: systémový dialog`)
    }
    for (const path of [...UI, 'src/lib/weightTexts.js']) {
      assert.doesNotMatch(read(path), /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u, `${path}: emoji`)
    }
  })

  test('nový vzhled: žádné staré barvy ani velikosti v px, akcent jen na hlavním tlačítku', () => {
    for (const path of UI) {
      const src = code(path)
      assert.doesNotMatch(src, /text-\[\d+px\]|fontSize: \d/, `${path}: velikost písma v px`)
      assert.doesNotMatch(src, /\b(text|bg|border)-(white|black|gray|slate|zinc|amber|red|green)(-\d+)?(?!\/60\b)\b(?!\/)/, `${path}: barva mimo tokeny`)
      assert.doesNotMatch(src, /text-gradient|glass|shadow-lg|backdrop-blur|transition-all/, `${path}: zakázaný styl`)
      assert.doesNotMatch(src, /(bg|text|border|stroke|fill)-accent|--color-accent/, `${path}: akcent patří jen třídě .btn-primary`)
    }
    assert.match(code('src/components/WeightChart.jsx'), /rgb\(var\(--color-ink\)\)/, 'čára trendu je barvou textu')
    assert.match(code('src/components/WeightChart.jsx'), /rgb\(var\(--color-ink3\)\)/, 'tečky dnů jsou tlumené')
  })

  test('zápis otevřený z úvodní obrazovky: příznak z navigace se hned zahodí', () => {
    const src = code('src/pages/Weight.jsx')
    assert.match(src, /location\.state\?\.log/)
    assert.match(src, /navigate\(location\.pathname, \{ replace: true, state: null \}\)/)
  })

  test('všechna čísla výpočtu jsou pojmenované konstanty na jednom místě', () => {
    // Texty a pomocné funkce si prahy berou z weightTrend.js, neopisují je.
    const texts = code('src/lib/weightTexts.js')
    assert.doesNotMatch(texts, /\b(7700|0\.25|0\.1\b|21\b)/, 'weightTexts.js opisuje číslo výpočtu')
    const ui = UI.map(code).join('\n')
    assert.doesNotMatch(ui, /\b7700\b|\* ?7\b/, 'obrazovka počítá bilanci nebo týden sama')
  })
})
