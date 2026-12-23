// Statistiky → Progress: objem na trénink a tréninky po týdnech.
// Každý oddíl říká závěr nejdřív větou (počítá ji lib/progressSummary.js)
// a teprve pod ní je graf jako doklad. Dřív tu byly jen dva grafy bez
// popisu a člověk si musel trend odhadnout sám.
//
// Soubor zároveň nese společný graf `SeriesChart` pro všechny obrazovky
// se statistikou (cvik, váha, míry), ať vypadají a chovají se stejně.
import LoadError from './LoadError'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts'
import { useAuth } from '../context/AuthContext'
import { listWorkouts } from '../lib/backend'
import { formatDay, formatDayShort, volumeSummary, frequencySummary, trimNum } from '../lib/progressSummary'

// Barvy grafu jdou přes tokeny, takže sedí ve všech osmi tématech.
// Hlavní řada je inkoust, ne akcent: akcent znamená „ťukni sem".
const INK = 'rgb(var(--color-ink))'
const INK2 = 'rgb(var(--color-ink2))'
const INK3 = 'rgb(var(--color-ink3))'
const LINE = 'rgb(var(--color-line))'
// Podklad pod grafem (grafy leží přímo na stránce, ne v kartě).
const SURFACE = 'rgb(var(--color-bg))'

// Šířku měříme sami místo ResponsiveContainer z Recharts. Ten graf
// vyprázdní, kdykoli kontejner na okamžik změří nulovou šířku — přesně to
// dělá snímek celé stránky (okno se při něm krátce smrskne na 4×4 px),
// a proto byly na snímcích „před" oba grafy prázdné. Tady se nulová
// (nesmyslně malá) šířka ignoruje a překresluje se jen při skutečné změně.
function useWidth() {
  const ref = useRef(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => {
      const w = Math.floor(el.getBoundingClientRect().width)
      setWidth((prev) => (w < 40 || prev === w ? prev : w))
    }
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width]
}

// Písmo v grafu je SVG a samo s Dynamic Type neroste. Velikost proto
// bereme z kořene stránky (13/17 rem = „Podpis" z design systému).
function useChartFont() {
  const [px] = useState(() => {
    if (typeof window === 'undefined') return 13
    const root = parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 17
    return Math.round(root * 0.765)
  })
  return px
}

// Značky osy Y: nejvýš čtyři, na kroku 1 / 2 / 2,5 / 5 × 10ⁿ, a vždy
// obalí celá data (první ≤ minimum, poslední ≥ maximum).
function niceTicks(lo, hi) {
  const range = hi - lo || Math.max(Math.abs(hi) * 0.1, 1)
  const raw = range / 3
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((x) => x >= raw)
  const first = Math.floor(lo / step) * step
  const out = []
  for (let v = first; v < hi + step - 1e-9; v += step) out.push(Math.round(v * 1000) / 1000)
  if (out.length < 2) out.push(Math.round((first + step) * 1000) / 1000)
  return out
}

// Přesná hodnota při dotyku. Vlastní obsah místo výchozího okna Recharts,
// které má bílé pozadí a vlastní písmo.
function Tip({ active, payload }) {
  const p = active && payload?.[0]?.payload
  if (!p) return null
  return (
    <div className="rounded-lg border border-line bg-raised px-3 py-2">
      <p className="text-xs text-ink2">{p.title}</p>
      <p className="text-sm font-bold tabular-nums text-ink">{p.detail}</p>
    </div>
  )
}

// Jeden graf pro celou appku.
//   data:  [{ x, y, title, detail, muted }] — x popisek osy, title/detail
//          text v okně při dotyku, muted = vedlejší sloupec (rozjetý týden)
//   kind:  'bar' (pár hodnot, každá má číslo nad sloupcem, osa Y není)
//          'line' (vývoj v čase, osa Y podle dat, popsaný poslední bod)
export function SeriesChart({ data, kind = 'line', label, format = (v) => trimNum(v), height = 200 }) {
  const [ref, width] = useWidth()
  const fs = useChartFont()
  const tick = { fill: INK2, fontSize: fs }
  const h = Math.round(height + (fs - 13) * 4)
  const last = data.length - 1

  let chart = null
  if (width > 0 && kind === 'bar') {
    chart = (
      <BarChart width={width} height={h} data={data} margin={{ top: fs + 10, right: 0, left: 0, bottom: 0 }}>
        <XAxis
          dataKey="x"
          tick={tick}
          tickLine={false}
          axisLine={{ stroke: LINE }}
          interval="preserveStartEnd"
          minTickGap={6}
          height={fs + 14}
        />
        <Tooltip content={<Tip />} cursor={{ fill: 'rgb(var(--color-ink) / 0.07)' }} isAnimationActive={false} />
        <Bar dataKey="y" fill={INK} radius={[4, 4, 0, 0]} maxBarSize={34} minPointSize={2} isAnimationActive={false}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.muted ? INK3 : INK} />
          ))}
          <LabelList dataKey="y" position="top" formatter={format} fill={INK2} fontSize={fs} />
        </Bar>
      </BarChart>
    )
  } else if (width > 0) {
    const ys = data.map((d) => d.y)
    const lo = Math.min(...ys)
    const hi = Math.max(...ys)
    // Osa podle dat, ne od nuly: u váhy 80–84 kg by od nuly byla rovná čára.
    // Meze se zaokrouhlí na „hezký" krok, ať na ose nestojí 62.47.
    const ticks = niceTicks(lo, hi)
    const yWidth = Math.round(fs * (Math.max(...ticks.map((t) => format(t).length)) * 0.6 + 0.9))
    // Popisek posledního bodu stojí vpravo vedle čáry, na vlastním místě —
    // nad bodem se u kolísavé řady (váha) kryl s čárou.
    const endRoom = Math.round(format(data[last].y).length * fs * 0.62 + 14)
    chart = (
      <LineChart width={width} height={h + 8} data={data} margin={{ top: 10, right: endRoom, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={LINE} />
        <XAxis
          dataKey="x"
          tick={tick}
          tickLine={false}
          axisLine={{ stroke: LINE }}
          interval="preserveStartEnd"
          minTickGap={24}
          // Odstup popisků od osy: nejnižší číslo osy Y a popisek posledního
          // bodu jinak s velkým písmem seděly přímo na datech pod osou.
          tickMargin={8}
          height={fs + 22}
        />
        <YAxis
          domain={[ticks[0], ticks[ticks.length - 1]]}
          ticks={ticks}
          tick={tick}
          tickLine={false}
          axisLine={false}
          width={yWidth}
          tickFormatter={format}
        />
        <Tooltip content={<Tip />} cursor={{ stroke: INK3, strokeWidth: 1 }} isAnimationActive={false} />
        <Line
          type="monotone"
          dataKey="y"
          stroke={INK}
          strokeWidth={2}
          // Body jen u krátké řady; u stovky záznamů by splynuly v tlustou čáru.
          dot={data.length <= 30 ? { r: 3, fill: INK, stroke: SURFACE, strokeWidth: 1.5 } : false}
          activeDot={{ r: 5, fill: INK, stroke: SURFACE, strokeWidth: 2 }}
          isAnimationActive={false}
        >
          {/* Popsaný je jen poslední bod — číslo u každého by se překrývalo. */}
          <LabelList
            dataKey="y"
            content={({ x, y, index, value }) =>
              index === last ? (
                <g>
                  <circle cx={x} cy={y} r={4.5} fill={INK} stroke={SURFACE} strokeWidth={2} />
                  <text
                    x={x + 9}
                    y={y}
                    dominantBaseline="central"
                    textAnchor="start"
                    fill={INK}
                    fontSize={fs}
                    fontWeight={700}
                  >
                    {format(value)}
                  </text>
                </g>
              ) : null
            }
          />
        </Line>
      </LineChart>
    )
  }

  return (
    <figure className="m-0">
      <figcaption className="text-xs text-ink2">{label}</figcaption>
      {/* Pevná výška i před změřením šířky, ať obsah pod grafem neposkočí. */}
      <div ref={ref} className="mt-1 w-full" style={{ height: h }}>
        {chart}
      </div>
    </figure>
  )
}

// Oddíl statistiky: nadpis, závěr větou, pod ním graf (nebo nic, když je
// dat málo — věta to řekne sama).
export function Insight({ title, text, children }) {
  return (
    <section>
      <h2 className="sec-title">{title}</h2>
      <p className="mt-1 text-base text-ink">{text}</p>
      {children && <div className="mt-3">{children}</div>}
    </section>
  )
}

export default function ProgressCharts() {
  const { user } = useAuth()
  const userId = user?.id // efekty potřebují jen id, ne celý objekt
  const [workouts, setWorkouts] = useState([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const navigate = useNavigate()

  useEffect(() => {
    if (!userId) return
    listWorkouts(userId).then(({ data, error }) => {
      setWorkouts(data || [])
      setFailed(Boolean(error) && !data)
      setLoading(false)
    })
  }, [userId, attempt])

  if (loading) return <p className="text-ink2">Loading…</p>
  if (failed) return <LoadError onRetry={() => { setLoading(true); setAttempt((n) => n + 1) }} />
  // Prázdný stav má jednu cestu dál, aby se z něj dalo odejít klepnutím.
  if (workouts.length === 0)
    return (
      <section>
        <h2 className="sec-title">Nothing to chart yet</h2>
        <p className="mt-1 text-base text-ink2">
          Volume per workout and your weekly rhythm show up here after your first finished workout.
        </p>
        <button onClick={() => navigate('/workout/active')} className="btn-primary mt-4 w-full">
          Start a workout
        </button>
      </section>
    )

  const now = new Date()
  const volume = volumeSummary(workouts)
  const frequency = frequencySummary(workouts, now)

  // Posledních (až 10) tréninků zleva doprava; listWorkouts vrací nejnovější první.
  const volumeData = workouts
    .slice(0, 10)
    .reverse()
    .map((w) => {
      const v = Math.round(Number(w.total_volume) || 0)
      return {
        x: formatDayShort(w.finished_at),
        y: v,
        // Název nese to, co datum nemá: dva tréninky z jednoho dne nebo
        // Upper proti Loweru — u appky postavené na splitu to člověk hledá.
        title: `${w.name || 'Workout'} · ${formatDay(w.finished_at, now)}`,
        detail: `${v.toLocaleString('en')} kg`,
      }
    })

  const weekData = frequency.weeks.map((w) => ({
    x: w.current ? 'Now' : formatDayShort(w.start),
    y: w.count,
    muted: w.current,
    title: w.current ? 'This week so far' : `Week of ${formatDay(w.start, now)}`,
    detail: `${w.count} ${w.count === 1 ? 'workout' : 'workouts'}`,
  }))

  const totalVolume = workouts.reduce((s, w) => s + (Number(w.total_volume) || 0), 0)
  const totalXp = workouts.reduce((s, w) => s + (Number(w.xp_earned) || 0), 0)
  // Tuny až od tisíce kil — „0 t lifted" po prvním tréninku by znělo jako výsměch.
  const lifted =
    totalVolume >= 1000 ? `${totalVolume >= 100000 ? Math.round(totalVolume / 1000).toLocaleString('en') : trimNum(totalVolume / 1000, 1)} t` : `${Math.round(totalVolume)} kg`

  return (
    <div className="space-y-8">
      {/* Souhrn jedním řádkem místo tří stejných dlaždic. */}
      <p className="text-sm text-ink2 tabular-nums">
        {workouts.length.toLocaleString('en')} {workouts.length === 1 ? 'workout' : 'workouts'} · {lifted} lifted ·{' '}
        {totalXp.toLocaleString('en')} XP
      </p>

      <Insight title="Volume" text={volume.text}>
        {workouts.length >= 2 && (
          <SeriesChart
            kind="bar"
            data={volumeData}
            label={`Last ${volumeData.length} workouts, tonnes lifted`}
            format={(v) => trimNum(v / 1000)}
          />
        )}
      </Insight>

      <Insight title="Workouts per week" text={frequency.text}>
        {frequency.enough && (
          <SeriesChart kind="bar" data={weekData} label="Last 8 full weeks and this one" format={(v) => String(v)} height={170} />
        )}
      </Insight>
    </div>
  )
}
