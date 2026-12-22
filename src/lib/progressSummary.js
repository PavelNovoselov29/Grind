// =============================================================
//  SOUHRNY POKROKU — věty nad grafy a společné formáty dat.
//
//  Obrazovky Historie, Statistiky a Detail cviku říkají závěr nejdřív
//  slovy a teprve pak kreslí graf. Aby ta věta nebyla dojem, počítá se
//  tady z dat a hlídají ji testy (tests/progressSummary.test.js).
//  Když je dat málo, funkce to řekne (`enough: false`) — obrazovka pak
//  nekreslí prázdný graf a netvrdí trend, který neexistuje.
//
//  Čisté funkce bez Reactu a bez úložiště: nic tu nečte ani nezapisuje
//  data uživatele.
// =============================================================

const DAY = 86400000
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// ---------- Data ----------

// Holé datum "YYYY-MM-DD" (váha, míry) bere `new Date()` jako půlnoc UTC —
// na západ od Greenwiche by se záznam ukázal o den dřív. Čteme ho proto
// jako místní den. Plné ISO časy (tréninky) jdou běžnou cestou.
export function toLocalDate(value) {
  if (value instanceof Date) return value
  const m = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return new Date(value)
}

// Jeden formát dne pro všechny seznamy: „Mon, Dec 21". Rok se přidá, jen
// když není letošní — v běžném seznamu by se opakoval na každém řádku.
// Skládá se ručně, ne přes toLocaleString: ten se mezi webview liší
// (čárky, pořadí) a test by pak na jiném stroji neprošel.
export function formatDay(value, now = new Date()) {
  const d = toLocalDate(value)
  if (Number.isNaN(d.getTime())) return ''
  const base = `${DAYS_SHORT[d.getDay()]}, ${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`
  return d.getFullYear() === now.getFullYear() ? base : `${base}, ${d.getFullYear()}`
}

// Krátký popisek na osu grafu: „Dec 21".
export function formatDayShort(value) {
  const d = toLocalDate(value)
  if (Number.isNaN(d.getTime())) return ''
  return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`
}

// Nadpis měsíce: „December 2026" — vždy s rokem, ať se dva prosince nepletou.
export function formatMonth(year, monthIndex) {
  return `${MONTHS_LONG[monthIndex]} ${year}`
}

export function formatTime(value) {
  const d = toLocalDate(value)
  if (Number.isNaN(d.getTime())) return ''
  const h = d.getHours()
  const m = String(d.getMinutes()).padStart(2, '0')
  return `${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}`
}

// Trvání tréninku „58 min" / „1 h 5 min"; null, když časy chybí nebo nesedí.
export function formatDuration(startedAt, finishedAt) {
  if (!startedAt || !finishedAt) return null
  const min = Math.round((new Date(finishedAt) - new Date(startedAt)) / 60000)
  if (!(min > 0)) return null
  if (min < 60) return `${min} min`
  return min % 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${Math.floor(min / 60)} h`
}

// Číslo bez zbytečných nul: 7.50 → „7.5", 3.0 → „3".
export function trimNum(n, digits = 1) {
  const p = 10 ** digits
  return String(Math.round((Number(n) || 0) * p) / p)
}

// Rozpětí dnů slovy. Jednotka roste s délkou, ať věta nezní „za 13 týdnů".
export function spanLabel(days) {
  const d = Math.max(0, Math.round(days))
  if (d < 14) return `${d} ${d === 1 ? 'day' : 'days'}`
  if (d < 60) {
    const w = Math.round(d / 7)
    return `${w} weeks`
  }
  if (d < 700) {
    const m = Math.round(d / 30.4)
    return `${m} ${m === 1 ? 'month' : 'months'}`
  }
  const y = trimNum(d / 365)
  return `${y} ${y === '1' ? 'year' : 'years'}`
}

// ---------- Tréninky ----------

// Počet pracovních sérií tréninku. Bere oba tvary dat (lokální `exercises`
// i starší online `workout_exercises`), jinak by řádek v historii ukázal 0.
export function countSets(workout) {
  const list = workout?.exercises || workout?.workout_exercises || []
  let n = 0
  for (const ex of list) n += (ex.sets || []).length
  return n
}

// Tréninky (nejnovější první) do skupin po měsících, pořadí zůstává.
export function groupByMonth(workouts) {
  const groups = []
  let last = null
  for (const w of workouts) {
    const d = new Date(w.finished_at)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    if (!last || last.key !== key) {
      last = { key, label: formatMonth(d.getFullYear(), d.getMonth()), items: [] }
      groups.push(last)
    }
    last.items.push(w)
  }
  return groups
}

// Místní klíč dne „YYYY-MM-DD". Přes UTC by se trénink po půlnoci zapsal
// na včerejšek.
export function dayKey(value) {
  const d = toLocalDate(value)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const avg = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length
const nameKey = (w) => String(w.name || '').trim().toLowerCase()

// Objem: posledních N tréninků proti N před nimi.
//
// Prostý průměr by u splitu lhal: Pull má klidně dvojnásobný objem než
// Push, takže stačí, aby se do okna vešel o jeden Pull víc, a „objem
// vzrostl o 10 %", i když se nikde nic nepřidalo. Proto se porovnává
// stejné se stejným — průměr každého pojmenovaného tréninku teď a předtím,
// vážený tím, kolikrát se v posledním okně objevil. Tréninky, které
// v dřívějším okně nemají protějšek, se do srovnání nepočítají.
export function volumeSummary(workouts, { window = 10 } = {}) {
  const list = (workouts || []).filter((w) => Number(w.total_volume) > 0)
  const n = Math.min(window, Math.floor(list.length / 2))
  if (n < 3) {
    const need = Math.max(1, 6 - list.length)
    return {
      enough: false,
      text:
        list.length === 0
          ? 'No volume logged yet.'
          : `Too early for a trend. Log ${need} more ${need === 1 ? 'workout' : 'workouts'} and this will compare them.`,
    }
  }
  const recent = list.slice(0, n)
  const before = list.slice(n, n * 2)
  const byName = (arr) => {
    const m = new Map()
    for (const w of arr) {
      const k = nameKey(w)
      if (!m.has(k)) m.set(k, [])
      m.get(k).push(Number(w.total_volume))
    }
    return m
  }
  const r = byName(recent)
  const b = byName(before)
  let now = 0
  let base = 0
  let matched = 0
  for (const [k, vols] of r) {
    if (!b.has(k)) continue
    now += vols.length * avg(vols)
    base += vols.length * avg(b.get(k))
    matched += vols.length
  }
  // Každý trénink se jmenuje jinak: nezbývá než prostý průměr oken.
  const likeForLike = matched >= 3 && base > 0
  if (!likeForLike) {
    now = avg(recent.map((w) => Number(w.total_volume)))
    base = avg(before.map((w) => Number(w.total_volume)))
  }
  const pct = base > 0 ? Math.round((now / base - 1) * 100) : 0
  const tail = likeForLike ? 'compared with the same workouts before' : `compared with the ${n} before`
  let text
  if (Math.abs(pct) < 3) text = `Volume is holding steady over your last ${n} workouts, ${tail}.`
  else text = `Volume is ${pct > 0 ? 'up' : 'down'} ${Math.abs(pct)}% over your last ${n} workouts, ${tail}.`
  return { enough: true, pct, n, likeForLike, text }
}

// Pondělí týdne daného dne (místní půlnoc).
export function mondayOf(value) {
  const d = new Date(toLocalDate(value))
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

// Tréninky po týdnech: `weeks` dokončených týdnů + rozjetý současný.
// Rozjetý týden se do průměru nepočítá — v úterý by jinak vypadal jako propad.
// Týdny před prvním tréninkem se také nepočítají: nováček po třech týdnech
// nemá „průměr 1 týdně za 8 týdnů", ale tři týdny historie.
export function weeklyCounts(workouts, now = new Date(), weeks = 8) {
  const thisMonday = mondayOf(now)
  const counts = new Map()
  let first = null
  for (const w of workouts || []) {
    const m = mondayOf(w.finished_at)
    if (Number.isNaN(m.getTime())) continue
    counts.set(m.getTime(), (counts.get(m.getTime()) || 0) + 1)
    if (!first || m < first) first = m
  }
  const out = []
  for (let i = weeks; i >= 0; i--) {
    // Přes kalendářní den, ne odečtením 7×24 h: při změně času by týden
    // začal ve 23:00 nebo v 1:00 a trénink by se do něj nenapočítal.
    const start = new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() - i * 7)
    out.push({
      start,
      count: counts.get(start.getTime()) || 0,
      current: i === 0,
      // Týden, kdy už uživatel appku používal (od prvního tréninku dál).
      active: !!first && start >= first,
    })
  }
  return out
}

export function frequencySummary(workouts, now = new Date()) {
  const all = weeklyCounts(workouts, now, 8)
  const done = all.filter((w) => !w.current && w.active)
  if (done.length < 2) {
    return {
      enough: false,
      weeks: all,
      text:
        (workouts || []).length === 0
          ? 'No workouts logged yet.'
          : 'Too early for a weekly average. It shows up after two full weeks of training.',
    }
  }
  const mean = avg(done.map((w) => w.count))
  const per = (x) => `${trimNum(x)} ${trimNum(x) === '1' ? 'workout' : 'workouts'} a week`
  let text
  if (done.length >= 4) {
    const half = Math.floor(done.length / 2)
    const recent = avg(done.slice(-half).map((w) => w.count))
    const before = avg(done.slice(0, done.length - half).map((w) => w.count))
    if (recent === 0) text = `No workouts in the last ${half} full weeks.`
    else if (Math.abs(recent - before) < 0.5) text = `${per(mean)} on average, steady for ${done.length} weeks.`
    else
      text = `${per(recent)} over the last ${half} weeks, ${recent > before ? 'up' : 'down'} from ${trimNum(before)} in the ${done.length - half} before.`
  } else {
    text = `${per(mean)} on average over ${done.length} full weeks.`
  }
  return { enough: true, mean, weeks: all, text }
}

// ---------- Řada hodnot v čase (cvik, váha, míry) ----------

// points = [{ date, value }] v libovolném pořadí. Vrací změnu mezi první
// a poslední hodnotou okna. Okno je posledních `windowDays` dnů před
// nejnovějším záznamem; když v něm nejsou aspoň `minPoints` body, bere se
// celá historie (krátká, ale poctivá) a věta řekne skutečné rozpětí.
export function seriesChange(points, { windowDays = 92, minPoints = 3 } = {}) {
  const sorted = (points || [])
    .filter((p) => Number.isFinite(Number(p.value)))
    .map((p) => ({ t: toLocalDate(p.date).getTime(), value: Number(p.value) }))
    .filter((p) => !Number.isNaN(p.t))
    .sort((a, b) => a.t - b.t)
  if (sorted.length < minPoints) return { enough: false, count: sorted.length }
  const last = sorted[sorted.length - 1]
  let win = sorted.filter((p) => last.t - p.t <= windowDays * DAY)
  if (win.length < minPoints) win = sorted
  const first = win[0]
  const days = Math.round((last.t - first.t) / DAY)
  if (days < 1) return { enough: false, count: sorted.length }
  return {
    enough: true,
    count: sorted.length,
    first: first.value,
    last: last.value,
    delta: Math.round((last.value - first.value) * 100) / 100,
    days,
  }
}

// Věta k řadě: „Up 7.5 kg in 3 months." Práh `flat` říká, od kolika se
// změna vůbec počítá — rozdíl 0,1 kg na váze je šum, ne trend.
export function changeSentence(points, { unit = 'kg', flat = 0.25, need = 'sessions', minPoints = 3 } = {}) {
  const c = seriesChange(points, { minPoints })
  if (!c.enough) {
    const missing = Math.max(1, minPoints - (c.count || 0))
    return {
      enough: false,
      text:
        c.count >= minPoints
          ? 'All entries are from the same day, so there is no trend yet.'
          : `Too early for a trend: ${missing} more ${missing === 1 ? need.replace(/s$/, '') : need} needed.`,
    }
  }
  const span = spanLabel(c.days)
  let text
  if (Math.abs(c.delta) < flat) text = `Holding at ${trimNum(c.last, 2)} ${unit} for ${span}.`
  else text = `${c.delta > 0 ? 'Up' : 'Down'} ${trimNum(Math.abs(c.delta), 2)} ${unit} in ${span}.`
  return { ...c, text }
}
