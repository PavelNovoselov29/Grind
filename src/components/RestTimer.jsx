// Pauza mezi sériemi — pruh nad hlavním tlačítkem ve spodní liště tréninku.
// Rozběhne se sama po zapsání série (rodič nastaví `rest`), ±15 s upraví
// běžící pauzu a zapamatuje si novou délku pro příště.
//
// Dřív to byla samostatná plovoucí karta přes spodek obrazovky; zakrývala
// poslední řádky a tlačítko „Finish". Teď je součástí spodní lišty, takže
// čas, úprava i zápis další série jsou pod jedním palcem.
import { useEffect, useRef, useState } from 'react'
import { haptic } from '../lib/native'
import { rememberRestSeconds } from '../lib/rest'

const DONE_HOLD = 4000 // jak dlouho po konci visí „Go", než pruh zmizí

export default function RestTimer({ rest, onChange }) {
  // Počáteční „teď" = začátek pauzy; dál ho posouvá interval. Date.now()
  // přímo v renderu by porušil čistotu renderu.
  const [now, setNow] = useState(rest.endAt - rest.total * 1000)
  const buzzed = useRef(0) // endAt, pro který už zavibrovalo

  useEffect(() => {
    const tick = () => {
      const t = Date.now()
      setNow(t)
      if (t >= rest.endAt && buzzed.current !== rest.endAt) {
        buzzed.current = rest.endAt
        // Jen když pauza doběhla „naživo". Po návratu do appky dlouho po
        // konci by upozornění přišlo pozdě a jen by vylekalo.
        if (t - rest.endAt < 3000) haptic('warning')
      }
      if (t >= rest.endAt + DONE_HOLD) onChange(null)
    }
    const id = setInterval(tick, 250)
    // Návrat ze zamčeného displeje: přepočítat hned, nečekat na interval.
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [rest.endAt, onChange])

  const left = Math.max(0, Math.min(rest.total, Math.ceil((rest.endAt - now) / 1000)))
  const done = left === 0
  const share = rest.total > 0 ? left / rest.total : 0

  function adjust(delta) {
    const total = Math.max(15, Math.min(600, rest.total + delta))
    const endAt = rest.endAt + (total - rest.total) * 1000
    rememberRestSeconds(total)
    haptic('tap')
    onChange({ endAt, total })
  }

  const mm = String(Math.floor(left / 60))
  const ss = String(left % 60).padStart(2, '0')

  return (
    <div className="mb-3" role="timer" aria-label={done ? 'Rest is over' : `Rest, ${mm} minutes ${ss} seconds left`}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-ink2">{done ? 'Rest is over' : 'Rest'}</p>
          <p className={`t-num text-5xl ${done ? 'text-success' : 'text-ink'}`} aria-hidden="true">
            {done ? 'Go' : `${mm}:${ss}`}
          </p>
        </div>
        {!done && (
          <>
            <button onClick={() => adjust(-15)} className="btn-secondary w-14 px-0 tabular-nums" aria-label="15 seconds less rest">
              −15
            </button>
            <button onClick={() => adjust(15)} className="btn-secondary w-14 px-0 tabular-nums" aria-label="15 seconds more rest">
              +15
            </button>
          </>
        )}
        <button onClick={() => onChange(null)} className="btn-secondary px-3">
          {done ? 'Close' : 'Skip'}
        </button>
      </div>
      {/* Ubývající pruh — kolik pauzy zbývá, i bez čtení číslic. */}
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div
          className="h-full rounded-full transition-[width] duration-300 ease-linear"
          style={{ width: `${share * 100}%`, background: done ? 'rgb(var(--color-success))' : 'rgb(var(--color-ink))' }}
        />
      </div>
    </div>
  )
}
