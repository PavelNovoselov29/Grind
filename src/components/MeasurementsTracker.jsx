// Míry těla — obvody (pas, hrudník, biceps, stehno, boky) v čase.
// Nahoře poslední hodnoty a vývoj vybrané míry (věta + graf), pod tím
// formulář na nový záznam a historie. Data drží backend.
import { useEffect, useId, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { getMeasurements, addMeasurement, deleteMeasurement } from '../lib/backend'
import { TrashIcon } from './icons'
import ConfirmSheet from './ConfirmSheet'
import { SeriesChart } from './ProgressCharts'
import { changeSentence, formatDay, formatDayShort, trimNum } from '../lib/progressSummary'

// Sledované míry (klíč = pole v datech, label = popisek v appce).
const FIELDS = [
  { key: 'waist', label: 'Waist' },
  { key: 'chest', label: 'Chest' },
  { key: 'arm', label: 'Biceps' },
  { key: 'thigh', label: 'Thigh' },
  { key: 'hips', label: 'Hips' },
]

const FIRST_PAGE = 5

export default function MeasurementsTracker() {
  const { user } = useAuth()
  const userId = user?.id // efekty potřebují jen id, ne celý objekt
  const formId = useId()
  const [log, setLog] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [metric, setMetric] = useState('waist') // míra zobrazená v grafu
  const [askDelete, setAskDelete] = useState(null) // datum měření k smazání
  const [showAll, setShowAll] = useState(false)

  function reload() {
    return getMeasurements(user.id).then(({ data }) => setLog(data || []))
  }

  useEffect(() => {
    if (!userId) return
    getMeasurements(userId).then(({ data }) => {
      setLog(data || [])
      setLoading(false)
    })
  }, [userId])

  async function save(e) {
    e?.preventDefault()
    setError('')
    setSaving(true)
    // Desetinná čárka → tečka; tvar odesílaných dat se nemění.
    const clean = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, String(v).replace(',', '.')]))
    const { error } = await addMeasurement(user.id, clean)
    setSaving(false)
    if (error) {
      setError(error.message || 'Couldn’t save the measurements. Try again.')
      return
    }
    setForm({})
    await reload()
  }

  // Potvrzení ve vlastním UI, ne systémovým confirm().
  async function remove(date) {
    setAskDelete(null)
    await deleteMeasurement(user.id, date)
    await reload()
  }

  // Poslední známá hodnota + změna od první pro každou míru.
  const summary = useMemo(() => {
    return FIELDS.map((f) => {
      const withVal = log.filter((e) => e[f.key] != null)
      if (withVal.length === 0) return { ...f, current: null }
      const current = withVal[withVal.length - 1][f.key]
      const first = withVal[0]
      const change = Math.round((current - first[f.key]) * 10) / 10
      return { ...f, current, change, since: withVal.length > 1 ? first.date : null }
    })
  }, [log])

  // Řada pro vybranou míru (jen dny, kde hodnota je).
  const series = useMemo(() => log.filter((e) => e[metric] != null), [log, metric])
  const sentence = useMemo(
    () =>
      changeSentence(
        series.map((e) => ({ date: e.date, value: e[metric] })),
        { unit: 'cm', flat: 0.5, need: 'measurements', minPoints: 2 }
      ),
    [series, metric]
  )

  if (loading) return <p className="text-ink2">Loading…</p>

  const now = new Date()
  const known = summary.filter((s) => s.current != null)
  const metricLabel = FIELDS.find((f) => f.key === metric).label
  const chartData = series.map((e) => ({
    x: formatDayShort(e.date),
    y: Number(e[metric]),
    title: formatDay(e.date, now),
    detail: `${metricLabel} ${trimNum(e[metric], 1)} cm`,
  }))
  const entries = [...log].reverse()
  const visible = showAll ? entries : entries.slice(0, FIRST_PAGE)

  return (
    <section>
      <h2 className="sec-title">Measurements</h2>

      {known.length === 0 ? (
        <p className="mt-1 text-base text-ink2">
          Nothing measured yet. Log a circumference below to follow it over time.
        </p>
      ) : (
        <>
          {/* Poslední hodnoty jako řádky seznamu, ne mřížka dlaždic. */}
          <dl className="mt-2">
            {known.map((s) => (
              <div key={s.key} className="flex flex-wrap items-baseline gap-x-3 border-t border-line py-2 first:border-t-0">
                <dt className="flex-1 whitespace-nowrap text-ink">{s.label}</dt>
                <dd className="order-last w-full text-sm text-ink2 tabular-nums empty:hidden">
                  {s.since && s.change !== 0
                    ? `${s.change > 0 ? '+' : '−'}${trimNum(Math.abs(s.change), 1)} cm since ${formatDay(s.since, now)}`
                    : ''}
                </dd>
                <dd className="shrink-0 whitespace-nowrap text-right font-semibold text-ink tabular-nums">{trimNum(s.current, 1)} cm</dd>
              </div>
            ))}
          </dl>

          {/* Vývoj jedné míry: výběr čipy, věta, graf. */}
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Measurement to chart">
            {FIELDS.map((f) => (
              <button
                key={f.key}
                onClick={() => setMetric(f.key)}
                aria-pressed={metric === f.key}
                className={`chip ${metric === f.key ? 'chip-on' : ''}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-base text-ink">
            {series.length === 0 ? `No ${metricLabel.toLowerCase()} measurements yet.` : `${metricLabel}: ${sentence.text}`}
          </p>
          {chartData.length >= 2 && (
            <div className="mt-3">
              <SeriesChart data={chartData} label={`${metricLabel}, cm`} format={(v) => trimNum(v, 1)} height={180} />
            </div>
          )}
        </>
      )}

      <form onSubmit={save} className="mt-6">
        <h3 className="text-base font-bold text-ink">Log measurements, cm</h3>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {FIELDS.map((f) => (
            <div key={f.key}>
              <label htmlFor={`${formId}-${f.key}`} className="mb-1 block text-sm text-ink2">
                {f.label}
              </label>
              <input
                id={`${formId}-${f.key}`}
                className="input tabular-nums"
                type="text"
                inputMode="decimal"
                value={form[f.key] ?? ''}
                onChange={(e) =>
                  setForm((s) => ({ ...s, [f.key]: e.target.value.replace(/[^0-9.,]/g, '').slice(0, 6) }))
                }
              />
            </div>
          ))}
        </div>
        <button type="submit" disabled={saving} className="btn-secondary mt-4 w-full">
          {saving ? 'Saving…' : 'Save measurements'}
        </button>
        {error && (
          <p className="mt-2 text-sm text-danger" role="alert">
            {error}
          </p>
        )}
        <p className="mt-2 text-sm text-ink2">
          Fill in only what you measure. Empty fields are ignored. One entry per day.
        </p>
      </form>

      {entries.length > 0 && (
        <div className="mt-6">
          <h3 className="text-base font-bold text-ink">Past measurements</h3>
          <ul className="mt-1">
            {visible.map((e) => (
              <li key={e.date} className="row">
                <span className="min-w-0 flex-1">
                  <span className="block text-ink">{formatDay(e.date, now)}</span>
                  <span className="block break-words text-sm text-ink2 tabular-nums">
                    {FIELDS.filter((f) => e[f.key] != null)
                      .map((f) => `${f.label} ${trimNum(e[f.key], 1)}`)
                      .join(' · ')}
                  </span>
                </span>
                <button
                  onClick={() => setAskDelete(e.date)}
                  className="btn-icon -mr-3"
                  aria-label={`Delete measurements from ${formatDay(e.date, now)}`}
                >
                  <TrashIcon size={18} />
                </button>
              </li>
            ))}
          </ul>
          {entries.length > FIRST_PAGE && (
            <button onClick={() => setShowAll((v) => !v)} aria-expanded={showAll} className="btn-text -ml-3">
              {showAll ? 'Show fewer' : `Show all ${entries.length} entries`}
            </button>
          )}
        </div>
      )}

      {askDelete && (
        <ConfirmSheet
          title="Delete these measurements?"
          note={`Everything measured on ${formatDay(askDelete, now)} will be removed. This cannot be undone.`}
          confirmLabel="Delete measurements"
          onConfirm={() => remove(askDelete)}
          onCancel={() => setAskDelete(null)}
        />
      )}
    </section>
  )
}
