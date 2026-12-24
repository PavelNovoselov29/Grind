// Graf váhy na obrazovce Weight.
//   bledé tečky  = jednotlivá vážení (jen dny, kdy se člověk opravdu zvážil),
//   výrazná čára = trend, hlavní prvek grafu.
// Výřez období a měřítka os počítá chartView() v lib/weightLog (čistá funkce
// s testy) — tady se jen kreslí.
import { Component, useMemo, useState } from 'react'
import { CartesianGrid, ComposedChart, Line, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CHART_PERIODS, chartDayKey, chartView, defaultChartPeriod } from '../lib/weightLog'
import { getUnit } from '../lib/units'
import {
  CHART_EMPTY,
  CHART_FAILED,
  CHART_ONE_ENTRY,
  CHART_PERIOD_EMPTY,
  CHART_PERIOD_GROUP,
  CHART_TITLE,
  chartSummary,
  formatDayFull,
  formatDayShort,
  formatKg,
  formatTrend,
  formatMonthYear,
  LEGEND_DAILY,
  LEGEND_TREND,
  PERIOD_LABELS,
  PERIOD_NAMES,
} from '../lib/weightTexts'

// Rozměry a barvy kresby. Barvy jdou z tokenů tématu, ať graf sedí ve všech
// osmi tématech; popisky os dědí barvu textu (currentColor).
const CHART_HEIGHT = 228 // včetně pásu s popisky osy X
const Y_AXIS_WIDTH = 40
const TREND_WIDTH = 2.5
const ACCENT = 'rgb(var(--color-accent))'
const SURFACE = 'rgb(var(--color-card))'
const GRID = 'rgb(var(--color-line))'
const DOT = 'rgb(255 255 255 / 0.4)'
const DOT_ACTIVE = 'rgb(255 255 255 / 0.95)'
const CURSOR = 'rgb(255 255 255 / 0.28)'
const AXIS_TICK = { fill: 'currentColor', fontSize: 11 }
const CHART_MARGIN = { top: 10, right: 20, bottom: 0, left: 0 }
// Čára trendu se kreslí NAD tečkami vážení (Recharts dává tečky výš než čáry).
const Z_TREND = 700
const Z_TREND_END = 800
// Značka konce trendu: plná tečka s prstencem v barvě karty, aby ji bylo vidět
// i přes tečky vážení.
const TREND_END_DOT = { r: 4, fill: ACCENT, stroke: SURFACE, strokeWidth: 2 }

// Poloměr tečky podle toho, kolik jich je vidět — rok dat nesmí slít v pás.
function dotRadius(count) {
  if (count <= 45) return 3
  return count <= 120 ? 2 : 1.25
}

// Bublina po dotyku: datum, váha toho dne a trend. Hodnoty jsou výrazné,
// popisky tlumené; u každé řádky značka stejného tvaru jako v grafu.
function ChartTooltip({ active, payload }) {
  const row = active && payload && payload.length ? payload[0].payload : null
  if (!row) return null
  return (
    <div className="rounded-xl border border-line bg-bg/95 px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-gray-300">{formatDayFull(row.date)}</p>
      <p className="mt-1.5 flex items-center gap-2">
        <span aria-hidden="true" className="flex w-3 justify-center">
          <span className="h-1.5 w-1.5 rounded-full bg-white/50" />
        </span>
        <span className="font-bold tabular-nums text-white">{formatKg(row.weight)} {getUnit()}</span>
        <span className="text-gray-400">{LEGEND_DAILY}</span>
      </p>
      <p className="mt-1 flex items-center gap-2">
        <span aria-hidden="true" className="h-0.5 w-3 rounded-full bg-accent" />
        <span className="font-bold tabular-nums text-white">{formatTrend(row.trend)} {getUnit()}</span>
        <span className="text-gray-400">{LEGEND_TREND}</span>
      </p>
    </div>
  )
}

// Kdyby knihovna grafů na nějakých datech spadla, nesmí vzít s sebou celou
// obrazovku — zápis váhy a historie musí fungovat dál.
class ChartBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (this.state.failed) return <Placeholder>{CHART_FAILED}</Placeholder>
    return this.props.children
  }
}

function Placeholder({ children }) {
  return <p className="flex min-h-[120px] items-center justify-center px-4 text-center text-sm text-gray-400">{children}</p>
}

// series — celá řada z analyzeWeight (platné záznamy s trendem)
// today  — klíč dnešního dne (pravý okraj grafu)
export default function WeightChart({ series, today }) {
  const [period, setPeriod] = useState(() => defaultChartPeriod(series, today))
  const view = useMemo(() => chartView(series, period, today), [series, period, today])
  const last = series.length ? series[series.length - 1] : null
  const lastVisible = view.points.length ? view.points[view.points.length - 1] : null

  return (
    <section className="card" aria-labelledby="weight-chart-title">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="weight-chart-title" className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
          {CHART_TITLE}
        </h2>
        {last && (
          <p className="text-lg font-bold leading-none text-white">
            {formatTrend(last.trend)} <span className="text-xs font-semibold text-gray-400">{getUnit()}</span>
          </p>
        )}
      </div>

      {!last ? (
        <Placeholder>{CHART_EMPTY}</Placeholder>
      ) : (
        <>
          <div role="radiogroup" aria-label={CHART_PERIOD_GROUP} className="mt-3 grid grid-cols-4 gap-1 rounded-xl border border-line p-1">
            {CHART_PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={period === p.id}
                aria-label={PERIOD_NAMES[p.id]}
                onClick={() => setPeriod(p.id)}
                className={`min-h-[44px] rounded-lg text-sm font-semibold transition ${
                  period === p.id ? 'bg-white/10 text-white' : 'text-gray-400'
                }`}
              >
                {PERIOD_LABELS[p.id]}
              </button>
            ))}
          </div>

          {view.points.length === 0 ? (
            <Placeholder>{CHART_PERIOD_EMPTY}</Placeholder>
          ) : (
            <ChartBoundary key={`${period}:${series.length}`}>
              {/* Pro čtečku je graf jeden obrázek s textovým shrnutím; jednotlivé
                  hodnoty má v seznamu History pod grafem. pan-y: svislý tah
                  posouvá stránku, vodorovný jede prstem po grafu. */}
              <div
                role="img"
                aria-label={chartSummary(period, view.points)}
                className="mt-3 tabular-nums text-gray-400 [touch-action:pan-y]"
              >
                {/* Vnitřek je pro čtečku skrytý — jinak by procházela stovky teček. */}
                <div aria-hidden="true">
                  <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
                    <ComposedChart data={view.points} margin={CHART_MARGIN} accessibilityLayer={false}>
                      <CartesianGrid stroke={GRID} vertical={false} />
                      <XAxis
                        dataKey="day"
                        type="number"
                        domain={view.xDomain}
                        ticks={view.xTicks}
                        interval={0}
                        tickFormatter={(day) => (view.longSpan ? formatMonthYear(chartDayKey(day)) : formatDayShort(chartDayKey(day)))}
                        tick={AXIS_TICK}
                        tickLine={false}
                        axisLine={false}
                        tickMargin={8}
                      />
                      <YAxis
                        type="number"
                        domain={view.yDomain}
                        ticks={view.yTicks}
                        interval={0}
                        tickFormatter={(kg) => (getUnit() === 'lb' ? formatTrend(kg) : kg.toFixed(view.yDecimals))}
                        tick={AXIS_TICK}
                        tickLine={false}
                        axisLine={false}
                        width={Y_AXIS_WIDTH}
                      />
                      <Tooltip content={<ChartTooltip />} cursor={{ stroke: CURSOR, strokeWidth: 1 }} isAnimationActive={false} />
                      <Line
                        dataKey="weight"
                        stroke="none"
                        dot={{ r: dotRadius(view.points.length), fill: DOT, stroke: 'none' }}
                        activeDot={{ r: 4, fill: DOT_ACTIVE, stroke: SURFACE, strokeWidth: 2 }}
                        isAnimationActive={false}
                      />
                      <Line
                        dataKey="trend"
                        type="monotone"
                        stroke={ACCENT}
                        strokeWidth={TREND_WIDTH}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        // Jediný bod knihovna nakreslí tečkou i s dot={false} (čára z jednoho
                        // bodu by nebyla vidět) — ať tedy vypadá stejně jako konec trendu.
                        dot={view.points.length === 1 ? TREND_END_DOT : false}
                        activeDot={TREND_END_DOT}
                        isAnimationActive={false}
                        zIndex={Z_TREND}
                      />
                      {lastVisible && view.points.length > 1 && (
                        <ReferenceDot x={lastVisible.day} y={lastVisible.trend} {...TREND_END_DOT} zIndex={Z_TREND_END} />
                      )}
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </ChartBoundary>
          )}

          {view.points.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-400">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-white/40" />
                {LEGEND_DAILY}
              </span>
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-0.5 w-4 rounded-full bg-accent" />
                {LEGEND_TREND}
              </span>
            </div>
          )}
          {series.length === 1 && <p className="mt-2 text-xs text-gray-400">{CHART_ONE_ENTRY}</p>}
        </>
      )}
    </section>
  )
}
