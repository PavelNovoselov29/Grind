// Výpočet trackeru váhy (src/lib/weightTrend.js).
//
// Očekávaná čísla jsou literály spočítané nezávisle na testovaném kódu
// (skill weight-trend, oddíl „Vzorové příklady"), ne výstup téže funkce.
// I klíče dnů si test staví vlastní funkcí, aby chybu v datech modulu
// neschovala stejná chyba v testu.
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as wt from '../src/lib/weightTrend.js'

// ---------- pomocníci testů ----------
function near(actual, expected, tolerance, label = 'hodnota') {
  assert.ok(
    typeof actual === 'number' && Math.abs(actual - expected) <= tolerance,
    `${label}: čekáno ${expected} ± ${tolerance}, vyšlo ${actual}`
  )
}
// Klíč dne o `add` dní dál — vlastní výpočet testu.
function keyPlus(startKey, add) {
  const [y, m, d] = startKey.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + add)).toISOString().slice(0, 10)
}
// Záznamy v dnech `offsets` (počítáno od startKey), váha podle čísla dne.
function onDays(startKey, offsets, weightAt) {
  return offsets.map((o) => ({ date: keyPlus(startKey, o), weight: weightAt(o) }))
}
const range = (n) => Array.from({ length: n }, (_, i) => i)
const daily = (startKey, count, weightAt) => onDays(startKey, range(count), weightAt)
const round1 = (v) => Math.round(v * 10) / 10
const START = '2026-12-01'
const DAY21 = '2026-12-21' // poslední den 21denní řady od START
const analyze = (log, today, goal = null) => wt.analyzeWeight(log, { today, goal })

// Malý generátor náhodných čísel se semínkem — stejná data při každém běhu.
function mulberry32(a) {
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
// Stálá váha 80 kg s rovnoměrným šumem ±0.8 kg, zaokrouhleno na 0.1 jako z váhy.
function noisyStable(seed) {
  const rnd = mulberry32(seed)
  return daily(START, 21, () => round1(80 + (rnd() * 2 - 1) * 0.8))
}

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

// Data z příkladu 5 ve skillu: mezery + přechod na letní čas (28. 3. 2027).
const DST_KEYS = ['2027-03-16', '2027-03-17', '2027-03-19', '2027-03-20', '2027-03-23', '2027-03-24', '2027-03-26', '2027-03-29', '2027-03-30', '2027-04-01', '2027-04-04', '2027-04-05']
const DST_WEIGHTS = [84.6, 85.1, 84.3, 84.9, 84.2, 84.7, 83.9, 84.4, 83.6, 84.1, 83.5, 83.8]
const DST_LOG = DST_KEYS.map((date, i) => ({ date, weight: DST_WEIGHTS[i] }))

// =============================================================
describe('povinné případy ze zadání', () => {
  test('váha padá o 0.05 kg/den → deficit kolem 385 kcal', () => {
    const a = analyze(daily(START, 21, (i) => 85 - 0.05 * i), DAY21, 'cut')
    assert.equal(a.state, 'ready')
    near(a.slope, -0.05, 1e-12, 'sklon')
    near(a.balance, -385, 1e-6, 'bilance')
    assert.equal(a.status, 'deficit')
    assert.equal(a.confident, true)
    assert.deepEqual(a.range, { kind: 'about', hi: 400 })
    near(a.last.trend, 84.3953, 5e-5, 'trend')
    near(a.pacePct, -0.4147, 5e-5, 'tempo')
    assert.equal(a.hint, 'CUT_ON_TRACK')
  })

  test('totéž s vahami zaokrouhlenými na 0.1 kg (jako z opravdové váhy)', () => {
    const a = analyze(daily(START, 21, (i) => round1(85 - 0.05 * i)), DAY21, 'cut')
    near(a.balance, -385, 1e-6, 'bilance')
    near(a.error, 7.285, 0.001, 'chyba')
    assert.equal(a.status, 'deficit')
    assert.equal(a.confident, true)
    assert.deepEqual(a.range, { kind: 'about', hi: 400 })

    // Jen 15 dní dat: chyba je větší a rozsah se rozevře.
    const b = analyze(daily(START, 15, (i) => round1(85 - 0.05 * i)), keyPlus(START, 14), 'cut')
    assert.equal(b.state, 'ready')
    near(b.balance, -385, 1e-6, 'bilance 15')
    near(b.error, 12.33, 0.001, 'chyba 15')
    assert.deepEqual(b.range, { kind: 'range', lo: 350, hi: 400 })
  })

  test('váha roste o 0.03 kg/den → surplus kolem 231 kcal', () => {
    const a = analyze(daily(START, 21, (i) => 70 + 0.03 * i), DAY21, 'bulk')
    assert.equal(a.state, 'ready')
    near(a.balance, 231, 1e-6, 'bilance')
    assert.equal(a.status, 'surplus')
    assert.equal(a.confident, true)
    assert.deepEqual(a.range, { kind: 'about', hi: 250 })
    near(a.last.trend, 70.3628, 5e-5, 'trend')
    near(a.pacePct, 0.2985, 5e-5, 'tempo')
    assert.equal(a.hint, 'BULK_ON_TRACK')

    const rounded = analyze(daily(START, 21, (i) => round1(70 + 0.03 * i)), DAY21, 'bulk')
    near(rounded.balance, 231, 1e-6, 'bilance po zaokrouhlení')
    near(rounded.error, 8.183, 0.001, 'chyba po zaokrouhlení')
    assert.deepEqual(rounded.range, { kind: 'range', lo: 200, hi: 250 })
  })

  test('stálá váha → „kolem udržování", nikde NaN ani záporná nula', () => {
    for (const weight of [80, 82.3]) {
      const a = analyze(daily(START, 21, () => weight), DAY21, 'maintain')
      assert.equal(a.state, 'ready')
      assert.ok(Object.is(a.balance, 0), `bilance má být přesně 0, je ${a.balance}`)
      assert.ok(Object.is(a.slope, 0), `sklon má být přesně 0, je ${a.slope}`)
      assert.ok(Object.is(a.pacePct, 0), `tempo má být přesně 0, je ${a.pacePct}`)
      // Průměr z 21 × 82.3 není v plovoucí čárce přesně 82.3, takže chyba
      // je řádu 1e-12, ne přesná nula. Důležité je, že není NaN ani záporná.
      assert.ok(a.error >= 0 && a.error < 1e-6, `chyba má být prakticky nula, je ${a.error}`)
      assert.equal(a.status, 'maintenance')
      assert.equal(a.zone, 'band')
      assert.deepEqual(a.range, { kind: 'within', hi: 50 })
      assert.equal(a.hint, 'MAINTAIN_ON_TRACK')
      for (const k of ['slope', 'balance', 'error', 'pacePct']) assert.ok(Number.isFinite(a[k]), `${k} není konečné číslo`)
    }
  })

  test('stálá váha se šumem ±0.8 kg → žádný jistý závěr o deficitu ani surplusu', () => {
    // 1) Šum, který se střídá den po dni: sklon vyjde přesně nula.
    const alternating = analyze(daily(START, 21, (i) => 80 + (i % 2 === 0 ? 0.8 : -0.8)), DAY21, 'maintain')
    assert.equal(alternating.status, 'maintenance')
    assert.equal(alternating.confident, false)
    near(alternating.balance, 0, 1e-6, 'bilance')
    near(alternating.error, 233.118, 0.001, 'chyba')
    assert.deepEqual(alternating.range, { kind: 'within', hi: 250 })

    // 2) Náhodný šum, konkrétní řada: samotné pravidlo ze zadání (práh
    //    jedna chyba) by tu hlásilo deficit. Je označený jako nejistý.
    const seed1 = analyze(noisyStable(1), DAY21, 'maintain')
    near(seed1.balance, -175, 0.05, 'seed 1 bilance')
    near(seed1.error, 128.8, 0.05, 'seed 1 chyba')
    assert.equal(seed1.status, 'deficit')
    assert.equal(seed1.zone, 'leaning')
    assert.equal(seed1.confident, false)
    assert.equal(seed1.hint, 'LEANING_DEFICIT')

    // 3) Dvě stě náhodných řad. Záruka je statistická, ne absolutní:
    //    jistý status smí vyjít jen zřídka (vychází 7×; samotné pravidlo
    //    ze zadání by deficit nebo surplus ukázalo 62×).
    let confident = 0
    let statusOnly = 0
    for (let seed = 1; seed <= 200; seed++) {
      const a = analyze(noisyStable(seed), DAY21)
      assert.equal(a.state, 'ready')
      if (a.confident) confident++
      if (a.status !== 'maintenance') statusOnly++
      // Nejistý status nikdy nenese varování ani porovnání s cílem.
      if (!a.confident) assert.equal(a.tooFast, false)
    }
    assert.ok(confident <= 25, `jistý závěr ze samého šumu vyšel ${confident}× z 200`)
    assert.ok(statusOnly >= 2 * confident, `příznak jistoty má falešné závěry aspoň půlit (${statusOnly} → ${confident})`)
  })

  test('vynechané dny sklon nezkreslí', () => {
    // Dny 0–9, pak devítidenní mezera, pak 19 a 20; váha přesně na přímce.
    const offsets = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 19, 20]
    const log = onDays(START, offsets, (d) => 85 - 0.05 * d)
    const a = analyze(log, DAY21, 'cut')
    assert.equal(a.state, 'ready')
    near(a.balance, -385, 1e-6, 'bilance podle dat')

    // Kontrola, že ta data chybu opravdu odhalí: regrese přes pořadí
    // záznamů (místo dnů) by na nich dala −627 kcal.
    const n = log.length
    const meanX = (n - 1) / 2
    const meanY = log.reduce((s, e) => s + e.weight, 0) / n
    let sxx = 0
    let sxy = 0
    log.forEach((e, i) => {
      sxx += (i - meanX) ** 2
      sxy += (i - meanX) * (e.weight - meanY)
    })
    near((sxy / sxx) * 7700, -627.3, 0.05, 'regrese přes pořadí (špatně)')

    // Vynechání náhodných dnů z plné řady na sklonu nic nezmění.
    const thinned = onDays(START, range(21).filter((d) => ![3, 4, 5, 11, 12, 16].includes(d)), (d) => 85 - 0.05 * d)
    near(analyze(thinned, DAY21).balance, -385, 1e-6, 'bilance s vynechanými dny')
  })

  test('9 záznamů nebo rozpětí 13 dní → „málo dat" a žádný závěr', () => {
    const nineOver20 = onDays(START, [0, 2, 5, 7, 10, 12, 15, 17, 20], (d) => 85 - 0.05 * d)
    const fourteenDaily = daily(START, 14, (i) => 85 - 0.05 * i) // rozpětí 13 dní
    for (const [log, today] of [
      [nineOver20, DAY21],
      [fourteenDaily, keyPlus(START, 13)],
    ]) {
      const a = analyze(log, today, 'cut')
      assert.equal(a.state, 'collecting')
      for (const k of ['slope', 'balance', 'error', 'status', 'zone', 'range', 'pacePct', 'paceZone', 'hint']) {
        assert.equal(a[k], null, `${k} má být prázdné, dokud je dat málo`)
      }
      assert.equal(a.confident, false)
      assert.equal(a.tooFast, false)
      assert.ok(a.needed >= 1)
    }
    assert.deepEqual(analyze(nineOver20, DAY21).window, { entries: 9, spanDays: 20 })
    assert.deepEqual(analyze(fourteenDaily, keyPlus(START, 13)).window, { entries: 14, spanDays: 13 })

    // Přesně na hranici: 10 záznamů a rozpětí 14 dní už stačí.
    const tenOver14 = onDays(START, [0, 1, 2, 4, 6, 8, 10, 12, 13, 14], (d) => 85 - 0.05 * d)
    assert.equal(analyze(tenOver14, keyPlus(START, 14)).state, 'ready')
    // 10 záznamů, ale rozpětí 13 → nestačí. 9 záznamů s rozpětím 14 → nestačí.
    const tenOver13 = onDays(START, [0, 1, 2, 4, 6, 8, 10, 11, 12, 13], (d) => 85 - 0.05 * d)
    assert.equal(analyze(tenOver13, keyPlus(START, 13)).state, 'collecting')
    const nineOver14 = onDays(START, [0, 1, 2, 4, 6, 8, 10, 12, 14], (d) => 85 - 0.05 * d)
    assert.equal(analyze(nineOver14, keyPlus(START, 14)).state, 'collecting')
  })

  test('druhý záznam za stejný den nevytvoří duplikát (platí poslední)', () => {
    const { valid } = wt.prepareEntries(
      [
        { date: '2026-12-03', weight: 82.0 },
        { date: '2026-12-01', weight: 82.4 },
        { date: '2026-12-03', weight: 81.6 },
      ],
      '2026-12-03'
    )
    assert.deepEqual(valid.map((e) => [e.date, e.weight]), [
      ['2026-12-01', 82.4],
      ['2026-12-03', 81.6],
    ])
    // Skutečné úložiště (obě větve) zkouší tests/weightStorage.*.test.js.
  })

  // „Přechod na letní čas a změna pásma nerozbijí data" — viz blok „dny".
  // „Aktualizace ze staré verze zachová tréninky" — tests/weightStorage.local.test.js.
})

// =============================================================
describe('dny: letní čas a časová pásma', () => {
  test('přepínání časového pásma v testech opravdu funguje', () => {
    // Kdyby běhové prostředí změnu TZ ignorovalo, testy níž by nic neověřily.
    assert.equal(withTimeZone('Europe/Prague', () => new Date(2027, 2, 28, 12).getTimezoneOffset()), -120)
    assert.equal(withTimeZone('America/Los_Angeles', () => new Date(2027, 2, 28, 12).getTimezoneOffset()), 420)
  })

  test('číslo dne: skutečná data ano, nesmysly ne', () => {
    assert.equal(wt.dayNumber('1970-01-01'), 0)
    assert.equal(wt.dayNumber('2026-12-22'), 20809)
    assert.equal(wt.dayNumber('2028-02-29'), wt.dayNumber('2028-02-28') + 1) // přestupný rok
    for (const bad of ['2027-02-29', '2026-02-30', '2026-13-01', '2026-00-10', '2026-04-31', '2026-1-5', '26-12-22', '2026-12-22T00:00:00Z', ' 2026-12-22', '', 'dnes', null, undefined, 20809, {}]) {
      assert.equal(wt.dayNumber(bad), null, `${String(bad)} nemá být platný den`)
    }
    for (const key of ['2026-12-31', '2027-01-01', '2028-02-29', '2027-03-28', '2026-10-25']) {
      assert.equal(wt.dayKeyFromNumber(wt.dayNumber(key)), key)
    }
  })

  test('den s 23 i 25 hodinami je pořád jeden den', () => {
    // Evropa: 28. 3. 2027 má 23 hodin, 25. 10. 2026 má 25 hodin.
    assert.equal(wt.dayNumber('2027-03-29') - wt.dayNumber('2027-03-28'), 1)
    assert.equal(wt.dayNumber('2027-03-28') - wt.dayNumber('2027-03-27'), 1)
    assert.equal(wt.dayNumber('2026-10-26') - wt.dayNumber('2026-10-25'), 1)
    assert.equal(wt.dayNumber('2026-10-25') - wt.dayNumber('2026-10-24'), 1)
    assert.equal(wt.dayNumber('2027-04-05') - wt.dayNumber('2027-03-16'), 20)
  })

  test('klíč dne se bere z místních hodin, i kolem půlnoci a v den změny času', () => {
    withTimeZone('Europe/Prague', () => {
      // Okamžiky zadané v UTC, očekávaný den podle pražských hodin.
      const cases = [
        ['2027-03-27T22:59:00Z', '2027-03-27'], // 23:59 zimního času
        ['2027-03-27T23:00:00Z', '2027-03-28'], // 00:00, začíná 23hodinový den
        ['2027-03-28T00:30:00Z', '2027-03-28'], // 01:30, hodinu před skokem
        ['2027-03-28T01:30:00Z', '2027-03-28'], // 03:30 letního času
        ['2027-03-28T21:59:00Z', '2027-03-28'], // 23:59 letního času
        ['2027-03-28T22:00:00Z', '2027-03-29'], // 00:00 dalšího dne
        ['2026-10-24T22:00:00Z', '2026-10-25'], // 00:00, začíná 25hodinový den
        ['2026-10-25T00:30:00Z', '2026-10-25'], // 02:30 poprvé (letní čas)
        ['2026-10-25T01:30:00Z', '2026-10-25'], // 02:30 podruhé (zimní čas)
        ['2026-10-25T22:59:00Z', '2026-10-25'], // 23:59 zimního času
        ['2026-10-25T23:00:00Z', '2026-10-26'],
      ]
      for (const [instant, expected] of cases) {
        assert.equal(wt.dayKeyFromDate(new Date(instant)), expected, instant)
      }
    })
  })

  test('stejný okamžik dá v každém pásmu místní den (vážení v 0:30 není „včera")', () => {
    const instant = '2026-12-22T23:30:00Z'
    const expected = {
      'Europe/Prague': '2026-12-23', // 00:30
      'America/Los_Angeles': '2026-12-22', // 15:30
      'Pacific/Auckland': '2026-12-23', // 12:30
      'Pacific/Kiritimati': '2026-12-23', // 13:30 (UTC+14)
      'Pacific/Pago_Pago': '2026-12-22', // 12:30 (UTC−11)
      UTC: '2026-12-22',
    }
    for (const tz of ZONES) {
      assert.equal(withTimeZone(tz, () => wt.dayKeyFromDate(new Date(instant))), expected[tz], tz)
    }
  })

  test('stejné záznamy dají stejný výsledek v jakémkoli časovém pásmu', () => {
    const results = ZONES.map((tz) => withTimeZone(tz, () => analyze(DST_LOG, '2027-04-05', 'cut')))
    for (let i = 1; i < results.length; i++) assert.deepEqual(results[i], results[0], ZONES[i])

    // A ten výsledek sedí s nezávisle spočítanými čísly (příklad 5 ve skillu).
    const a = results[0]
    assert.equal(a.state, 'ready')
    assert.deepEqual(a.window, { entries: 12, spanDays: 20 })
    near(a.slope, -0.058599647, 5e-9, 'sklon')
    near(a.balance, -451.217, 0.001, 'bilance')
    near(a.error, 109.387, 0.001, 'chyba')
    assert.deepEqual(a.range, { kind: 'range', lo: 350, hi: 550 })
    near(a.pacePct, -0.4881, 5e-5, 'tempo')
    const expectedTrend = [84.6, 84.65, 84.5835, 84.6151, 84.5026, 84.5224, 84.4041, 84.403, 84.3227, 84.2804, 84.0689, 84.042]
    a.series.forEach((p, i) => near(p.trend, expectedTrend[i], 5e-5, `trend ${p.date}`))
  })

  test('změna pásma: záznam „ze zítřka" platí, vzdálená budoucnost ne', () => {
    // Večer v Praze a týž okamžik po přeletu: v Los Angeles je pořád
    // stejný den, v Aucklandu už další.
    const instant = new Date('2027-06-10T21:30:00Z')
    assert.equal(withTimeZone('Europe/Prague', () => wt.dayKeyFromDate(instant)), '2027-06-10')
    assert.equal(withTimeZone('America/Los_Angeles', () => wt.dayKeyFromDate(instant)), '2027-06-10')
    assert.equal(withTimeZone('Pacific/Auckland', () => wt.dayKeyFromDate(instant)), '2027-06-11')

    // Záznam zapsaný v Aucklandu jako 11. 6.; telefon je zpátky tam, kde je 10. 6.
    const base = daily('2027-05-22', 20, (i) => 80 - 0.02 * i) // 22. 5. – 10. 6.
    const fromTomorrow = [...base, { date: '2027-06-11', weight: 79.6 }]
    const a = analyze(fromTomorrow, '2027-06-10')
    assert.equal(a.invalid.length, 0)
    assert.equal(a.last.date, '2027-06-11')
    assert.equal(a.daysSinceLast, 0) // ne −1
    assert.equal(a.state, 'ready')

    // Záznam o dva dny napřed už ne: jinak by okno ukotvené na něm
    // zmrazilo obrazovku. Zůstane v historii s důvodem.
    const farAhead = [...base, { date: '2027-06-12', weight: 60 }]
    const b = analyze(farAhead, '2027-06-10')
    assert.deepEqual(b.invalid, [{ date: '2027-06-12', weight: 60, reason: 'future' }])
    assert.equal(b.last.date, '2027-06-10')
    near(b.balance, -154, 1e-6, 'bilance bez budoucího záznamu')
  })
})

// =============================================================
describe('vstup váhy', () => {
  test('bere tečku i čárku, nejvýš dvě desetinná místa', () => {
    const ok = [
      ['82.4', 82.4],
      ['82,4', 82.4],
      [' 82,45 ', 82.45],
      ['82', 82],
      ['82.', 82],
      ['82,', 82],
      ['30', 30],
      ['300', 300],
      ['300,00', 300],
      ['030.5', 30.5],
    ]
    for (const [text, value] of ok) assert.deepEqual(wt.parseWeightInput(text), { ok: true, value }, text)
  })

  test('rozsah 30–300 kg včetně hranic', () => {
    for (const text of ['29.99', '29,9', '0', '300.01', '301', '1000']) {
      assert.deepEqual(wt.parseWeightInput(text), { ok: false, reason: 'range' }, text)
    }
    assert.equal(wt.isValidWeight(30), true)
    assert.equal(wt.isValidWeight(300), true)
    for (const bad of [29.999, 300.001, NaN, Infinity, -80, '80', null, undefined]) assert.equal(wt.isValidWeight(bad), false, String(bad))
  })

  test('prázdné pole a nesmysly', () => {
    for (const text of ['', '   ', null, undefined]) assert.deepEqual(wt.parseWeightInput(text), { ok: false, reason: 'empty' }, String(text))
    for (const text of ['82.456', '8 2', '1e2', '0x50', '-82', '+82', '82kg', '.5', '82..4', '82,4,1', '82.4.', 'abc', '８２']) {
      assert.deepEqual(wt.parseWeightInput(text), { ok: false, reason: 'format' }, text)
    }
  })
})

// =============================================================
describe('záznamy', () => {
  test('seřadí podle dne a oddělí neplatné s důvodem', () => {
    const { valid, invalid } = wt.prepareEntries(
      [
        { date: '2026-12-20', weight: 81.5 },
        { date: '2026-12-12', weight: 5 }, // starý formulář přijal cokoli nad nulou
        { date: '2026-12-01', weight: '82.4' }, // číslo jako text
        { date: '2026-12-23', weight: 81.0 }, // zítřek je v toleranci
        { date: '2026-12-24', weight: 81.0 }, // pozítří už ne
        { date: 'kdysi', weight: 80 },
        { date: '2026-12-05', weight: 900 },
        { date: '2026-12-06', weight: null },
        { date: '2026-12-07', weight: '' },
        { date: '2026-12-08', weight: '80kg' },
        null,
      ],
      '2026-12-22'
    )
    assert.deepEqual(
      valid.map((e) => [e.date, e.weight]),
      [
        ['2026-12-01', 82.4],
        ['2026-12-20', 81.5],
        ['2026-12-23', 81.0],
      ]
    )
    assert.deepEqual(
      invalid.map((e) => [e.date, e.reason]),
      [
        ['2026-12-12', 'range'],
        ['2026-12-24', 'future'],
        ['kdysi', 'date'],
        ['2026-12-05', 'range'],
        ['2026-12-06', 'range'],
        ['2026-12-07', 'range'],
        ['2026-12-08', 'range'],
        [undefined, 'date'],
      ]
    )
    // Neplatný záznam si nese původní hodnotu, aby šla ukázat v historii.
    assert.equal(invalid[0].weight, 5)
  })

  test('log, který není pole, se bere jako prázdný', () => {
    for (const log of [null, undefined, {}, 'x', 5]) {
      assert.deepEqual(wt.prepareEntries(log, '2026-12-22'), { valid: [], invalid: [] })
    }
  })

  test('neplatné záznamy výpočet neovlivní', () => {
    const offsets = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 19, 20]
    const clean = onDays(START, offsets, (d) => 85 - 0.05 * d)
    const dirty = [...clean, { date: keyPlus(START, 12), weight: 5 }, { date: keyPlus(START, 14), weight: 900 }, { date: 'x', weight: 80 }]
    const a = analyze(clean, DAY21, 'cut')
    const b = analyze(dirty, DAY21, 'cut')
    assert.equal(b.invalid.length, 3)
    assert.deepEqual({ ...b, invalid: [] }, { ...a, invalid: [] })
  })

  test('výpočet vstupní data nemění a je opakovatelný', () => {
    const log = DST_LOG.map((e) => Object.freeze({ ...e }))
    Object.freeze(log)
    const first = analyze(log, '2027-04-05', 'cut')
    const second = analyze(log, '2027-04-05', 'cut')
    assert.deepEqual(second, first)
    assert.deepEqual(log, DST_LOG)
  })
})

// =============================================================
describe('trend (čára v grafu)', () => {
  const series = (pairs, today) => wt.trendSeries(wt.prepareEntries(pairs.map(([date, weight]) => ({ date, weight })), today).valid)

  test('první hodnota je první váha; krok za jeden den má koeficient 0.1', () => {
    const s = series(
      [
        ['2026-12-01', 80],
        ['2026-12-02', 81],
      ],
      '2026-12-02'
    )
    assert.equal(s[0].trend, 80)
    near(s[1].trend, 80.1, 1e-12, 'druhý den')
  })

  test('mezera d dní: koeficient 1 − 0.9^d', () => {
    const s = series(
      [
        ['2026-12-01', 80],
        ['2026-12-02', 81],
        ['2026-12-04', 79], // mezera 2 dny
        ['2026-12-11', 80], // mezera 7 dní
        ['2027-12-11', 75], // mezera rok: trend skočí na novou váhu
      ],
      '2027-12-11'
    )
    const expected = [80, 80.1, 79.891, 79.947866, 75]
    s.forEach((p, i) => near(p.trend, expected[i], 5e-7, p.date))
  })

  test('jedno měření po pěti dnech = pět denních kroků se stejnou vahou', () => {
    const s = series(
      [
        ['2026-12-01', 80],
        ['2026-12-06', 82],
      ],
      '2026-12-06'
    )
    let stepByStep = 80
    for (let i = 0; i < 5; i++) stepByStep += 0.1 * (82 - stepByStep)
    near(s[1].trend, stepByStep, 1e-12, 'trend po mezeře')
    near(s[1].trend, 80.8190, 5e-5, 'trend po mezeře (literál)')
  })

  test('jeden záznam: trend je ta váha', () => {
    const a = analyze([{ date: '2026-12-22', weight: 81.4 }], '2026-12-22')
    assert.equal(a.series.length, 1)
    assert.equal(a.last.trend, 81.4)
    assert.equal(a.state, 'collecting')
  })
})

// =============================================================
describe('regrese', () => {
  test('méně než 3 body nebo všechny v jeden den → nic', () => {
    assert.equal(wt.linearRegression([]), null)
    assert.equal(wt.linearRegression([{ day: 1, weight: 80 }, { day: 2, weight: 81 }]), null)
    assert.equal(wt.linearRegression([{ day: 5, weight: 80 }, { day: 5, weight: 81 }, { day: 5, weight: 82 }]), null)
  })

  test('ideální přímka: chyba je nula, ne NaN', () => {
    const points = range(21).map((i) => ({ day: 20800 + i, weight: 85 - 0.05 * i }))
    const r = wt.linearRegression(points)
    near(r.slope, -0.05, 1e-12, 'sklon')
    assert.ok(Number.isFinite(r.se) && r.se >= 0 && r.se < 1e-9, `chyba ${r.se}`)
  })

  test('ideální přímky s mezerami: chyba nikdy nevyjde NaN ani záporná', () => {
    // Zkrácený vzorec pro součet čtverců dá u části takových řad drobné
    // záporné číslo a odmocnina z něj NaN — obrazovka by pak neměla status.
    let checked = 0
    for (let s = 1; s <= 60; s++) {
      for (let start = 40; start <= 160; start += 7.3) {
        const slope = (s - 30) / 200
        const log = onDays(START, range(21).filter((i) => i % 5 !== 3), (o) => start + slope * o)
        const r = wt.linearRegression(wt.prepareEntries(log, DAY21).valid)
        assert.ok(Number.isFinite(r.se) && r.se >= 0, `sklon ${slope}, start ${start}: chyba ${r.se}`)
        const a = analyze(log, DAY21)
        assert.equal(a.state, 'ready')
        assert.ok(Number.isFinite(a.error) && Number.isFinite(a.range.hi) && a.status !== null, `sklon ${slope}, start ${start}`)
        checked++
      }
    }
    assert.ok(checked > 900, `zkontrolováno jen ${checked} řad`)
  })

  test('tři body: sklon i chyba podle ručního výpočtu', () => {
    // x = 0, 1, 2; y = 1, 2, 4 → sklon 1.5, rezidua 1/6, −1/3, 1/6,
    // SSE = 1/6, chyba = √((1/6) / 1 / 2) = 0.288675.
    const r = wt.linearRegression([
      { day: 0, weight: 1 },
      { day: 1, weight: 2 },
      { day: 2, weight: 4 },
    ])
    near(r.slope, 1.5, 1e-12, 'sklon')
    near(r.se, 0.288675, 5e-7, 'chyba')
    assert.equal(r.n, 3)
  })

  test('okno je 21 dní od posledního záznamu; starší záznamy se nepočítají', () => {
    // 30 dní po sobě: prvních 9 dní prudký růst, posledních 21 dní pokles.
    const log = daily('2026-11-22', 30, (i) => (i < 9 ? 70 + i : 85 - 0.05 * (i - 9)))
    const a = analyze(log, '2026-12-21')
    assert.deepEqual(a.window, { entries: 21, spanDays: 20 })
    near(a.balance, -385, 1e-6, 'bilance jen z okna')
    assert.equal(a.series.length, 30) // trend jde přes celou historii
  })
})

// =============================================================
describe('status a jistota', () => {
  const c = (balance, error) => wt.classifyBalance(balance, error)

  test('pásmo ±100 kcal je „kolem udržování" včetně hranice', () => {
    assert.deepEqual(c(0, 0), { status: 'maintenance', zone: 'band', confident: false })
    assert.deepEqual(c(100, 0), { status: 'maintenance', zone: 'band', confident: false })
    assert.deepEqual(c(-100, 0), { status: 'maintenance', zone: 'band', confident: false })
    assert.equal(c(100.0000000001, 0).zone, 'band') // prach plovoucí čárky
    assert.deepEqual(c(100.001, 0), { status: 'surplus', zone: 'clear', confident: true })
    assert.deepEqual(c(-100.001, 0), { status: 'deficit', zone: 'clear', confident: true })
    assert.equal(c(50, 500).zone, 'band') // pásmo má přednost před šumem
  })

  test('menší než vlastní chyba → „kolem udržování"; přesně jedna chyba už ne', () => {
    assert.deepEqual(c(-150, 150.001), { status: 'maintenance', zone: 'noise', confident: false })
    assert.deepEqual(c(120, 500), { status: 'maintenance', zone: 'noise', confident: false })
    assert.deepEqual(c(-150, 150), { status: 'deficit', zone: 'leaning', confident: false })
    assert.deepEqual(c(150, 150), { status: 'surplus', zone: 'leaning', confident: false })
  })

  test('jistý status až od dvou chyb, včetně hranice', () => {
    assert.deepEqual(c(-299.999, 150), { status: 'deficit', zone: 'leaning', confident: false })
    assert.deepEqual(c(-300, 150), { status: 'deficit', zone: 'clear', confident: true })
    assert.deepEqual(c(300, 150), { status: 'surplus', zone: 'clear', confident: true })
    assert.deepEqual(c(-500, 100), { status: 'deficit', zone: 'clear', confident: true })
  })

  test('hranice 100 kcal přes celý výpočet (sklon 1/77 kg/den = 100 kcal)', () => {
    // 21 bodů přesně na přímce; plovoucí čárka dá 100.0000000000003.
    const a = analyze(daily(START, 21, (i) => 80 + i / 77), DAY21)
    near(a.balance, 100, 1e-9, 'bilance')
    assert.equal(a.status, 'maintenance')
  })
})

// =============================================================
describe('rozsah kcal pro obrazovku', () => {
  const r = (status, balance, error) => wt.kcalRange(status, balance, error)

  test('deficit a surplus: |bilance| ± chyba, zaokrouhleno na 50', () => {
    assert.deepEqual(r('deficit', -385, 0), { kind: 'about', hi: 400 })
    assert.deepEqual(r('deficit', -451.217, 109.387), { kind: 'range', lo: 350, hi: 550 })
    assert.deepEqual(r('surplus', 231, 8.183), { kind: 'range', lo: 200, hi: 250 })
    assert.deepEqual(r('deficit', -175, 128.8), { kind: 'range', lo: 50, hi: 300 })
    assert.deepEqual(r('deficit', -400, 100), { kind: 'range', lo: 300, hi: 500 }) // příklad ze zadání
  })

  test('dolní mez nula → „up to"; znaménko rozsah nemění', () => {
    assert.deepEqual(r('surplus', 120, 115), { kind: 'upTo', hi: 250 })
    assert.deepEqual(r('deficit', -120, 115), { kind: 'upTo', hi: 250 })
    for (const [b, e] of [
      [385, 40],
      [231, 8.183],
      [175, 128.8],
      [125, 0],
    ]) {
      assert.deepEqual(r('deficit', -b, e), r('surplus', b, e))
    }
  })

  test('kolem udržování: „within ±X", nejméně 50', () => {
    assert.deepEqual(r('maintenance', 0, 0), { kind: 'within', hi: 50 })
    assert.deepEqual(r('maintenance', 10, 5), { kind: 'within', hi: 50 })
    assert.deepEqual(r('maintenance', 60, 30), { kind: 'within', hi: 100 })
    assert.deepEqual(r('maintenance', -80, 140), { kind: 'within', hi: 200 })
  })

  test('dolní mez není nikdy záporná, ani když je chyba větší než bilance', () => {
    assert.deepEqual(r('deficit', -50, 120), { kind: 'upTo', hi: 150 })
    assert.deepEqual(r('surplus', 60, 400), { kind: 'upTo', hi: 450 })
  })
})

// =============================================================
describe('tempo a porovnání s cílem', () => {
  test('normy podle cíle, hranice patří do normy', () => {
    const z = wt.paceZoneFor
    // cut: −1.0 % až −0.25 %
    assert.equal(z('cut', -1.0), 'within')
    assert.equal(z('cut', -1.0001), 'below')
    assert.equal(z('cut', -0.5), 'within')
    assert.equal(z('cut', -0.25), 'within')
    assert.equal(z('cut', -0.2499), 'above')
    assert.equal(z('cut', 0.3), 'above')
    // maintain: −0.25 % až +0.25 %
    assert.equal(z('maintain', -0.2501), 'below')
    assert.equal(z('maintain', -0.25), 'within')
    assert.equal(z('maintain', 0), 'within')
    assert.equal(z('maintain', 0.25), 'within')
    assert.equal(z('maintain', 0.2501), 'above')
    // bulk: +0.1 % až +0.5 %
    assert.equal(z('bulk', 0.0999), 'below')
    assert.equal(z('bulk', 0.1), 'within')
    assert.equal(z('bulk', 0.5), 'within')
    assert.equal(z('bulk', 0.5001), 'above')
    assert.equal(z('bulk', -0.3), 'below')
    // prach plovoucí čárky hranici nepřekročí
    assert.equal(z('cut', -0.25 + 1e-12), 'within')
    assert.equal(z('bulk', 0.1 - 1e-12), 'within')
    // bez cíle
    assert.equal(z(null, -0.5), null)
    assert.equal(z('shred', -0.5), null)
  })

  test('tempo je v % AKTUÁLNÍHO TRENDU váhy za týden', () => {
    // 100 kg, −0.02 kg/den: −0.14 kg za týden z trendu 99.8 kg.
    const a = analyze(daily(START, 21, (i) => 100 - 0.02 * i), DAY21, 'cut')
    near(a.last.trend, 99.7581, 5e-5, 'trend')
    near(a.pacePct, -0.14034, 5e-6, 'tempo')
  })

  test('rychlejší úbytek než 1 % týdně → klidné varování při jakémkoli cíli', () => {
    // 80 kg, −0.15 kg/den ≈ −1.3 % týdně.
    const log = daily(START, 21, (i) => 80 - 0.15 * i)
    for (const goal of ['cut', 'maintain', 'bulk', null]) {
      const a = analyze(log, DAY21, goal)
      assert.equal(a.tooFast, true, String(goal))
      assert.equal(a.hint, 'TOO_FAST', String(goal))
    }
    // Trend po 21 dnech je 78.1859 kg → −1.05 kg za týden je −1.343 %.
    near(analyze(log, DAY21).pacePct, -1.34295, 5e-5, 'tempo')

    assert.equal(wt.isTooFast('deficit', true, -1.0001), true)
    assert.equal(wt.isTooFast('deficit', true, -1.0), false) // přesně 1 % je ještě norma cutu
    assert.equal(wt.isTooFast('deficit', false, -1.5), false) // nejistý deficit nevaruje
    assert.equal(wt.isTooFast('maintenance', false, -1.5), false)
  })

  test('jeden překlep (72 místo 82) varování nespustí', () => {
    const a = analyze(daily(START, 21, (i) => (i === 20 ? 72 : 82)), DAY21, 'cut')
    near(a.balance, -1000, 1e-6, 'bilance')
    near(a.error, 577.35, 0.005, 'chyba')
    near(a.pacePct, -1.1223, 5e-5, 'tempo')
    assert.equal(a.confident, false)
    assert.equal(a.tooFast, false)
    assert.equal(a.hint, 'LEANING_DEFICIT')
  })
})

// =============================================================
describe('nápověda u bilance', () => {
  // [cíl, status, zóna, zóna tempa, příliš rychle] → kód
  const TABLE = [
    [null, 'maintenance', 'noise', null, false, 'NOISY'],
    ['cut', 'maintenance', 'noise', 'above', false, 'NOISY'],
    ['bulk', 'deficit', 'leaning', 'below', false, 'LEANING_DEFICIT'],
    ['cut', 'surplus', 'leaning', 'above', false, 'LEANING_SURPLUS'],
    ['cut', 'deficit', 'clear', 'below', true, 'TOO_FAST'],
    ['bulk', 'deficit', 'clear', 'below', true, 'TOO_FAST'],
    [null, 'deficit', 'clear', null, true, 'TOO_FAST'],
    [null, 'deficit', 'clear', null, false, 'NO_GOAL'],
    [null, 'maintenance', 'band', null, false, 'NO_GOAL'],
    ['cut', 'deficit', 'clear', 'within', false, 'CUT_ON_TRACK'],
    ['cut', 'deficit', 'clear', 'above', false, 'CUT_SLOW'],
    ['cut', 'maintenance', 'band', 'within', false, 'CUT_ON_TRACK_GENTLE'],
    ['cut', 'maintenance', 'band', 'above', false, 'CUT_FLAT'],
    ['cut', 'surplus', 'clear', 'above', false, 'CUT_GAINING'],
    ['maintain', 'maintenance', 'band', 'within', false, 'MAINTAIN_ON_TRACK'],
    ['maintain', 'deficit', 'clear', 'within', false, 'MAINTAIN_SLIGHT_DEFICIT'],
    ['maintain', 'surplus', 'clear', 'within', false, 'MAINTAIN_SLIGHT_SURPLUS'],
    ['maintain', 'deficit', 'clear', 'below', false, 'MAINTAIN_LOSING'],
    ['maintain', 'maintenance', 'band', 'below', false, 'MAINTAIN_LOSING'],
    ['maintain', 'surplus', 'clear', 'above', false, 'MAINTAIN_GAINING'],
    ['maintain', 'maintenance', 'band', 'above', false, 'MAINTAIN_GAINING'],
    ['bulk', 'surplus', 'clear', 'within', false, 'BULK_ON_TRACK'],
    ['bulk', 'surplus', 'clear', 'below', false, 'BULK_SLOW'],
    ['bulk', 'surplus', 'clear', 'above', false, 'BULK_FAST'],
    ['bulk', 'maintenance', 'band', 'within', false, 'BULK_ON_TRACK_GENTLE'],
    ['bulk', 'maintenance', 'band', 'below', false, 'BULK_FLAT'],
    ['bulk', 'deficit', 'clear', 'below', false, 'BULK_LOSING'],
  ]

  test('tabulka ze skillu, řádek po řádku', () => {
    for (const [goal, status, zone, paceZone, tooFast, code] of TABLE) {
      assert.equal(wt.hintCodeFor({ goal, status, zone, paceZone, tooFast }), code, JSON.stringify([goal, status, zone, paceZone, tooFast]))
    }
  })

  test('každý kód jde vyvolat a žádná kombinace nevrátí nic neznámého', () => {
    assert.deepEqual([...new Set(TABLE.map((row) => row[5]))].sort(), [...wt.HINT_CODES].sort())
    for (const goal of ['cut', 'maintain', 'bulk', null, 'shred'])
      for (const status of ['deficit', 'surplus', 'maintenance'])
        for (const zone of ['band', 'noise', 'leaning', 'clear'])
          for (const paceZone of ['below', 'within', 'above', null])
            for (const tooFast of [true, false]) {
              assert.ok(wt.HINT_CODES.includes(wt.hintCodeFor({ goal, status, zone, paceZone, tooFast })))
            }
  })

  test('skutečná data → správná nápověda', () => {
    const hint = (weightAt, goal) => analyze(daily(START, 21, weightAt), DAY21, goal).hint
    // cut
    assert.equal(hint((i) => 85 - 0.05 * i, 'cut'), 'CUT_ON_TRACK') // −385 kcal, −0.41 %
    assert.equal(hint((i) => 100 - 0.02 * i, 'cut'), 'CUT_SLOW') // −154 kcal, −0.14 %
    assert.equal(hint(() => 82, 'cut'), 'CUT_FLAT')
    assert.equal(hint((i) => 70 + 0.03 * i, 'cut'), 'CUT_GAINING')
    assert.equal(hint((i) => 33 - 0.012 * i, 'cut'), 'CUT_ON_TRACK_GENTLE') // −92 kcal, ale −0.26 % váhy
    // maintain
    assert.equal(hint(() => 82, 'maintain'), 'MAINTAIN_ON_TRACK')
    assert.equal(hint((i) => 100 - 0.02 * i, 'maintain'), 'MAINTAIN_SLIGHT_DEFICIT')
    assert.equal(hint((i) => 100 + 0.02 * i, 'maintain'), 'MAINTAIN_SLIGHT_SURPLUS')
    assert.equal(hint((i) => 85 - 0.05 * i, 'maintain'), 'MAINTAIN_LOSING')
    assert.equal(hint((i) => 70 + 0.03 * i, 'maintain'), 'MAINTAIN_GAINING')
    // bulk
    assert.equal(hint((i) => 70 + 0.03 * i, 'bulk'), 'BULK_ON_TRACK') // +231 kcal, +0.30 %
    assert.equal(hint((i) => 120 + 0.015 * i, 'bulk'), 'BULK_SLOW') // +116 kcal, jen +0.09 %
    assert.equal(hint((i) => 70 + 0.08 * i, 'bulk'), 'BULK_FAST') // +0.78 %
    assert.equal(hint((i) => 60 + 0.012 * i, 'bulk'), 'BULK_ON_TRACK_GENTLE') // +92 kcal, +0.14 %
    assert.equal(hint(() => 82, 'bulk'), 'BULK_FLAT') // „cíl nabrat, ale váha stojí"
    assert.equal(hint((i) => 85 - 0.05 * i, 'bulk'), 'BULK_LOSING')
    // bez cíle
    assert.equal(hint((i) => 85 - 0.05 * i, null), 'NO_GOAL')
  })

  test('změna cíle mění jen porovnání, ne výpočet', () => {
    const log = daily(START, 21, (i) => 85 - 0.05 * i)
    const base = analyze(log, DAY21, null)
    for (const goal of ['cut', 'maintain', 'bulk']) {
      const a = analyze(log, DAY21, goal)
      assert.deepEqual({ ...a, hint: null, paceZone: null }, { ...base, hint: null, paceZone: null }, goal)
    }
  })
})

// =============================================================
describe('stavy obrazovky', () => {
  test('prázdný log a log jen s neplatnými záznamy', () => {
    const empty = analyze([], '2026-12-22', 'cut')
    assert.equal(empty.state, 'empty')
    assert.equal(empty.last, null)
    assert.equal(empty.needed, 15)
    assert.equal(empty.status, null)

    const onlyInvalid = analyze([{ date: '2026-12-12', weight: 5 }], '2026-12-22')
    assert.equal(onlyInvalid.state, 'empty')
    assert.equal(onlyInvalid.invalid.length, 1)
  })

  test('poslední záznam starší než 7 dní → prosba o zvážení místo statusu', () => {
    const log = daily(START, 21, (i) => 85 - 0.05 * i) // poslední 2026-12-21
    assert.equal(analyze(log, '2026-12-28').state, 'ready') // 7 dní: ještě ne
    assert.equal(analyze(log, '2026-12-28').daysSinceLast, 7)

    const stale = analyze(log, '2026-12-29', 'cut') // 8 dní
    assert.equal(stale.state, 'stale')
    assert.equal(stale.daysSinceLast, 8)
    for (const k of ['balance', 'status', 'range', 'hint', 'needed']) assert.equal(stale[k], null, k)
    assert.equal(stale.series.length, 21) // graf a historie zůstávají
  })

  test('stará data mají přednost před „málo dat"', () => {
    const a = analyze([{ date: '2026-11-20', weight: 80 }], '2026-12-22')
    assert.equal(a.state, 'stale')
    assert.equal(a.daysSinceLast, 32)
  })

  test('po pauze: nový záznam znovu ukotví okno', () => {
    const before = daily(START, 21, (i) => 85 - 0.05 * i) // do 2026-12-21
    // Vážení po deseti dnech pauzy: v okně zbývá 11 starších záznamů + nový.
    const back = [...before, { date: '2026-12-31', weight: 83.5 }]
    const a = analyze(back, '2026-12-31')
    assert.equal(a.state, 'ready')
    assert.deepEqual(a.window, { entries: 12, spanDays: 20 })
    // Po čtyřech týdnech pauzy je v okně jen nový záznam.
    const longBreak = [...before, { date: '2027-01-18', weight: 83 }]
    const b = analyze(longBreak, '2027-01-18')
    assert.equal(b.state, 'collecting')
    assert.deepEqual(b.window, { entries: 1, spanDays: 0 })
    assert.equal(b.needed, 14)
  })

  test('neplatný dnešek je chyba volajícího', () => {
    assert.throws(() => wt.analyzeWeight([], { today: 'dnes' }), TypeError)
    assert.throws(() => wt.analyzeWeight([]), TypeError)
  })
})

// =============================================================
describe('postup sběru dat', () => {
  test('počítá se skutečnou podmínkou, ne „10 − počet"', () => {
    assert.equal(analyze([], '2026-12-01').needed, 15)
    assert.equal(analyze(daily(START, 1, () => 80), START).needed, 14)
    assert.equal(analyze(daily(START, 9, () => 80), keyPlus(START, 8)).needed, 6) // 9 dní po sobě: chybí rozpětí
    assert.equal(analyze(daily(START, 14, () => 80), keyPlus(START, 13)).needed, 1)
    // 9 záznamů za 20 dní: jedno vážení nestačí — nejstarší záznam mezitím z okna vypadne.
    const nineOver20 = onDays(START, [0, 2, 5, 7, 10, 12, 15, 17, 20], () => 80)
    assert.equal(analyze(nineOver20, DAY21).needed, 2)
  })

  test('po tolika denních váženích je dat opravdu dost, o jedno dřív ještě ne', () => {
    const cases = [
      [[], START],
      [daily(START, 1, () => 80), START],
      [daily(START, 9, () => 80), keyPlus(START, 8)],
      [onDays(START, [0, 2, 5, 7, 10, 12, 15, 17, 20], () => 80), DAY21],
      [onDays(START, [0, 3, 6, 9, 12], () => 80), keyPlus(START, 14)], // poslední záznam předevčírem
      [daily(START, 5, () => 80), keyPlus(START, 4)],
    ]
    for (const [log, today] of cases) {
      const a = analyze(log, today)
      const lastKey = log.length ? log[log.length - 1].date : null
      // První budoucí vážení: dnes, nebo den po posledním záznamu, když už dnešek je.
      const first = lastKey && lastKey >= today ? keyPlus(lastKey, 1) : today
      const extra = (count) => range(count).map((i) => ({ date: keyPlus(first, i), weight: 80 }))
      const done = [...log, ...extra(a.needed)]
      assert.equal(analyze(done, done[done.length - 1].date).state, 'ready', `po ${a.needed} váženích`)
      if (a.needed > 1) {
        const almost = [...log, ...extra(a.needed - 1)]
        assert.equal(analyze(almost, almost[almost.length - 1].date).state, 'collecting', `po ${a.needed - 1} váženích`)
      }
    }
  })
})

// =============================================================
describe('skill weight-trend a kód se nerozešly', () => {
  const skill = readFileSync(new URL('../.claude/skills/weight-trend/SKILL.md', import.meta.url), 'utf8')
  const sections = skill.split(/^##+ /m)

  test('tabulka konstant ve skillu = konstanty v kódu', () => {
    const section = sections.find((s) => s.startsWith('Konstanty'))
    assert.ok(section, 'oddíl „Konstanty" ve skillu chybí')
    const fromSkill = new Map()
    for (const line of section.split('\n')) {
      const m = /^\| `([A-Z][A-Z0-9_]*)` \| ([^|]+) \|/.exec(line)
      if (m) fromSkill.set(m[1], Number(m[2].trim()))
    }
    const fromCode = new Map(Object.entries(wt).filter(([name, value]) => /^[A-Z][A-Z0-9_]*$/.test(name) && typeof value === 'number'))
    assert.ok(fromCode.size >= 20, 'konstanty se z kódu nenačetly')
    assert.deepEqual([...fromSkill.keys()].sort(), [...fromCode.keys()].sort(), 'seznam konstant se liší')
    for (const [name, value] of fromCode) assert.equal(fromSkill.get(name), value, name)
  })

  test('normy cílů jsou složené z konstant', () => {
    assert.deepEqual(wt.GOAL_RANGES, {
      cut: [-1.0, -0.25],
      maintain: [-0.25, 0.25],
      bulk: [0.1, 0.5],
    })
  })

  test('kódy nápověd ve skillu = kódy v kódu', () => {
    const section = sections.find((s) => s.startsWith('9. Nápověda'))
    assert.ok(section, 'oddíl „9. Nápověda" ve skillu chybí')
    const fromSkill = new Set([...section.matchAll(/`([A-Z][A-Z_]*)`/g)].map((m) => m[1]))
    assert.deepEqual([...fromSkill].sort(), [...wt.HINT_CODES].sort())
    assert.equal(new Set(wt.HINT_CODES).size, wt.HINT_CODES.length)
  })
})

// =============================================================
// Vlastnosti, které musí platit pro JAKÁKOLI data — ne jen pro vzorové
// příklady. Hlídají hlavně dělení nulou a odmocninu ze záporného čísla.
describe('žádné NaN a žádný nesmyslný rozsah', () => {
  // Projde všechna čísla ve výsledku rozboru (i vnořená) a ověří, že jsou konečná.
  function assertAllFinite(value, path = 'výsledek') {
    if (typeof value === 'number') assert.ok(Number.isFinite(value), `${path} = ${value}`)
    else if (Array.isArray(value)) value.forEach((v, i) => assertAllFinite(v, `${path}[${i}]`))
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) assertAllFinite(v, `${path}.${k}`)
  }
  const assertNoNegativeZero = (a) => {
    for (const k of ['slope', 'balance', 'pacePct', 'error']) assert.ok(!Object.is(a[k], -0), `${k} je záporná nula`)
  }

  test('ideální přímka (nulová rezidua): chyba je prakticky 0, status jistý a nikde NaN', () => {
    // Váhy, které jdou v plovoucí čárce uložit přesně (násobky 1/8). Rezidua
    // jsou pak nula až na zaokrouhlení průměru (řád 1e-14) — přesně tam
    // zkrácený vzorec dává záporný součet čtverců a z něj NaN.
    let checked = 0
    for (const slope of [-0.5, -0.25, -0.125, 0, 0.125, 0.25, 0.5]) {
      for (const start of [40, 64.5, 80, 128.25, 250]) {
        for (const offsets of [range(21), range(21).filter((i) => i % 2 === 0), [0, 1, 2, 3, 4, 5, 6, 7, 8, 20], range(15)]) {
          const log = onDays(START, offsets, (o) => start + slope * o)
          const today = keyPlus(START, offsets[offsets.length - 1])
          const r = wt.linearRegression(wt.prepareEntries(log, today).valid)
          assert.ok(Number.isFinite(r.se) && r.se >= 0 && r.se < 1e-9, `sklon ${slope}, start ${start}: chyba ${r.se}`)
          for (const goal of [null, 'cut', 'maintain', 'bulk']) {
            const a = analyze(log, today, goal)
            assert.equal(a.state, 'ready')
            assertAllFinite(a)
            assertNoNegativeZero(a)
            assert.ok(a.error >= 0 && a.error < 1e-6, `chyba ${a.error}`)
            near(a.balance, slope * 7700, 1e-6, 'bilance')
            assert.equal(a.status, slope === 0 ? 'maintenance' : slope < 0 ? 'deficit' : 'surplus')
            assert.equal(a.confident, slope !== 0, 'při nulové chybě je každý status mimo pásmo jistý')
            if (slope === 0) assert.deepEqual(a.range, { kind: 'within', hi: 50 })
            else if (Math.abs(slope) === 0.5) assert.deepEqual(a.range, { kind: 'about', hi: 3850 })
            else {
              // Bilance přesně na půlce kroku (962.5, 1925): meze se smí rozejít
              // nejvýš o jeden krok, nikdy víc a nikdy obráceně.
              assert.ok(a.range.kind === 'about' || (a.range.kind === 'range' && a.range.hi - a.range.lo === 50), JSON.stringify(a.range))
              near(a.range.hi, Math.abs(slope) * 7700, 50, 'horní mez')
            }
            assert.ok(wt.HINT_CODES.includes(a.hint), `nápověda ${a.hint}`)
            checked++
          }
        }
      }
    }
    assert.equal(checked, 560)
  })

  test('náhodná data všech tvarů: rozbor nikdy nevrátí NaN, nekonečno ani zápornou chybu', () => {
    const rnd = mulberry32(20261223)
    let ready = 0
    for (let run = 0; run < 1500; run++) {
      const count = 1 + Math.floor(rnd() * 40)
      const base = 30 + rnd() * 270
      const drift = (rnd() - 0.5) * 0.4
      const noise = rnd() * 3
      const offsets = range(60).filter(() => rnd() < count / 60)
      const log = onDays(START, offsets, (o) => Math.min(300, Math.max(30, round1(base + drift * o + (rnd() - 0.5) * noise))))
      const today = keyPlus(START, 60 + Math.floor(rnd() * 12) - 2)
      const a = analyze(log, today, [null, 'cut', 'maintain', 'bulk'][run % 4])
      assertAllFinite(a)
      if (a.state !== 'ready') {
        assert.equal(a.status, null)
        assert.equal(a.range, null)
        assert.equal(a.hint, null)
        continue
      }
      ready++
      assertNoNegativeZero(a)
      assert.ok(a.error >= 0, `chyba ${a.error}`)
      assert.ok(wt.HINT_CODES.includes(a.hint))
    }
    assert.ok(ready > 100, `stavu „ready" dosáhlo jen ${ready} běhů`)
  })

  test('rozsah kcal: meze jsou násobky 50, dolní nikdy nad horní ani pod nulou', () => {
    let checked = 0
    for (let abs = 0; abs <= 3000; abs += 7) {
      for (const error of [0, 0.4, 3, 24.9, 25, 25.1, 49, 60, 99, 100, 101, 180, 400, 1200, 5000]) {
        for (const sign of [-1, 1]) {
          const balance = sign * abs
          const { status } = wt.classifyBalance(balance, error)
          const r = wt.kcalRange(status, balance, error)
          const label = `bilance ${balance} ± ${error} → ${JSON.stringify(r)}`
          assert.ok(Number.isInteger(r.hi) && r.hi % 50 === 0 && r.hi >= 50, label)
          if (status === 'maintenance') {
            assert.equal(r.kind, 'within', label)
            assert.equal(r.lo, undefined, label)
          } else if (r.kind === 'range') {
            assert.ok(Number.isInteger(r.lo) && r.lo % 50 === 0, label)
            assert.ok(r.lo > 0 && r.lo < r.hi, `záporná nebo nulová šířka: ${label}`)
          } else {
            assert.ok(r.kind === 'about' || r.kind === 'upTo', label)
            assert.equal(r.lo, undefined, label)
            // „about X" jen u statusu mimo pásmo → X je aspoň 100
            if (r.kind === 'about') assert.ok(r.hi >= 100, label)
          }
          // horní mez pokrývá odhad i s chybou (na 25 kcal přesně kvůli zaokrouhlení)
          assert.ok(r.hi + 25 >= abs + error || r.hi === 50, label)
          checked++
        }
      }
    }
    assert.ok(checked > 12000)
  })

  test('status a rozsah si neodporují: „kolem udržování" nikdy nemá rozsah deficitu', () => {
    for (const [balance, error, status, kind] of [
      [-100, 0, 'maintenance', 'within'],
      [-100.5, 0, 'deficit', 'about'],
      [-101, 30, 'deficit', 'range'],
      [-130, 129, 'deficit', 'upTo'],
      [-130, 131, 'maintenance', 'within'],
      [2000, 5000, 'maintenance', 'within'],
      [2000, 900, 'surplus', 'range'],
    ]) {
      const c = wt.classifyBalance(balance, error)
      assert.equal(c.status, status, `${balance} ± ${error}`)
      assert.equal(wt.kcalRange(c.status, balance, error).kind, kind, `${balance} ± ${error}`)
    }
  })
})

describe('okrajové případy obrazovky', () => {
  test('záznam starý přesně 7 dní ještě ukazuje stav, 8 dní už prosí o zvážení', () => {
    const log = daily(START, 21, (i) => 85 - 0.05 * i)
    assert.equal(analyze(log, keyPlus(DAY21, 7)).state, 'ready')
    assert.equal(analyze(log, keyPlus(DAY21, 7)).daysSinceLast, 7)
    const stale = analyze(log, keyPlus(DAY21, 8))
    assert.equal(stale.state, 'stale')
    assert.equal(stale.status, null)
    assert.equal(stale.range, null)
  })

  test('jediný záznam a dva záznamy: sběr dat, žádný závěr z rozdílu dvou dnů', () => {
    const one = analyze([{ date: DAY21, weight: 82.4 }], DAY21, 'cut')
    assert.equal(one.state, 'collecting')
    assert.equal(one.series.length, 1)
    assert.equal(one.last.trend, 82.4)
    const two = analyze([{ date: keyPlus(DAY21, -1), weight: 84 }, { date: DAY21, weight: 82 }], DAY21, 'cut')
    assert.equal(two.state, 'collecting')
    for (const k of ['slope', 'balance', 'status', 'range', 'hint', 'pacePct']) assert.equal(two[k], null, k)
    assert.equal(two.tooFast, false, 'pokles o 2 kg za den není „příliš rychlé hubnutí"')
  })

  test('999 záznamů: výpočet doběhne, řada je úplná a okno má jen posledních 21 dní', () => {
    const log = daily('2024-03-28', 999, (i) => round1(120 - 0.03 * i + (i % 5) * 0.1))
    const today = keyPlus('2024-03-28', 998)
    const a = analyze(log, today, 'cut')
    assert.equal(a.series.length, 999)
    assert.equal(a.window.entries, 21)
    assert.equal(a.state, 'ready')
    assert.equal(a.status, 'deficit')
  })

  test('historie se po otevření ukazuje po dvou týdnech', () => {
    assert.equal(wt.HISTORY_PAGE_SIZE, 14)
  })
})
