// =============================================================
//  TRACKER VÁHY — výpočet. Čisté funkce: žádný React, žádné úložiště,
//  žádné hodiny (dnešek přichází jako parametr) a žádné logování.
//
//  Vzorce, prahy a okrajové případy popisuje skill
//  .claude/skills/weight-trend/SKILL.md — to je jediný zdroj pravdy.
//  Číslo se mění nejdřív tam, potom tady a v testech; test „konstanty
//  sedí se skillem" (tests/weightTrend.test.js) hlídá, že se nerozešly.
//
//  Váha jednoho dne skáče kvůli vodě, soli a jídlu. Nikde tady se proto
//  nedělá závěr z rozdílu dvou dnů — jen z trendu a ze sklonu za týdny.
// =============================================================

// ---------- KONSTANTY — všechna čísla trackeru na jednom místě ----------
// Vstup
export const MIN_WEIGHT_KG = 30 // nejnižší váha, kterou vstup přijme a výpočet použije
export const MAX_WEIGHT_KG = 300 // nejvyšší taková váha
export const MAX_WEIGHT_DECIMALS = 2 // desetinná místa na vstupu
// Trend (čára v grafu)
export const TREND_ALPHA = 0.1 // váha nového měření v trendu za jeden den
// Sklon → bilance
export const SLOPE_WINDOW_DAYS = 21 // okno pro sklon, včetně dne posledního záznamu
export const KCAL_PER_KG = 7700 // přepočet kg tělesné hmoty na kcal
export const KCAL_ROUND_STEP = 50 // zaokrouhlení rozsahu na obrazovce
// Kdy je dat dost
export const MIN_ENTRIES_IN_WINDOW = 10 // minimum záznamů v okně
export const MIN_SPAN_DAYS = 14 // minimum dní mezi prvním a posledním záznamem okna
// Status
export const MAINTENANCE_BAND_KCAL = 100 // pásmo „kolem udržování"
export const STATUS_ERROR_MULTIPLIER = 1 // pod tímhle násobkem chyby je to „kolem udržování"
export const CONFIDENT_ERROR_MULTIPLIER = 2 // od tohohle násobku chyby je status jistý
export const STALE_AFTER_DAYS = 7 // po kolika dnech bez záznamu se místo statusu prosí o zvážení
// Porovnání s cílem — % aktuálního trendu váhy za týden
export const DAYS_PER_WEEK = 7
export const CUT_MIN_PCT_PER_WEEK = -1.0
export const CUT_MAX_PCT_PER_WEEK = -0.25
export const MAINTAIN_MIN_PCT_PER_WEEK = -0.25
export const MAINTAIN_MAX_PCT_PER_WEEK = 0.25
export const BULK_MIN_PCT_PER_WEEK = 0.1
export const BULK_MAX_PCT_PER_WEEK = 0.5
export const TOO_FAST_LOSS_PCT_PER_WEEK = -1.0 // rychlejší úbytek = klidné varování
// Pojistky
export const FUTURE_TOLERANCE_DAYS = 1 // záznam smí být o den „napřed" (změna časového pásma)
export const BOUNDARY_EPSILON = 1e-9 // tolerance plovoucí čárky na hranicích
// Obrazovka (není matematika, ale čísla mají být pohromadě)
export const CHART_PERIOD_1M_DAYS = 30
export const CHART_PERIOD_3M_DAYS = 90
export const CHART_PERIOD_1Y_DAYS = 365
export const HISTORY_PAGE_SIZE = 30 // kolik záznamů historie se ukáže najednou
export const WEIGHT_STEP_KG = 0.1 // o kolik mění váhu tlačítka − a + u vstupu

// Normy tempa podle cíle [od, do], obě hranice patří do normy.
export const GOAL_RANGES = {
  cut: [CUT_MIN_PCT_PER_WEEK, CUT_MAX_PCT_PER_WEEK],
  maintain: [MAINTAIN_MIN_PCT_PER_WEEK, MAINTAIN_MAX_PCT_PER_WEEK],
  bulk: [BULK_MIN_PCT_PER_WEEK, BULK_MAX_PCT_PER_WEEK],
}

// Kódy nápověd. Texty k nim jsou v weightTexts.js; test hlídá, že má
// každý kód text a že tu žádný nechybí.
export const HINT_CODES = [
  'NOISY',
  'LEANING_DEFICIT',
  'LEANING_SURPLUS',
  'TOO_FAST',
  'NO_GOAL',
  'CUT_ON_TRACK',
  'CUT_SLOW',
  'CUT_ON_TRACK_GENTLE',
  'CUT_FLAT',
  'CUT_GAINING',
  'MAINTAIN_ON_TRACK',
  'MAINTAIN_SLIGHT_DEFICIT',
  'MAINTAIN_SLIGHT_SURPLUS',
  'MAINTAIN_LOSING',
  'MAINTAIN_GAINING',
  'BULK_ON_TRACK',
  'BULK_SLOW',
  'BULK_FAST',
  'BULK_ON_TRACK_GENTLE',
  'BULK_FLAT',
  'BULK_LOSING',
]

const MS_PER_DAY = 86400000

// =============================================================
//  DNY
//  Den je text 'YYYY-MM-DD' podle místního času telefonu. Počítá se
//  s „číslem dne" (počet dní od 1. 1. 1970 v UTC), takže den s 23 nebo
//  25 hodinami (letní čas) ani změna pásma rozdíl dnů nezmění.
//  POZOR: new Date('YYYY-MM-DD') se tu nepoužívá — čte se jako UTC
//  půlnoc a západně od Greenwiche ukáže předchozí den.
// =============================================================
const DAY_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

// Klíč dne z okamžiku, podle místních hodin telefonu.
export function dayKeyFromDate(date) {
  const y = String(date.getFullYear()).padStart(4, '0')
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// Číslo dne, nebo null, když text není skutečné kalendářní datum.
// Kontrola převodem tam a zpět odmítne i '2026-02-30' — Date by z něj
// potichu udělal 2. března.
export function dayNumber(key) {
  const m = typeof key === 'string' ? DAY_KEY_RE.exec(key) : null
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  const ms = Date.UTC(y, mo - 1, d)
  const back = new Date(ms)
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null
  return ms / MS_PER_DAY
}

// Klíč dne z čísla dne (tady je toISOString správně — jsme v UTC dnech).
export function dayKeyFromNumber(day) {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10)
}

// =============================================================
//  VSTUP
// =============================================================
const WEIGHT_INPUT_RE = new RegExp(`^\\d+(?:[.,]\\d{0,${MAX_WEIGHT_DECIMALS}})?$`)

export function isValidWeight(weight) {
  return typeof weight === 'number' && Number.isFinite(weight) && weight >= MIN_WEIGHT_KG && weight <= MAX_WEIGHT_KG
}

// Text z pole → váha v kg. Bere čárku i tečku.
// Number() se na text nepouští přímo: přijal by i '1e2', '0x50' nebo ' '.
// Vrací { ok: true, value } nebo { ok: false, reason: 'empty' | 'format' | 'range' }.
// toKg převádí číslo z jednotky uživatele (libry), rozsah se hlídá v kilech.
export function parseWeightInput(text, toKg = (n) => n) {
  const s = String(text ?? '').trim()
  if (s === '') return { ok: false, reason: 'empty' }
  if (!WEIGHT_INPUT_RE.test(s)) return { ok: false, reason: 'format' }
  const value = toKg(Number(s.replace(',', '.')))
  if (!isValidWeight(value)) return { ok: false, reason: 'range' }
  return { ok: true, value }
}

// =============================================================
//  ZÁZNAMY
// =============================================================
// Rozdělí log na platné a neplatné záznamy.
// Platné jdou do trendu, sklonu, grafu i předvyplnění. Neplatné v historii
// zůstávají (s důvodem), aby je člověk viděl a mohl opravit nebo smazat —
// starý formulář v Stats přijal jakoukoli kladnou váhu, takže v datech
// uživatelů můžou být. Jediný takový záznam by jinak rozhodil sklon i osu.
//   reason: 'date'   — text není kalendářní datum
//           'range'  — váha mimo MIN_WEIGHT_KG–MAX_WEIGHT_KG
//           'future' — den je dál než zítra
export function prepareEntries(log, today) {
  const todayDay = dayNumber(today)
  const byDay = new Map()
  const invalid = []
  for (const raw of Array.isArray(log) ? log : []) {
    const date = raw?.date
    // Číslo jako text (sloupec numeric na serveru) se bere; prázdný text ne.
    const weight = typeof raw?.weight === 'string' && raw.weight.trim() !== '' ? Number(raw.weight) : raw?.weight
    const day = dayNumber(date)
    let reason = null
    if (day === null) reason = 'date'
    else if (!isValidWeight(weight)) reason = 'range'
    else if (todayDay !== null && day > todayDay + FUTURE_TOLERANCE_DAYS) reason = 'future'
    if (reason) invalid.push({ date, weight: raw?.weight, reason })
    // Jeden den = jeden záznam. Úložiště to drží samo; kdyby ne, platí poslední.
    else byDay.set(day, { date, day, weight })
  }
  const valid = [...byDay.values()].sort((a, b) => a.day - b.day)
  return { valid, invalid }
}

// =============================================================
//  TREND — čára v grafu
// =============================================================
// Exponenciální vyhlazení přes celou platnou historii.
// Při mezeře d dní je koeficient 1 − (1 − TREND_ALPHA)^d: jedno měření po
// pěti dnech posune trend stejně jako pět denních kroků se stejnou vahou.
export function trendSeries(valid) {
  const out = []
  let prev = null
  for (const e of valid) {
    let trend = e.weight
    if (prev) {
      const alpha = 1 - Math.pow(1 - TREND_ALPHA, e.day - prev.day)
      trend = prev.trend + alpha * (e.weight - prev.trend)
    }
    prev = { date: e.date, day: e.day, weight: e.weight, trend }
    out.push(prev)
  }
  return out
}

// =============================================================
//  SKLON — rychlost změny váhy
// =============================================================
// Záznamy okna: posledních SLOPE_WINDOW_DAYS dní počítáno od POSLEDNÍHO
// záznamu, ne ode dneška. S kotvou na dnešku by týdenní pauza zkrátila
// rozpětí pod minimum a místo „zvaž se" by obrazovka hlásila „málo dat".
export function slopeWindow(valid) {
  if (!valid.length) return []
  const lastDay = valid[valid.length - 1].day
  return valid.filter((e) => lastDay - e.day <= SLOPE_WINDOW_DAYS - 1)
}

// Počet záznamů a rozpětí dní v okně.
export function windowStats(windowEntries) {
  const n = windowEntries.length
  return { entries: n, spanDays: n ? windowEntries[n - 1].day - windowEntries[0].day : 0 }
}

export function isEnoughData(stats) {
  return stats.entries >= MIN_ENTRIES_IN_WINDOW && stats.spanDays >= MIN_SPAN_DAYS
}

// Lineární regrese (nejmenší čtverce) přes původní váhy. Na ose X jsou
// čísla dnů, ne pořadí záznamů — mezera v datech tak sklon nezkreslí.
// Vyhlazený trend se sem nedosazuje, zpožďuje se za skutečností.
// Vrací { slope (kg/den), se (směrodatná chyba sklonu), n }, nebo null,
// když sklon spočítat nejde (méně než 3 body nebo všechny v jeden den).
export function linearRegression(points) {
  const n = points.length
  if (n < 3) return null
  let sumX = 0
  let sumY = 0
  for (const p of points) {
    sumX += p.day
    sumY += p.weight
  }
  const meanX = sumX / n
  const meanY = sumY / n
  let sxx = 0
  let sxy = 0
  for (const p of points) {
    const dx = p.day - meanX
    sxx += dx * dx
    sxy += dx * (p.weight - meanY)
  }
  if (!(sxx > 0)) return null
  const slope = sxy / sxx
  // Součet čtverců přímo z reziduí. Zkrácený vzorec (Syy − sklon × Sxy)
  // dá na ideální přímce drobné záporné číslo a odmocnina z něj NaN.
  let sse = 0
  for (const p of points) {
    const residual = p.weight - meanY - slope * (p.day - meanX)
    sse += residual * residual
  }
  const se = Math.sqrt(sse / (n - 2) / sxx)
  return { slope, se, n }
}

// =============================================================
//  STATUS, ROZSAH, POROVNÁNÍ S CÍLEM
// =============================================================
// balance, error v kcal/den. Porovnává se násobením, ne poměrem — chyba
// může být přesně 0 (ideální přímka, konstantní váha).
// Tolerance BOUNDARY_EPSILON jde vždy ve prospěch strany, které hranice
// patří: 100 kcal je ještě „kolem udržování", přesně jedna (dvě) chyby
// už je status (jistý status).
//   status: 'maintenance' | 'deficit' | 'surplus'  — přesně podle zadání
//   zone:   'band'    — bilance v pásmu ±MAINTENANCE_BAND_KCAL
//           'noise'   — menší než vlastní chyba
//           'leaning' — 1× až 2× chyba: status platí, ale není jistý
//           'clear'   — aspoň 2× chyba: jistý status
export function classifyBalance(balance, error) {
  const abs = Math.abs(balance)
  const direction = balance < 0 ? 'deficit' : 'surplus'
  if (abs <= MAINTENANCE_BAND_KCAL + BOUNDARY_EPSILON) {
    return { status: 'maintenance', zone: 'band', confident: false }
  }
  if (abs + BOUNDARY_EPSILON < STATUS_ERROR_MULTIPLIER * error) {
    return { status: 'maintenance', zone: 'noise', confident: false }
  }
  if (abs + BOUNDARY_EPSILON < CONFIDENT_ERROR_MULTIPLIER * error) {
    return { status: direction, zone: 'leaning', confident: false }
  }
  return { status: direction, zone: 'clear', confident: true }
}

// Zaokrouhlení na KCAL_ROUND_STEP. Jen pro nezáporná čísla — Math.round
// zaokrouhluje záporné poloviny jinak než kladné (−25 → −0, 25 → 50).
function roundKcal(value) {
  return Math.round(value / KCAL_ROUND_STEP) * KCAL_ROUND_STEP
}

// Rozsah kcal/den pro obrazovku.
//   { kind: 'about', hi }      — „about 400"       (obě meze vyšly stejně)
//   { kind: 'upTo', hi }       — „up to 250"       (dolní mez je 0)
//   { kind: 'range', lo, hi }  — „about 300–500"
//   { kind: 'within', hi }     — „within ±100"     (kolem udržování)
export function kcalRange(status, balance, error) {
  const abs = Math.abs(balance)
  if (status === 'maintenance') {
    return { kind: 'within', hi: Math.max(KCAL_ROUND_STEP, roundKcal(abs + error)) }
  }
  const lo = roundKcal(Math.max(0, abs - error))
  const hi = roundKcal(abs + error)
  if (lo === hi) return { kind: 'about', hi }
  if (lo === 0) return { kind: 'upTo', hi }
  return { kind: 'range', lo, hi }
}

// Kde leží tempo (% váhy za týden) vůči normě cíle.
// 'below' = pod spodní hranicí, 'within' = v normě, 'above' = nad horní.
// Bez cíle null.
export function paceZoneFor(goal, pacePct) {
  const range = GOAL_RANGES[goal]
  if (!range) return null
  if (pacePct < range[0] - BOUNDARY_EPSILON) return 'below'
  if (pacePct > range[1] + BOUNDARY_EPSILON) return 'above'
  return 'within'
}

// Úbytek rychlejší než 1 % váhy týdně. Jen u jistého deficitu: jeden
// překlep (72 místo 82) umí udělat −1 % sám a varování by pak strašilo zbytečně.
export function isTooFast(status, confident, pacePct) {
  return status === 'deficit' && confident && pacePct < TOO_FAST_LOSS_PCT_PER_WEEK - BOUNDARY_EPSILON
}

// Kód nápovědy u bilance. Pořadí podmínek je pořadí ze skillu.
// Jestli tempo sedí k cíli, určuje zóna tempa; slova (deficit / surplus /
// drží se) určuje status. Status je v kcal a normy v % váhy, takže se
// u lehkých a těžkých lidí rozcházejí — proto kódy *_GENTLE a BULK_SLOW.
export function hintCodeFor({ zone, status, goal, paceZone, tooFast }) {
  if (zone === 'noise') return 'NOISY'
  if (zone === 'leaning') return status === 'deficit' ? 'LEANING_DEFICIT' : 'LEANING_SURPLUS'
  if (tooFast) return 'TOO_FAST'
  if (goal === 'cut') {
    if (status === 'deficit') return paceZone === 'above' ? 'CUT_SLOW' : 'CUT_ON_TRACK'
    if (status === 'maintenance') return paceZone === 'within' ? 'CUT_ON_TRACK_GENTLE' : 'CUT_FLAT'
    return 'CUT_GAINING'
  }
  if (goal === 'maintain') {
    if (paceZone === 'below') return 'MAINTAIN_LOSING'
    if (paceZone === 'above') return 'MAINTAIN_GAINING'
    if (status === 'deficit') return 'MAINTAIN_SLIGHT_DEFICIT'
    if (status === 'surplus') return 'MAINTAIN_SLIGHT_SURPLUS'
    return 'MAINTAIN_ON_TRACK'
  }
  if (goal === 'bulk') {
    if (status === 'surplus') {
      if (paceZone === 'below') return 'BULK_SLOW'
      return paceZone === 'above' ? 'BULK_FAST' : 'BULK_ON_TRACK'
    }
    if (status === 'maintenance') return paceZone === 'within' ? 'BULK_ON_TRACK_GENTLE' : 'BULK_FLAT'
    return 'BULK_LOSING'
  }
  return 'NO_GOAL'
}

// =============================================================
//  POSTUP SBĚRU DAT
// =============================================================
// Kolik dalších vážení den po dni ještě chybí, než bude dat dost.
// Prosté „10 − počet" nestačí: 14 záznamů za 14 dní po sobě má rozpětí
// jen 13 dní. Proto se budoucí vážení doopravdy přidají a zkusí se
// stejná podmínka, jakou používá výpočet.
export function entriesNeeded(valid, todayDay) {
  const days = valid.map((e) => ({ day: e.day }))
  const lastDay = days.length ? days[days.length - 1].day : null
  const start = lastDay === null ? todayDay : Math.max(todayDay, lastDay + 1)
  const limit = MIN_SPAN_DAYS + 1
  for (let k = 1; k <= limit; k++) {
    days.push({ day: start + k - 1 })
    if (isEnoughData(windowStats(slopeWindow(days)))) return k
  }
  return limit
}

// =============================================================
//  CELÝ ROZBOR — to, co potřebuje obrazovka
// =============================================================
// log   — záznamy z úložiště, jak přišly: [{ date, weight }]
// today — klíč dnešního dne (obrazovka ho počítá v okamžiku akce)
// goal  — 'cut' | 'maintain' | 'bulk' | null
//
// state: 'empty'      — žádný platný záznam
//        'stale'      — poslední záznam je starší než STALE_AFTER_DAYS
//        'collecting' — dat je zatím málo; žádný závěr o deficitu
//        'ready'      — status, rozsah a nápověda jsou vyplněné
export function analyzeWeight(log, { today, goal = null } = {}) {
  const todayDay = dayNumber(today)
  if (todayDay === null) throw new TypeError('analyzeWeight: today must be a YYYY-MM-DD day key')

  const { valid, invalid } = prepareEntries(log, today)
  const series = trendSeries(valid)
  const last = series.length ? series[series.length - 1] : null
  const windowEntries = slopeWindow(valid)
  const stats = windowStats(windowEntries)

  const result = {
    state: 'empty',
    valid,
    invalid,
    series,
    last,
    // Záznam „ze zítřka" (let na západ) není záporné stáří, ale nula.
    daysSinceLast: last ? Math.max(0, todayDay - last.day) : null,
    window: stats,
    needed: null,
    slope: null,
    balance: null,
    error: null,
    status: null,
    zone: null,
    confident: false,
    range: null,
    pacePct: null,
    paceZone: null,
    tooFast: false,
    hint: null,
  }
  if (!last) {
    result.needed = entriesNeeded(valid, todayDay)
    return result
  }
  if (result.daysSinceLast > STALE_AFTER_DAYS) {
    result.state = 'stale'
    return result
  }
  const regression = isEnoughData(stats) ? linearRegression(windowEntries) : null
  if (!regression) {
    result.state = 'collecting'
    result.needed = entriesNeeded(valid, todayDay)
    return result
  }

  // „+ 0" dělá ze záporné nuly obyčejnou nulu (jinak by se vypsalo −0).
  const balance = regression.slope * KCAL_PER_KG + 0
  const error = regression.se * KCAL_PER_KG
  const { status, zone, confident } = classifyBalance(balance, error)
  const pacePct = ((regression.slope * DAYS_PER_WEEK) / last.trend) * 100 + 0
  const paceZone = paceZoneFor(goal, pacePct)
  const tooFast = isTooFast(status, confident, pacePct)

  result.state = 'ready'
  result.slope = regression.slope + 0
  result.balance = balance
  result.error = error
  result.status = status
  result.zone = zone
  result.confident = confident
  result.range = kcalRange(status, balance, error)
  result.pacePct = pacePct
  result.paceZone = paceZone
  result.tooFast = tooFast
  result.hint = hintCodeFor({ zone, status, goal, paceZone, tooFast })
  return result
}
