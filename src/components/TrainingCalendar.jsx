// Kalendář tréninků — měsíční mřížka s vyznačenými dny, kdy padl trénink,
// a aktuální + nejdelší série dní. V historii slouží hlavně k hledání:
// den s tréninkem je tlačítko a seznam pod kalendářem se na něj zúží.
// Data bere z předaných tréninků (žádné další načítání).
import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from './icons'
import { dayKey, formatDay, formatMonth } from '../lib/progressSummary'

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// Spočítá aktuální a nejdelší sérii dní z množiny odtrénovaných dnů.
function streaks(daySet) {
  // Aktuální: od dneška (nebo včerejška) zpět, dokud jsou dny v sadě.
  let current = 0
  const d = new Date()
  if (!daySet.has(dayKey(d))) d.setDate(d.getDate() - 1)
  while (daySet.has(dayKey(d))) {
    current++
    d.setDate(d.getDate() - 1)
  }

  // Nejdelší: projdi seřazené dny a počítej po sobě jdoucí.
  const keys = [...daySet].sort()
  let longest = 0
  let run = 0
  let prev = null
  for (const k of keys) {
    if (prev) {
      const diff = Math.round((new Date(k) - new Date(prev)) / 86400000)
      run = diff === 1 ? run + 1 : 1
    } else {
      run = 1
    }
    if (run > longest) longest = run
    prev = k
  }
  return { current, longest }
}

// selectedDay / onSelectDay: klíč dne „YYYY-MM-DD" vybraného v kalendáři
// (nebo null). Bez onSelectDay je kalendář jen na čtení.
export default function TrainingCalendar({ workouts = [], selectedDay = null, onSelectDay }) {
  const [cursor, setCursor] = useState(() => {
    const t = new Date()
    return { y: t.getFullYear(), m: t.getMonth() }
  })

  // Kolik tréninků padlo který den.
  const perDay = useMemo(() => {
    const m = new Map()
    for (const w of workouts) {
      const k = dayKey(w.finished_at)
      m.set(k, (m.get(k) || 0) + 1)
    }
    return m
  }, [workouts])
  const { current, longest } = useMemo(() => streaks(new Set(perDay.keys())), [perDay])

  // Buňky měsíce (s prázdnými místy na začátku, pondělí = první sloupec).
  const cells = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1)
    const lead = (first.getDay() + 6) % 7 // Po=0
    const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate()
    const arr = []
    for (let i = 0; i < lead; i++) arr.push(null)
    for (let d = 1; d <= daysInMonth; d++) arr.push(new Date(cursor.y, cursor.m, d))
    return arr
  }, [cursor])

  const now = new Date()
  const todayKey = dayKey(now)
  const monthPrefix = `${cursor.y}-${String(cursor.m + 1).padStart(2, '0')}-`
  let inMonth = 0
  for (const [k, n] of perDay) if (k.startsWith(monthPrefix)) inMonth += n
  // Do budoucna se listovat nedá — tam žádný trénink být nemůže.
  const atNow = cursor.y === now.getFullYear() && cursor.m === now.getMonth()

  function shift(delta) {
    setCursor(({ y, m }) => {
      const nm = m + delta
      return { y: y + Math.floor(nm / 12), m: ((nm % 12) + 12) % 12 }
    })
  }

  return (
    <section className="card" aria-label="Training calendar">
      {/* Navigace měsíců: tlačítka 44×44, nadpis hlásí i počet v měsíci. */}
      <div className="flex items-center justify-between gap-2">
        <button onClick={() => shift(-1)} className="btn-icon" aria-label="Previous month">
          <ChevronLeft size={22} />
        </button>
        <div className="min-w-0 text-center" aria-live="polite">
          <p className="font-bold text-ink">{formatMonth(cursor.y, cursor.m)}</p>
          <p className="text-xs text-ink2 tabular-nums">
            {inMonth === 0 ? 'No workouts' : `${inMonth} ${inMonth === 1 ? 'workout' : 'workouts'}`}
          </p>
        </div>
        <button onClick={() => shift(1)} disabled={atNow} className="btn-icon disabled:opacity-30" aria-label="Next month">
          <ChevronRight size={22} />
        </button>
      </div>

      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs text-ink2" aria-hidden="true">
        {DOW.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>

      {/* Mřížka dnů. Buňka je 44 px vysoká (cíl pro palec). Den s tréninkem
          je vyplněný a tučný — ne akcentem, ten patří hlavní akci. */}
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <span key={i} />
          const key = dayKey(d)
          const count = perDay.get(key) || 0
          const isToday = key === todayKey
          const isSelected = key === selectedDay
          const base = 'flex h-11 items-center justify-center rounded-lg text-sm tabular-nums'
          if (!count || !onSelectDay) {
            return (
              <span
                key={i}
                className={`${base} ${count ? 'bg-ink font-bold text-bg' : 'text-ink2'} ${
                  isToday && !count ? 'border-2 border-ink font-bold text-ink' : ''
                }`}
                aria-label={isToday ? `${formatDay(d, now)}, today` : undefined}
              >
                {d.getDate()}
              </span>
            )
          }
          return (
            <button
              key={i}
              onClick={() => onSelectDay(isSelected ? null : key)}
              aria-pressed={isSelected}
              aria-label={`${formatDay(d, now)}${isToday ? ', today' : ''}: ${count} ${count === 1 ? 'workout' : 'workouts'}`}
              className={`${base} bg-ink font-bold text-bg active:opacity-70 ${
                // Vybraný den: obrys odsazený od výplně, ať je vidět i na tmavé buňce.
                isSelected ? 'outline outline-2 outline-offset-2 outline-ink' : ''
              }`}
            >
              {isToday ? <span className="underline underline-offset-4">{d.getDate()}</span> : d.getDate()}
            </button>
          )
        })}
      </div>

      <p className="mt-3 border-t border-line pt-3 text-sm text-ink2 tabular-nums">
        {current > 0 ? `${current}-day streak` : 'No streak right now'} · best {longest} {longest === 1 ? 'day' : 'days'}
      </p>
    </section>
  )
}
