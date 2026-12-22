// Týdenní přehled příjmu kalorií — posledních 7 dní vs. denní cíl.
// Nejdřív závěr slovy (průměr, o kolik je to od cíle, kolik dní vyšlo),
// teprve potom graf. Data počítá z food logu.
import { useMemo } from 'react'
import { Bar, BarChart, LabelList, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from 'recharts'

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// Pásmo „v cíli": 85–110 % denního cíle. Stejné jako dřív, jen pojmenované.
const LOW = 0.85
const HIGH = 1.1

function localKey(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const fmt = (n) => Math.round(n).toLocaleString('en')

// Závěr větou. Stav říkají slova, ne barva sloupců.
function summary({ avg, logged, inGoal, target }) {
  const days = `${logged} logged ${logged === 1 ? 'day' : 'days'}`
  if (!target) return `Average ${fmt(avg)} kcal over ${days}. Set a daily goal to compare against it.`
  const diff = avg - target
  const r = avg / target
  const where =
    r > HIGH
      ? `${fmt(diff)} kcal over your goal`
      : r < LOW
        ? `${fmt(-diff)} kcal under your goal`
        : 'close to your goal'
  return `Average ${fmt(avg)} kcal over ${days}, ${where} of ${fmt(target)}. On target ${inGoal} of ${logged} ${logged === 1 ? 'day' : 'days'}.`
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

    // Den bez záznamu není „0 kcal" — do průměru se nepočítá.
    const loggedDays = days.filter((d) => d.kcal > 0)
    const avg = loggedDays.length
      ? Math.round(loggedDays.reduce((s, d) => s + d.kcal, 0) / loggedDays.length)
      : 0
    const inGoal = target
      ? loggedDays.filter((d) => d.kcal / target >= LOW && d.kcal / target <= HIGH).length
      : 0
    return { data: days, avg, inGoal, logged: loggedDays.length }
  }, [log, target])

  if (logged === 0) return null // nic k zobrazení, dokud nejsou data

  const max = Math.max(target, ...data.map((d) => d.kcal))

  return (
    <section aria-labelledby="nutrition-trend-title">
      <h2 id="nutrition-trend-title" className="sec-title">
        Last 7 days
      </h2>
      <p className="mt-1 text-sm text-ink2 tabular-nums">
        {logged < 3
          ? // Z jednoho či dvou dnů se průměr nedá brát vážně — říct to rovnou.
            `Only ${logged} ${logged === 1 ? 'day' : 'days'} logged this week (average ${fmt(avg)} kcal). Log a few more days for a useful average.`
          : summary({ avg, logged, inGoal, target })}
      </p>

      {/* Graf opakuje čísla z věty výš, čtečce stačí věta.
          Barvy jdou přes CSS třídy, ne přes atributy fill/stroke: var() se
          v atributech SVG nevyhodnotí a prvky by zůstaly černé (v tmavém
          tématu neviditelné). */}
      <div
        className="mt-3 [&_.recharts-cartesian-axis-line]:stroke-line [&_.recharts-rectangle]:fill-ink [&_.recharts-reference-line-line]:stroke-ink2 [&_.recharts-text]:fill-ink2 [&_.recharts-label]:stroke-bg [&_.recharts-label]:[paint-order:stroke] [&_.recharts-label]:[stroke-width:4px]"
        aria-hidden="true"
      >
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={data} margin={{ top: 20, right: 0, left: 0, bottom: 0 }}>
            <XAxis
              dataKey="label"
              tick={{ fontSize: '0.765rem' }}
              tickLine={false}
                            interval={0}
            />
            {/* Osa Y je schovaná: hodnoty jsou napsané přímo nad sloupci,
                takže mřížka ani stupnice nejsou potřeba. */}
            <YAxis hide domain={[0, Math.ceil((max * 1.05) / 100) * 100]} />
            {target > 0 && (
              <ReferenceLine
                y={target}
                strokeDasharray="4 4"
                ifOverflow="extendDomain"
              />
            )}
            <Bar
              dataKey="kcal"
              radius={[4, 4, 0, 0]}
              maxBarSize={36}
              isAnimationActive={false}
            >
              <LabelList
                dataKey="kcal"
                position="top"
                formatter={(v) => (v > 0 ? v : '')}
                fontSize="0.765rem"
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {target > 0 && (
        <p className="mt-1 text-xs text-ink2 tabular-nums">Dashed line: your goal, {fmt(target)} kcal.</p>
      )}
    </section>
  )
}
