// Sledování tělesné váhy — rychlé přidání dnešní váhy, graf v čase a
// seznam záznamů. Data drží backend (localStorage), nejnovější váha se
// propisuje i do profilu (kvůli rankům síly).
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
import { getBodyweightLog, addBodyweight, deleteBodyweight } from '../lib/backend'
import { fmtDay } from '../lib/dates'
import { TrashIcon } from './icons'
import ConfirmSheet from './ConfirmSheet'
import { fmtWeight, fromUnit, getUnit, toUnit, withUnit } from '../lib/units'

const TOOLTIP_STYLE = {
  background: 'rgb(var(--color-card))',
  border: '1px solid rgb(var(--color-line))',
  borderRadius: 12,
  color: '#fff',
  boxShadow: '0 8px 24px -12px #000',
}

// "d.m." z data "YYYY-MM-DD".
function dm(iso) {
  const d = new Date(iso)
  return `${d.getDate()}.${d.getMonth() + 1}.`
}

export default function BodyweightTracker() {
  const { user } = useAuth()
  const userId = user?.id // efekty potřebují jen id, ne celý objekt
  const [log, setLog] = useState([])
  const [loading, setLoading] = useState(true)
  const [value, setValue] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [askDelete, setAskDelete] = useState(null) // datum záznamu k smazání

  function reload() {
    return getBodyweightLog(user.id).then(({ data }) => setLog(data || []))
  }

  useEffect(() => {
    if (!userId) return
    getBodyweightLog(userId).then(({ data }) => {
      const l = data || []
      setLog(l)
      // Předvyplň poslední známou váhou (rychlá úprava).
      if (l.length) setValue(fmtWeight(l[l.length - 1].weight))
      setLoading(false)
    })
  }, [userId])

  async function add() {
    setError('')
    const w = Math.round(fromUnit(value) * 100) / 100
    if (!w || w <= 0) {
      setError('Enter a valid weight.')
      return
    }
    setSaving(true)
    const { error } = await addBodyweight(user.id, w)
    setSaving(false)
    if (error) {
      setError(error.message)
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

  const chartData = useMemo(
    () => log.map((e) => ({ label: dm(e.date), weight: toUnit(e.weight) })),
    [log]
  )

  // Souhrn: aktuální, změna od začátku.
  const current = log.length ? log[log.length - 1].weight : null
  const first = log.length ? log[0].weight : null
  const change = current != null && first != null ? Math.round((current - first) * 10) / 10 : 0

  if (loading) return <p className="text-gray-400">Loading…</p>

  return (
    <>
    <div className="space-y-5">
      {/* Rychlé přidání */}
      <section className="card space-y-3">
        <label className="text-sm font-medium text-gray-300">Log today’s weight ({getUnit()})</label>
        <div className="flex gap-2">
          <input
            className="input flex-1 text-center text-lg font-bold"
            type="number"
            inputMode="decimal"
            placeholder="e.g. 80.5"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          <button onClick={add} disabled={saving} className="btn-primary shrink-0 px-5">
            {saving ? '…' : 'Add'}
          </button>
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <p className="text-xs text-gray-500">
          One entry per day — logging again overwrites today’s value.
        </p>
      </section>

      {log.length === 0 ? (
        <div className="card py-10 text-center text-gray-400">
          <p>No entries yet.</p>
          <p className="mt-1 text-xs text-gray-500">Log your weight and a chart appears!</p>
        </div>
      ) : (
        <>
          {/* Souhrn */}
          <section className="grid grid-cols-2 gap-3">
            <div className="card text-center">
              <p className="text-xs uppercase tracking-wide text-gray-500">Current</p>
              <p className="text-2xl font-bold text-white">{withUnit(current)}</p>
            </div>
            <div className="card text-center">
              <p className="text-xs uppercase tracking-wide text-gray-500">Total change</p>
              <p
                className="text-2xl font-bold"
                style={{ color: change > 0 ? '#f59e0b' : change < 0 ? '#34d399' : '#fff' }}
              >
                {change > 0 ? '+' : ''}
                {withUnit(change)}
              </p>
            </div>
          </section>

          {/* Graf */}
          <section className="card">
            <h3 className="mb-3 text-sm font-semibold text-white">Weight over time</h3>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={chartData} margin={{ top: 5, right: 6, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="bwFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="rgb(var(--color-accent))" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="rgb(var(--color-accent))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff14" vertical={false} />
                <XAxis dataKey="label" stroke="#888" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="#888"
                  fontSize={11}
                  width={48}
                  domain={['dataMin - 1', 'dataMax + 1']}
                  tickCount={5}
                  tickFormatter={(v) => v.toFixed(1)}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ stroke: '#ffffff22' }} />
                <Area
                  type="monotone"
                  dataKey="weight"
                  stroke="rgb(var(--color-accent))"
                  strokeWidth={2.5}
                  fill="url(#bwFill)"
                  dot={{ r: 3, fill: 'rgb(var(--color-accent))' }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </section>

          {/* Seznam záznamů (nejnovější první) */}
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-white">Entries</h3>
            {[...log].reverse().map((e) => (
              <div
                key={e.date}
                className="card flex items-center justify-between py-2.5"
              >
                <span className="text-sm text-gray-400">
                  {fmtDay(e.date)}
                </span>
                <span className="flex items-center gap-3">
                  <span className="font-semibold text-white">{withUnit(e.weight)}</span>
                  <button
                    onClick={() => setAskDelete(e.date)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 hover:text-red-400"
                    aria-label="Delete entry"
                  >
                    <TrashIcon size={15} />
                  </button>
                </span>
              </div>
            ))}
          </section>
        </>
      )}
    </div>

      {askDelete && (
        <ConfirmSheet
          title="Delete this weigh-in?"
          note={`${askDelete} will be removed from your weight history.`}
          confirmLabel="Delete"
          onConfirm={() => remove(askDelete)}
          onCancel={() => setAskDelete(null)}
        />
      )}
    </>
  )
}
