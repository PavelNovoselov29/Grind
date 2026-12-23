// =============================================================
//  Log váhy — čisté pomocné funkce obrazovky Weight (bez Reactu):
//  vyhodnocení odpovědí úložiště, předvyplnění, historie a měřítka grafu.
//
//  Obrazovka se o režimu (lokální × API) nedozví, ale odpovědi úložiště
//  mají v obou režimech jiný tvar a některé „úspěchy" úspěchem nejsou:
//  přihlašovací stránka Wi-Fi vrátí 200 s HTML a klient z toho udělá
//  { data: null, error: null }. Kdyby to obrazovka brala jako úspěch,
//  člověk by viděl „uloženo" u váhy, která se nikam nezapsala — a prázdný
//  seznam místo svých stovek záznamů. Proto se odpovědi vyhodnocují tady,
//  na jednom místě, a dají se testovat bez prohlížeče.
// =============================================================

import { CHART_PERIOD_1M_DAYS, CHART_PERIOD_1Y_DAYS, CHART_PERIOD_3M_DAYS, dayKeyFromNumber, dayNumber, isValidWeight } from './weightTrend.js'

// ---------- Načtení logu ----------
// Co má obrazovka po načtení ukázat:
//   'ok'    — čerstvý seznam,
//   'stale' — server neodpověděl včas, v ruce je poslední uložená kopie
//             (stává se i s připojením: server po pauze spí),
//   'error' — seznam nemáme vůbec. NIKDY nesmí vypadat jako „žádné záznamy".
export function readLogResponse(res) {
  if (res && Array.isArray(res.data)) {
    return { kind: res.stale ? 'stale' : 'ok', log: res.data, offline: false }
  }
  return { kind: 'error', log: null, offline: Boolean(res?.error?.offline) }
}

// ---------- Zápis ----------
// Úspěch je jen odpověď ve tvaru { date, weight } — tak odpovídá server
// i lokální větev. Důvod neúspěchu řídí text na obrazovce:
//   'offline'     — server není k zastižení,
//   'rejected'    — server zápis odmítl (4xx),
//   'unconfirmed' — odpověď přišla, ale není to potvrzení zápisu.
export function readWriteResponse(res) {
  const d = res?.data
  if (!res?.error && d && typeof d.date === 'string') {
    // Číslo ze serveru může přijít jako text (sloupec numeric).
    const weight = typeof d.weight === 'string' && d.weight.trim() !== '' ? Number(d.weight) : d.weight
    if (typeof weight === 'number' && Number.isFinite(weight)) {
      return { ok: true, entry: { date: d.date, weight } }
    }
  }
  if (res?.error?.offline) return { ok: false, reason: 'offline' }
  if (res?.error) return { ok: false, reason: 'rejected' }
  return { ok: false, reason: 'unconfirmed' }
}

// Kopie seznamu se záznamem navíc (nebo přepsaným), seřazená podle data.
// Původní pole se nemění — je to stav Reactu.
export function mergeEntry(log, entry) {
  const next = (log || []).filter((e) => e.date !== entry.date)
  next.push({ date: entry.date, weight: entry.weight })
  return next.sort((a, b) => String(a.date).localeCompare(String(b.date)))
}

export function removeEntry(log, date) {
  return (log || []).filter((e) => e.date !== date)
}

// Výsledek zápisu po pokusu znovu načíst seznam.
// Zápis potvrzuje už jeho vlastní odpověď. Seznam ze serveru je lepší než
// vlastní dopočet, ale jen čerstvý: po zápisu zůstává uložená kopie GET
// stará, takže 'stale' seznam by nový záznam zase schoval.
export function settleWrite(currentLog, writeRes, rereadRes) {
  const written = readWriteResponse(writeRes)
  if (!written.ok) return { ok: false, reason: written.reason, log: currentLog }
  const reread = readLogResponse(rereadRes)
  if (reread.kind === 'ok') return { ok: true, entry: written.entry, log: reread.log }
  return { ok: true, entry: written.entry, log: mergeEntry(currentLog, written.entry) }
}

// Výsledek smazání. Tvar odpovědi tu nestačí: lokální větev vrací
// { error: null } bez dat, server { ok: true } a Wi-Fi portál
// { data: null, error: null } — to poslední je k nerozeznání od úspěchu.
// Smazáno je proto až tehdy, když čerstvý seznam ten den neobsahuje, nebo
// když to server výslovně potvrdil a seznam se jen nepodařilo načíst znovu.
export function settleDelete(currentLog, date, deleteRes, rereadRes) {
  if (deleteRes?.error) {
    return { ok: false, reason: deleteRes.error.offline ? 'offline' : 'rejected', log: currentLog }
  }
  const reread = readLogResponse(rereadRes)
  if (reread.kind === 'ok') {
    const stillThere = reread.log.some((e) => e.date === date)
    return stillThere ? { ok: false, reason: 'unconfirmed', log: reread.log } : { ok: true, log: reread.log }
  }
  if (deleteRes?.data?.ok === true) return { ok: true, log: removeEntry(currentLog, date) }
  return { ok: false, reason: 'unconfirmed', log: currentLog }
}

// ---------- Celý průběh zápisu a smazání ----------
// Pořadí kroků (akce → čerstvý seznam → vyhodnocení) je tady, a ne
// v obrazovce, aby šlo vyzkoušet proti skutečnému úložišti bez prohlížeče:
// chyba serveru, výjimka uprostřed i server, který „smazal", ale záznam
// v seznamu nechal. Funkce nikdy nevyhodí výjimku.
//   write / remove / reread — funkce bez parametrů vracející odpověď úložiště
//   fresh — seznam ve výsledku je čerstvý ze serveru (ne dopočítaný)
async function attempt(action) {
  try {
    return await action()
  } catch {
    return null // např. plné úložiště telefonu — akce není potvrzená
  }
}

export async function runWrite({ write, reread, currentLog }) {
  const writeRes = await attempt(write)
  // Bez potvrzeného zápisu se seznam nenačítá: o výsledku by nic neřekl.
  const rereadRes = readWriteResponse(writeRes).ok ? await attempt(reread) : null
  return { ...settleWrite(currentLog || [], writeRes, rereadRes), fresh: readLogResponse(rereadRes).kind === 'ok' }
}

export async function runDelete({ remove, reread, currentLog, date }) {
  const deleteRes = await attempt(remove)
  const rereadRes = deleteRes && !deleteRes.error ? await attempt(reread) : null
  return { ...settleDelete(currentLog || [], date, deleteRes, rereadRes), fresh: readLogResponse(rereadRes).kind === 'ok' }
}

// =============================================================
//  PŘEDVYPLNĚNÍ A MAZÁNÍ
// =============================================================
// Váha do pole při otevření zápisu: poslední platná váha z logu. Když je
// log prázdný, vezme se váha z profilu (z úvodního dotazníku) — ze serveru
// chodí jako text. Nesmysl se nepředvyplňuje vůbec.
export function prefillWeight(lastValid, profileBodyweight) {
  if (lastValid) return lastValid.weight
  const w = typeof profileBodyweight === 'string' && profileBodyweight.trim() !== '' ? Number(profileBodyweight) : profileBodyweight
  return isValidWeight(w) ? w : null
}

// Co udělá smazání záznamu s váhou v profilu. Úložiště (obě větve) drží
// v profilu váhu nejnovějšího záznamu podle data — bez ohledu na to, jestli
// je záznam pro tracker platný. Proto se tu bere syrový log.
//   undefined — mazaný záznam není nejnovější, profil se nezmění
//   null      — žádný záznam nezbude, váha v profilu se vymaže
//   číslo     — váha v profilu se vrátí na tuhle hodnotu
export function profileWeightAfterDelete(log, date) {
  const sorted = [...(log || [])].sort((a, b) => String(a.date).localeCompare(String(b.date)))
  if (!sorted.length || sorted[sorted.length - 1].date !== date) return undefined
  return sorted.length > 1 ? sorted[sorted.length - 2].weight : null
}

// =============================================================
//  HISTORIE
// =============================================================
// Řádky historie od nejnovějšího: platné záznamy s hodnotou trendu
// a neplatné s důvodem. Záznam s nečitelným datem jde úplně nahoru,
// aby ho člověk viděl a mohl smazat.
export function historyRows(series, invalid) {
  const rows = []
  for (const p of series) rows.push({ date: p.date, weight: p.weight, trend: p.trend, invalid: null, day: p.day })
  for (const e of invalid) {
    const day = dayNumber(e.date)
    rows.push({ date: e.date, weight: e.weight, trend: null, invalid: e.reason, day: day === null ? Infinity : day })
  }
  return rows.sort((a, b) => b.day - a.day || (a.invalid ? 1 : 0) - (b.invalid ? 1 : 0))
}

// =============================================================
//  GRAF — období, výřez a měřítka os
// =============================================================
export const CHART_PERIODS = [
  { id: '1m', days: CHART_PERIOD_1M_DAYS },
  { id: '3m', days: CHART_PERIOD_3M_DAYS },
  { id: '1y', days: CHART_PERIOD_1Y_DAYS },
  { id: 'all', days: null }, // od prvního záznamu
]
const CHART_MIN_SPAN_DAYS = 14 // „All" s pár záznamy: osa aspoň dva týdny, ať body nesedí na krajích
const CHART_X_TICKS = 4 // popisků na ose dat; víc se na šířku telefonu nevejde
const CHART_Y_INTERVALS = 4 // nejvýš tolik dílků na ose váhy
const CHART_Y_PAD_SHARE = 0.12 // vzduch nad a pod daty jako podíl jejich rozpětí
const CHART_Y_PAD_MIN_KG = 0.4 // … a nejméně tolik kg (jeden bod, stálá váha)
const CHART_Y_STEPS_KG = [0.5, 1, 2, 5, 10, 20, 50, 100] // „hezké" kroky osy
const CHART_LONG_SPAN_DAYS = 120 // od tolika dní se na ose píše měsíc a rok místo dne

// Co má graf pro dané období vykreslit.
//   series — celá řada z analyzeWeight (platné záznamy s trendem)
//   today  — klíč dnešního dne; pravý okraj grafu je dnešek
// Body mimo období se neberou; dny bez záznamu se nedoplňují — graf dostane
// jen to, co člověk opravdu zapsal. Osa váhy se přizpůsobí viditelným
// datům (váhám i trendu) a nezačíná nulou.
export function chartView(series, periodId, today) {
  const period = CHART_PERIODS.find((p) => p.id === periodId) || CHART_PERIODS[0]
  const todayDay = dayNumber(today)
  const lastDay = series.length ? series[series.length - 1].day : todayDay
  const to = Math.max(todayDay, lastDay) // záznam „ze zítřka" se nesmí ztratit za okrajem
  let from = period.days ? to - (period.days - 1) : series.length ? series[0].day : to
  from = Math.min(from, to - (CHART_MIN_SPAN_DAYS - 1))

  const points = series.filter((p) => p.day >= from && p.day <= to)
  const span = to - from
  const xTicks = []
  for (let i = 0; i < CHART_X_TICKS; i++) {
    const tick = from + Math.round((span * i) / (CHART_X_TICKS - 1))
    if (!xTicks.includes(tick)) xTicks.push(tick)
  }
  return {
    periodId: period.id,
    points,
    xDomain: [from, to],
    xTicks,
    longSpan: span > CHART_LONG_SPAN_DAYS,
    ...weightAxis(points),
  }
}

// Osa váhy: rozpětí viditelných dat + trochu vzduchu, zaokrouhlené na hezký krok.
function weightAxis(points) {
  if (!points.length) return { yDomain: [0, 1], yTicks: [], yDecimals: 0 }
  let lo = Infinity
  let hi = -Infinity
  for (const p of points) {
    lo = Math.min(lo, p.weight, p.trend)
    hi = Math.max(hi, p.weight, p.trend)
  }
  const pad = Math.max((hi - lo) * CHART_Y_PAD_SHARE, CHART_Y_PAD_MIN_KG)
  lo -= pad
  hi += pad
  const step = CHART_Y_STEPS_KG.find((s) => (hi - lo) / s <= CHART_Y_INTERVALS) || CHART_Y_STEPS_KG[CHART_Y_STEPS_KG.length - 1]
  const min = Math.floor(lo / step) * step
  const max = Math.ceil(hi / step) * step
  const yTicks = []
  for (let v = min; v <= max + step / 2; v += step) yTicks.push(v)
  return { yDomain: [min, max], yTicks, yDecimals: step < 1 ? 1 : 0 }
}

// Období, které se ukáže po otevření: nejkratší, ve kterém je něco vidět
// (aspoň dva body, nebo ten jediný, co existuje). Kdo se vážil naposledy
// před dvěma měsíci, neuvidí po otevření prázdný graf.
export function defaultChartPeriod(series, today) {
  const wanted = Math.min(2, series.length)
  for (const period of CHART_PERIODS) {
    if (chartView(series, period.id, today).points.length >= wanted) return period.id
  }
  return CHART_PERIODS[0].id
}

// Popisek dne na ose: číslo dne zpět na klíč (formát řeší weightTexts).
export function chartDayKey(day) {
  return dayKeyFromNumber(day)
}
