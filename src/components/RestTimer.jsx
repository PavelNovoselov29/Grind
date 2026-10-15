// Lišta pauzy dole na obrazovce tréninku. Rozběhne se sama po odškrtnutí
// série (rodič nastaví `rest`), ±15 s upraví běžící pauzu a zapamatuje si
// novou délku pro příště.
//
// Dřív tu byla karta s předvolbami 60/90/120/180 s, jenže ji žádná obrazovka
// nevykreslovala — komentář v ActiveWorkout tvrdil, že pauza běží sama,
// a přitom neběžela vůbec.
import { useEffect, useRef, useState } from 'react'
import { ClockIcon, XIcon } from './icons'
import { haptic } from '../lib/native'
import { rememberRestSeconds } from '../lib/rest'

const DONE_HOLD = 2500 // jak dlouho po konci visí „Go!", než lišta zmizí

export default function RestTimer({ rest, onChange }) {
  // Počáteční „teď" = začátek pauzy; dál ho posouvá interval. Date.now()
  // přímo v renderu by porušil čistotu renderu.
  const [now, setNow] = useState(rest.endAt - rest.total * 1000)
  const buzzed = useRef(0) // endAt, pro který už zavibrovalo

  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (t >= rest.endAt && buzzed.current !== rest.endAt) {
        buzzed.current = rest.endAt
        haptic('success')
      }
      if (t >= rest.endAt + DONE_HOLD) onChange(null)
    }, 250)
    return () => clearInterval(id)
  }, [rest.endAt, onChange])

  const left = Math.max(0, Math.min(rest.total, Math.ceil((rest.endAt - now) / 1000)))
  const done = left === 0
  const share = rest.total > 0 ? left / rest.total : 0

  function adjust(delta) {
    const total = Math.max(15, Math.min(600, rest.total + delta))
    const endAt = rest.endAt + (total - rest.total) * 1000
    rememberRestSeconds(total)
    onChange({ endAt, total })
  }

  const mm = String(Math.floor(left / 60))
  const ss = String(left % 60).padStart(2, '0')

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] animate-fade-up">
      {/* Plné pozadí, ne .glass: přes poloprůhlednou lištu prosvítaly
          karty cviků a čas se pak hůř četl. */}
      <div className="mx-auto max-w-md overflow-hidden rounded-2xl border border-line bg-card shadow-2xl shadow-black/60">
        {/* Ubývající pruh — na první pohled, kolik pauzy zbývá. */}
        <div className="h-1 bg-line">
          <div
            className="h-full transition-[width] duration-300 ease-linear"
            style={{
              width: `${share * 100}%`,
              background: done ? 'rgb(var(--color-success))' : 'rgb(var(--color-accent))',
            }}
          />
        </div>
        <div className="flex items-center gap-2 px-3 py-2.5">
          <span
            className={`flex flex-1 items-center gap-2 font-mono text-2xl font-bold tabular-nums ${
              done ? 'text-success' : 'text-white'
            }`}
          >
            <ClockIcon size={18} />
            {done ? 'Go!' : `${mm}:${ss}`}
          </span>
          {!done && (
            <>
              <button
                onClick={() => adjust(-15)}
                className="tap h-11 rounded-xl border border-line px-3 text-sm font-semibold text-gray-300"
              >
                −15
              </button>
              <button
                onClick={() => adjust(15)}
                className="tap h-11 rounded-xl border border-line px-3 text-sm font-semibold text-gray-300"
              >
                +15
              </button>
            </>
          )}
          <button
            onClick={() => onChange(null)}
            className="tap flex h-11 w-11 items-center justify-center rounded-xl border border-line text-gray-400"
            aria-label="Skip rest"
          >
            <XIcon size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}
