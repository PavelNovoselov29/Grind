// Týdenní přehled příjmu kalorií — sloupcový graf posledních 7 dní vs. denní cíl,
// s průměrem a počtem dní „v cíli". Data počítá z food logu (localStorage).
import { useMemo } from 'react'
import {
  Bar,
  BarChart,
  Cell,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const TOOLTIP_STYLE = {
  background: 'rgb(var(--color-card))',
  border: '1px solid rgb(var(--color-line))',
  borderRadius: 12,
  color: '#fff',
  boxShadow: '0 8px 24px -12px #000',
}

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function localKey(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// Barva sloupce podle poměru k cíli: nad = červená, v pásmu = zelená, málo = akcent.
function barColor(kcal, goal) {
  if (kcal === 0) return '#ffffff18'
  if (goal <= 0) return 'rgb(var(--color-accent))'
  const r = kcal / goal
  if (r > 1.1) return '#ef4444'
  if (r >= 0.85) return '#34d399'
  return 'rgb(var(--color-accent))'
}

export default function NutritionTrend({ log, goal }) {
  const target = Number(goal?.calories) || 0

  const { data, avg, inGoal, logged } = useMemo(() => {
    // Součet kalorií za jednotlivé dny.
    const byDay = {}
    for (const f of log) byDay[f.date] = (byDay[f.date] || 0) + (Number(f.kcal) || 0)

    const days = []
    const today = new Date()
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(today.getDate() - i)
      const key = localKey(d)
      days.push({ label: WD[d.getDay()], key, kcal: Math.round(byDay[key] || 0) })
    }

    const loggedDays = days.filter((d) => d.kcal > 0)
    const avg = loggedDays.length
      ? Math.round(loggedDays.reduce((s, d) => s + d.kcal, 0) / loggedDays.length)
      : 0
    const inGoal = target
      ? loggedDays.filter((d) => d.kcal / target >= 0.85 && d.kcal / target <= 1.1).length
      : 0
    return { data: days, avg, inGoal, logged: loggedDays.length }
  }, [log, target])

  if (logged === 0) return null // nic k zobrazení, dokud nejsou data

  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">Last 7 days</h3>
        <div className="flex gap-4 text-right">
          <div>
            <p className="text-[0.65rem] uppercase tracking-wide text-gray-500">Average</p>
            <p className="text-sm font-bold text-white">{avg} kcal</p>
          </div>
          <div>
            <p className="text-[0.65rem] uppercase tracking-wide text-gray-500">Days on target</p>
            <p className="text-sm font-bold text-white">
              {inGoal}
              <span className="text-gray-500">/{logged}</span>
            </p>
          </div>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={180}>
        <BarChart data={data} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#ffffff14" vertical={false} />
          <XAxis dataKey="label" stroke="#888" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis stroke="#888" fontSize={11} width={44} tickLine={false} axisLine={false} />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            cursor={{ fill: '#ffffff0a' }}
            formatter={(v) => [`${v} kcal`, 'Intake']}
          />
          {target > 0 && (
            <ReferenceLine
              y={target}
              stroke="#888"
              strokeDasharray="4 4"
              label={{ value: `cíl ${target}`, fill: '#888', fontSize: 10, position: 'insideTopRight' }}
            />
          )}
          <Bar dataKey="kcal" radius={[4, 4, 0, 0]} maxBarSize={38} isAnimationActive={false}>
            {data.map((d) => (
              <Cell key={d.key} fill={barColor(d.kcal, target)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </section>
  )
}
