// Sledování tělesné váhy ve Statistikách → Body: věta o vývoji, graf,
// rychlé zapsání dnešní váhy a seznam záznamů. Data drží backend,
// nejnovější váha se propisuje i do profilu (kvůli rankům síly).
// Podrobný tracker s trendem a cílem je samostatná obrazovka /weight.
import { useEffect, useId, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { getBodyweightLog, addBodyweight, deleteBodyweight } from '../lib/backend'
import { TrashIcon } from './icons'
import ConfirmSheet from './ConfirmSheet'
import { SeriesChart } from './ProgressCharts'
import { changeSentence, formatDay, formatDayShort, trimNum } from '../lib/progressSummary'

// Kolik záznamů se ukáže, než člověk požádá o všechny. Při denním vážení
// je jich za rok přes tři sta.
const FIRST_PAGE = 7

export default function BodyweightTracker() {
  const { user } = useAuth()
  const userId = user?.id // efekty potřebují jen id, ne celý objekt
  const inputId = useId()
  const [log, setLog] = useState([])
  const [loading, setLoading] = useState(true)
  const [value, setValue] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [askDelete, setAskDelete] = useState(null) // datum záznamu k smazání
  const [showAll, setShowAll] = useState(false)

  function reload() {
    return getBodyweightLog(user.id).then(({ data }) => setLog(data || []))
  }

  useEffect(() => {
    if (!userId) return
    getBodyweightLog(userId).then(({ data }) => {
      const l = data || []
      setLog(l)
      // Předvyplň poslední známou váhou (rychlá úprava).
      if (l.length) setValue(String(l[l.length - 1].weight))
      setLoading(false)
    })
  }, [userId])

  async function add(e) {
    e?.preventDefault()
    setError('')
    // Čárka je na české klávesnici běžnější než tečka.
    const w = Number(String(value).replace(',', '.'))
    if (!w || w <= 0) {
      setError('Enter your weight in kilograms, for example 80.5.')
      return
    }
    setSaving(true)
    const { error } = await addBodyweight(user.id, w)
    setSaving(false)
    if (error) {
      setError(error.message || 'Couldn’t save the weight. Try again.')
      return
    }
    await reload()
  }

  // Potvrzení řeší vlastní list (viz ConfirmSheet) — confirm() prohlížeče
  // v Capacitoru zablokuje celé webview.
  async function remove(date) {
    setAskDelete(null)
    await deleteBodyweight(user.id, date)
    await reload()
  }

  const now = new Date()
  const summary = useMemo(
    () =>
      changeSentence(
        log.map((e) => ({ date: e.date, value: e.weight })),
        // 0,3 kg je běžné denní kolísání — menší rozdíl se jako změna nehlásí.
        { unit: 'kg', flat: 0.3, need: 'weigh-ins' }
      ),
    [log]
  )
  const chartData = useMemo(() => {
    const t = new Date()
    return log.map((e) => ({
      x: formatDayShort(e.date),
      y: Number(e.weight),
      title: formatDay(e.date, t),
      detail: `${trimNum(e.weight, 1)} kg`,
    }))
  }, [log])

  if (loading) return <p className="text-ink2">Loading…</p>

  const current = log.length ? log[log.length - 1] : null
  const entries = [...log].reverse()
  const visible = showAll ? entries : entries.slice(0, FIRST_PAGE)

  return (
    <section>
      <h2 className="sec-title">Body weight</h2>
      {/* Závěr slovy, bez hodnocení: jestli je pokles dobře, ví jen uživatel. */}
      <p className="mt-1 text-base text-ink">
        {current
          ? `${trimNum(current.weight, 1)} kg on ${formatDay(current.date, now)}. ${summary.text}`
          : 'No weigh-ins yet. Log your weight below and the trend shows up here.'}
      </p>

      {chartData.length >= 2 && (
        <div className="mt-3">
          <SeriesChart data={chartData} label="Weight per weigh-in, kg" format={(v) => trimNum(v, 1)} />
        </div>
      )}

      <form onSubmit={add} className="mt-4">
        <label htmlFor={inputId} className="block text-sm font-semibold text-ink">
          Today’s weight, kg
        </label>
        <div className="mt-2 flex gap-2">
          <input
            id={inputId}
            className="input min-w-0 flex-1 text-lg font-bold tabular-nums"
            type="text"
            inputMode="decimal"
            placeholder="80.5"
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 6))}
            aria-describedby={`${inputId}-hint`}
          />
          <button type="submit" disabled={saving} className="btn-secondary shrink-0">
            {saving ? 'Saving…' : 'Log weight'}
          </button>
        </div>
        {error && (
          <p className="mt-2 text-sm text-danger" role="alert">
            {error}
          </p>
        )}
        <p id={`${inputId}-hint`} className="mt-2 text-sm text-ink2">
          One entry per day. Logging again replaces today’s value.
        </p>
      </form>

      {entries.length > 0 && (
        <div className="mt-6">
          <h3 className="text-base font-bold text-ink">Weigh-ins</h3>
          <ul className="mt-1">
            {visible.map((e) => (
              <li key={e.date} className="row">
                <span className="min-w-0 flex-1 text-ink">{formatDay(e.date, now)}</span>
                <span className="shrink-0 font-semibold text-ink tabular-nums">{trimNum(e.weight, 1)} kg</span>
                <button
                  onClick={() => setAskDelete(e.date)}
                  className="btn-icon -mr-3"
                  aria-label={`Delete weigh-in from ${formatDay(e.date, now)}`}
                >
                  <TrashIcon size={18} />
                </button>
              </li>
            ))}
          </ul>
          {entries.length > FIRST_PAGE && (
            <button onClick={() => setShowAll((v) => !v)} aria-expanded={showAll} className="btn-text -ml-3">
              {showAll ? 'Show fewer' : `Show all ${entries.length} weigh-ins`}
            </button>
          )}
        </div>
      )}

      {askDelete && (
        <ConfirmSheet
          title="Delete this weigh-in?"
          note={`${formatDay(askDelete, now)}, ${trimNum(log.find((e) => e.date === askDelete)?.weight, 1)} kg, will be removed from your weight history. This cannot be undone.`}
          confirmLabel="Delete weigh-in"
          onConfirm={() => remove(askDelete)}
          onCancel={() => setAskDelete(null)}
        />
      )}
    </section>
  )
}
