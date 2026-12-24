// Kalendář tréninků — měsíční mřížka s vyznačenými dny, kdy padl trénink,
// + aktuální a nejdelší série (streak). Motivace k pravidelnosti (fits XP/rank
// gamifikaci). Data bere z předaných tréninků (žádné další načítání).
import { useMemo, useState } from 'react'
import { weekStreak } from '../lib/streak'
import { FlameIcon, ChevronRight } from './icons'

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

// Lokální klíč dne "YYYY-MM-DD" (bez posunu časové zóny).
function localKey(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export default function TrainingCalendar({ workouts = [] }) {
  const [cursor, setCursor] = useState(() => {
    const t = new Date()
    return { y: t.getFullYear(), m: t.getMonth() }
  })

  // Dny, kdy padl aspoň jeden trénink.
  const daySet = useMemo(
    () => new Set(workouts.map((w) => localKey(new Date(w.finished_at)))),
    [workouts]
  )
  const { current, longest } = useMemo(() => weekStreak(workouts), [workouts])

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

  const todayKey = localKey(new Date())

  function shift(delta) {
    setCursor(({ y, m }) => {
      const nm = m + delta
      return { y: y + Math.floor(nm / 12), m: ((nm % 12) + 12) % 12 }
    })
  }

  return (
    <div className="card space-y-3">
      {/* Streaky */}
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-white">
          <FlameIcon size={16} className="text-orange-400" />
          {current}-week streak
        </span>
        <span className="text-xs text-gray-500">best {longest}</span>
      </div>

      {/* Navigace měsíců */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => shift(-1)}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-gray-400 active:scale-95"
          aria-label="Previous month"
        >
          <ChevronRight size={15} className="rotate-180" />
        </button>
        <span className="text-sm font-semibold capitalize text-white">
          {MONTHS[cursor.m]} {cursor.y}
        </span>
        <button
          onClick={() => shift(1)}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-gray-400 active:scale-95"
          aria-label="Next month"
        >
          <ChevronRight size={15} />
        </button>
      </div>

      {/* Dny v týdnu */}
      <div className="grid grid-cols-7 gap-1 text-center text-[0.6rem] uppercase tracking-wide text-gray-600">
        {DOW.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>

      {/* Mřížka dnů */}
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <span key={i} />
          const key = localKey(d)
          const trained = daySet.has(key)
          const isToday = key === todayKey
          return (
            <div
              key={i}
              className={`flex aspect-square items-center justify-center rounded-lg text-xs ${
                trained ? 'font-bold text-black' : 'text-gray-400'
              }`}
              style={{
                background: trained ? '#ffffff' : 'transparent',
                boxShadow: isToday && !trained ? 'inset 0 0 0 1.5px rgb(255 255 255 / 0.55)' : undefined,
                border: isToday && trained ? '1.5px solid #fff' : undefined,
              }}
              title={trained ? 'Workout' : ''}
            >
              {d.getDate()}
            </div>
          )
        })}
      </div>
    </div>
  )
}
