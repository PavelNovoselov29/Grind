// Grafy progresu — objem na trénink a frekvence tréninků po týdnech.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuth } from '../context/AuthContext'
import { listWorkouts } from '../lib/backend'
import { DumbbellIcon, ChartIcon, TrophyIcon } from './icons'
import { getUnit, toUnit } from '../lib/units'

// Společné gradienty pro sloupce (v barvě tématu + zlatý akcent).
function ChartDefs() {
  return (
    <defs>
      <linearGradient id="barAccent" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="rgb(var(--color-accent))" />
        <stop offset="100%" stopColor="rgb(var(--color-accent-dim))" />
      </linearGradient>
      <linearGradient id="barGold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fcd34d" />
        <stop offset="100%" stopColor="#f59e0b" />
      </linearGradient>
    </defs>
  )
}

const TOOLTIP_STYLE = {
  background: 'rgb(var(--color-card))',
  border: '1px solid rgb(var(--color-line))',
  borderRadius: 12,
  color: '#fff',
  boxShadow: '0 8px 24px -12px #000',
}

// Pondělí daného týdne (kvůli seskupení po týdnech).
function mondayOf(date) {
  const d = new Date(date)
  const day = (d.getDay() + 6) % 7 // pondělí = 0
  d.setDate(d.getDate() - day)
  d.setHours(0, 0, 0, 0)
  return d
}
const dm = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

export default function ProgressCharts() {
  const { user } = useAuth()
  const userId = user?.id // efekty potřebují jen id, ne celý objekt
  const [workouts, setWorkouts] = useState([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    if (!userId) return
    listWorkouts(userId).then(({ data }) => {
      setWorkouts(data || [])
      setLoading(false)
    })
  }, [userId])

  if (loading) return <p className="text-gray-400">Loading…</p>
  // Prázdný stav není jen hlášení „nic tu není" — má jednu cestu dál,
  // aby se z něj dalo odejít klepnutím, ne přes spodní lištu.
  if (workouts.length === 0)
    return (
      <div className="card flex flex-col items-center gap-3 py-10 text-center">
        <ChartIcon size={32} className="text-gray-600" />
        <p className="font-semibold text-gray-300">Nothing to chart yet</p>
        <p className="max-w-[16rem] text-xs leading-relaxed text-gray-500">
          Volume per session and weekly frequency show up here after your first finished workout.
        </p>
        <button onClick={() => navigate('/dashboard')} className="btn-primary mt-1 px-5 text-sm">
          Start a workout
        </button>
      </div>
    )

  // Chronologicky (listWorkouts vrací nejnovější první → otočíme).
  const chrono = [...workouts].reverse()

  // 1) Objem na posledních (až 10) tréninků.
  const volumeData = chrono.slice(-10).map((w) => ({
    label: dm(new Date(w.finished_at)),
    // Název nese informaci, kterou datum nemá: dva tréninky ze stejného
    // dne měly na ose dvakrát „20.9." a nešlo poznat Upper od Loweru —
    // u appky postavené na splitu zrovna to, co člověk hledá.
    name: w.name || 'Workout',
    volume: Math.round(toUnit(w.total_volume)),
  }))

  // 2) Počet tréninků za posledních 8 týdnů (i s nulami).
  const nowMonday = mondayOf(new Date())
  const weekData = []
  for (let i = 7; i >= 0; i--) {
    const wkStart = new Date(nowMonday)
    wkStart.setDate(wkStart.getDate() - i * 7)
    const count = workouts.filter(
      (w) => mondayOf(w.finished_at).getTime() === wkStart.getTime()
    ).length
    weekData.push({ label: dm(wkStart), workouts: count })
  }

  // Souhrnná čísla.
  const totalVolume = workouts.reduce((s, w) => s + (Number(w.total_volume) || 0), 0)
  const totalXp = workouts.reduce((s, w) => s + (Number(w.xp_earned) || 0), 0)

  return (
    <div className="space-y-5">
      {/* Souhrn */}
      <section className="grid grid-cols-3 gap-3">
        <Mini icon={<DumbbellIcon size={16} />} label="Workouts" value={workouts.length} />
        <Mini icon={<ChartIcon size={16} />} label="Lifted" value={getUnit() === 'lb' ? `${Math.round(toUnit(totalVolume) / 1000)}k lb` : `${Math.round(totalVolume / 1000)} t`} />
        <Mini icon={<TrophyIcon size={16} />} label="Total XP" value={totalXp} gold />
      </section>

      {/* Graf objemu */}
      <section className="card">
        <h3 className="mb-3 text-sm font-semibold text-white">
          Volume per workout ({getUnit()})
        </h3>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={volumeData}>
            <ChartDefs />
            <CartesianGrid strokeDasharray="3 3" stroke="#ffffff14" vertical={false} />
            <XAxis dataKey="label" stroke="#888" fontSize={11} tickLine={false} axisLine={false} />
            <YAxis stroke="#888" fontSize={11} width={40} tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              cursor={{ fill: '#ffffff0a' }}
              separator=": "
              labelFormatter={(label, payload) => {
                const p = payload?.[0]?.payload
                return p ? `${p.name} · ${p.label}` : label
              }}
              formatter={(v) => [`${v.toLocaleString('en')} ${getUnit()}`, 'Volume']}
            />
            <Bar dataKey="volume" fill="url(#barAccent)" radius={[6, 6, 0, 0]} maxBarSize={34} />
          </BarChart>
        </ResponsiveContainer>
      </section>

      {/* Graf frekvence */}
      <section className="card">
        <h3 className="mb-3 text-sm font-semibold text-white">
          Workouts per week
        </h3>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={weekData}>
            <ChartDefs />
            <CartesianGrid strokeDasharray="3 3" stroke="#ffffff14" vertical={false} />
            <XAxis dataKey="label" stroke="#888" fontSize={11} tickLine={false} axisLine={false} />
            <YAxis stroke="#888" fontSize={11} width={28} allowDecimals={false} tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              cursor={{ fill: '#ffffff0a' }}
              separator=": "
              labelFormatter={(label) => `Week of ${label}`}
              formatter={(v) => [v, v === 1 ? 'workout' : 'workouts']}
            />
            <Bar dataKey="workouts" fill="url(#barAccent)" radius={[6, 6, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </section>
    </div>
  )
}

function Mini({ icon, label, value, gold }) {
  return (
    <div className="card flex flex-col items-center gap-1 py-3 text-center">
      <span className={gold ? 'text-gold' : 'text-accent'}>{icon}</span>
      <p className={`text-lg font-bold leading-none ${gold ? 'text-gold' : 'text-white'}`}>{value}</p>
      <p className="text-[0.65rem] text-gray-500">{label}</p>
    </div>
  )
}
