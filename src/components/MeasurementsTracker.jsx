// Míry těla — obvody (pas, hrudník, biceps, stehno, boky) v čase.
// Zadáš aktuální hodnoty, uloží se datovaný snapshot; graf ukáže vývoj
// vybrané míry. Data drží backend (localStorage).
import { useEffect, useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuth } from '../context/AuthContext'
import { getMeasurements, addMeasurement, deleteMeasurement } from '../lib/backend'
import { fmtDay } from '../lib/dates'
import { TrashIcon } from './icons'
import ConfirmSheet from './ConfirmSheet'

// Sledované míry (klíč = pole v datech, label = český popisek).
const FIELDS = [
  { key: 'waist', label: 'Waist' },
  { key: 'chest', label: 'Chest' },
  { key: 'arm', label: 'Biceps' },
  { key: 'thigh', label: 'Thigh' },
  { key: 'hips', label: 'Hips' },
]

const TOOLTIP_STYLE = {
  background: 'rgb(var(--color-card))',
  border: '1px solid rgb(var(--color-line))',
  borderRadius: 12,
  color: '#fff',
  boxShadow: '0 8px 24px -12px #000',
}

function dm(iso) {
  const d = new Date(iso)
  return `${d.getDate()}.${d.getMonth() + 1}.`
}

export default function MeasurementsTracker() {
  const { user } = useAuth()
  const userId = user?.id // efekty potřebují jen id, ne celý objekt
  const [log, setLog] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [metric, setMetric] = useState('waist') // míra zobrazená v grafu
  const [askDelete, setAskDelete] = useState(null) // datum měření k smazání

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

  async function save() {
    setError('')
    setSaving(true)
    const { error } = await addMeasurement(user.id, form)
    setSaving(false)
    if (error) {
      setError(error.message)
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
      const first = withVal[0][f.key]
      const change = Math.round((current - first) * 10) / 10
      return { ...f, current, change }
    })
  }, [log])

  // Data grafu pro vybranou míru (jen dny, kde hodnota je).
  const chartData = useMemo(
    () =>
      log
        .filter((e) => e[metric] != null)
        .map((e) => ({ label: dm(e.date), hodnota: e[metric] })),
    [log, metric]
  )

  const hasAny = summary.some((s) => s.current != null)

  if (loading) return <p className="text-gray-400">Loading…</p>

  return (
    <>
    <div className="space-y-5">
      {/* Zadání měr */}
      <section className="card space-y-3">
        <label className="text-sm font-medium text-gray-300">Log measurements (cm)</label>
        <div className="grid grid-cols-2 gap-2">
          {FIELDS.map((f) => (
            <div key={f.key}>
              <label className="mb-1 block text-xs text-gray-500">{f.label}</label>
              <input
                className="input py-2 text-center"
                type="number"
                inputMode="decimal"
                placeholder="–"
                value={form[f.key] ?? ''}
                onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))}
              />
            </div>
          ))}
        </div>
        <button onClick={save} disabled={saving} className="btn-primary w-full">
          {saving ? 'Saving…' : 'Save measurements'}
        </button>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <p className="text-xs text-gray-500">
          Fill in only what you measure — empty fields are ignored. One entry per day.
        </p>
      </section>

      {!hasAny ? (
        <div className="card py-10 text-center text-gray-400">
          <p>No measurements yet.</p>
          <p className="mt-1 text-xs text-gray-500">Log your circumferences and track them over time.</p>
        </div>
      ) : (
        <>
          {/* Souhrn posledních hodnot */}
          <section className="grid grid-cols-2 gap-3">
            {summary
              .filter((s) => s.current != null)
              .map((s) => (
                <div key={s.key} className="card text-center">
                  <p className="text-xs uppercase tracking-wide text-gray-500">{s.label}</p>
                  <p className="text-xl font-bold text-white">{s.current} cm</p>
                  {s.change !== 0 && (
                    <p
                      className="text-xs font-semibold"
                      style={{ color: s.change > 0 ? '#f59e0b' : '#34d399' }}
                    >
                      {s.change > 0 ? '+' : ''}
                      {s.change} cm
                    </p>
                  )}
                </div>
              ))}
          </section>

          {/* Graf vybrané míry */}
          <section className="card">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Over time</h3>
              <select
                className="rounded-lg border border-line bg-bg px-2 py-1 text-sm text-white outline-none"
                value={metric}
                onChange={(e) => setMetric(e.target.value)}
              >
                {FIELDS.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            {chartData.length === 0 ? (
              <p className="py-8 text-center text-sm text-gray-500">
                No data for this measurement yet.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={chartData} margin={{ top: 5, right: 6, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="mFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="rgb(var(--color-accent))" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="rgb(var(--color-accent))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff14" vertical={false} />
                  <XAxis dataKey="label" stroke="#888" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis
                    stroke="#888"
                    fontSize={11}
                    width={46}
                    domain={['dataMin - 2', 'dataMax + 2']}
                    tickCount={5}
                    tickFormatter={(v) => Math.round(v)}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ stroke: '#ffffff22' }} />
                  <Area
                    type="monotone"
                    dataKey="hodnota"
                    stroke="rgb(var(--color-accent))"
                    strokeWidth={2.5}
                    fill="url(#mFill)"
                    dot={{ r: 3, fill: 'rgb(var(--color-accent))' }}
                    activeDot={{ r: 5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </section>

          {/* Historie záznamů */}
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-white">Entries</h3>
            {[...log].reverse().map((e) => (
              <div key={e.date} className="card flex items-center justify-between py-2.5">
                <div className="min-w-0">
                  <p className="text-sm text-gray-400">
                    {fmtDay(e.date)}
                  </p>
                  <p className="truncate text-xs text-gray-500">
                    {FIELDS.filter((f) => e[f.key] != null)
                      .map((f) => `${f.label} ${e[f.key]}`)
                      .join(' · ')}
                  </p>
                </div>
                <button
                  onClick={() => setAskDelete(e.date)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:text-red-400"
                  aria-label="Delete entry"
                >
                  <TrashIcon size={15} />
                </button>
              </div>
            ))}
          </section>
        </>
      )}
    </div>

      {askDelete && (
        <ConfirmSheet
          title="Delete these measurements?"
          note={`Everything logged on ${askDelete} will be removed.`}
          confirmLabel="Delete"
          onConfirm={() => remove(askDelete)}
          onCancel={() => setAskDelete(null)}
        />
      )}
    </>
  )
}
