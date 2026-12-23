// Tělesná váha ve Statistikách → Body: jen shrnutí a cesta do trackeru.
//
// Dřív tu byl druhý, vlastní tracker (syrový graf, pole, seznam s košem)
// nad stejnými daty jako obrazovka /weight — a každý říkal něco jiného
// („Down 3.4 kg" proti „Trend 81.6"). Teď je tracker jeden: tady se ukáže
// poslední váha a trend spočítané STEJNÝMI funkcemi jako na /weight
// (lib/weightTrend, texty lib/weightTexts) a zápis i historie jsou tam.
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getBodyweightLog } from '../lib/backend'
import { analyzeWeight, dayKeyFromDate } from '../lib/weightTrend'
import { readLogResponse } from '../lib/weightLog'
import { formatDayRelative, formatKg, LOAD_ERROR_TITLE, LOG_BUTTON, rangeText, staleText, statusTitle } from '../lib/weightTexts'

// „today" / „yesterday" uprostřed věty malým písmenem, jiný den s předložkou.
function dayInSentence(key, today) {
  const text = formatDayRelative(key, today)
  return text === 'Today' || text === 'Yesterday' ? text.toLowerCase() : `on ${text}`
}

export default function BodyweightTracker() {
  const { user } = useAuth()
  const userId = user?.id // efekt potřebuje jen id, ne celý objekt
  const navigate = useNavigate()
  // null = načítá se; { kind: 'error' } = načtení selhalo (ne „žádné záznamy")
  const [read, setRead] = useState(null)

  useEffect(() => {
    if (!userId) return
    let alive = true
    getBodyweightLog(userId)
      .catch(() => null)
      .then((res) => {
        if (alive) setRead(readLogResponse(res))
      })
    return () => {
      alive = false
    }
  }, [userId])

  const today = dayKeyFromDate(new Date())
  const analysis = useMemo(
    () => (read && read.kind !== 'error' ? analyzeWeight(read.log || [], { today }) : null),
    [read, today]
  )

  let text
  let detail = null
  if (!read) {
    text = 'Loading…'
  } else if (!analysis) {
    text = `${LOAD_ERROR_TITLE}. Open the weight tracker to try again.`
  } else if (!analysis.last) {
    text = 'No weigh-ins yet. Log your weight and the trend shows up in the weight tracker.'
  } else {
    const { last } = analysis
    text = `Last weigh-in ${formatKg(last.weight)} kg, ${dayInSentence(last.date, today)}. Trend ${last.trend.toFixed(1)} kg.`
    // Stejný závěr jako nahoře na /weight — jen když ho tracker opravdu má.
    if (analysis.state === 'ready') detail = `${statusTitle(analysis)}, ${rangeText(analysis.range)}.`
    else if (analysis.state === 'stale') detail = staleText(analysis.daysSinceLast)
  }

  return (
    <section aria-busy={!read}>
      <h2 className="sec-title">Body weight</h2>
      <p className="mt-1 break-words text-base text-ink tabular-nums">{text}</p>
      {detail && <p className="mt-1 break-words text-sm text-ink2 tabular-nums">{detail}</p>}
      <button onClick={() => navigate('/weight')} className="btn-secondary mt-4 w-full">
        Open weight tracker
      </button>
      {/* Zápis vede rovnou do listu trackeru — stejná cesta jako z úvodní obrazovky. */}
      <button onClick={() => navigate('/weight', { state: { log: true } })} className="btn-text mt-1 w-full">
        {LOG_BUTTON}
      </button>
    </section>
  )
}
