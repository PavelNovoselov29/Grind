// Graf váhy na obrazovce Weight.
//   bledé tečky  = jednotlivá vážení (jen dny, kdy se člověk opravdu zvážil),
//   výrazná čára = trend, hlavní prvek grafu.
// Výřez období a měřítka os počítá chartView() v lib/weightLog (čistá funkce
// s testy) — tady se jen kreslí.
import { Component, useMemo, useState } from 'react'
import { CartesianGrid, ComposedChart, Line, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CHART_PERIODS, chartDayKey, chartView, defaultChartPeriod } from '../lib/weightLog'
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
  formatMonthYear,
  LEGEND_DAILY,
  LEGEND_TREND,
  PERIOD_LABELS,
  PERIOD_NAMES,
} from '../lib/weightTexts'

// Rozměry a barvy kresby. Barvy jdou z tokenů tématu, ať graf sedí v tmavém
// i světlém; popisky os dědí barvu textu (currentColor). Trend je barvou
// textu, ne akcentem — akcent na obrazovce patří jen tlačítku zápisu.
const CHART_HEIGHT = 248 // včetně pásu s popisky osy X
const TREND_WIDTH = 3
const TREND = 'rgb(var(--color-ink))'
const SURFACE = 'rgb(var(--color-bg))'
const GRID = 'rgb(var(--color-line))'
const DOT = 'rgb(var(--color-ink3))'
const CURSOR = 'rgb(var(--color-ink3))'
// Popisky os v rem: rostou s velikostí písma telefonu (13 px při výchozí).
const AXIS_TICK = { fill: 'currentColor', fontSize: '0.765rem' }
const Y_AXIS_WIDTH = 44
// Vpravo místo na půlku posledního popisku data — i při největším písmu.
const CHART_MARGIN = { top: 12, right: 28, bottom: 0, left: 0 }
// Čára trendu se kreslí NAD tečkami vážení (Recharts dává tečky výš než čáry).
const Z_TREND = 700
const Z_TREND_END = 800
// Značka konce trendu: plná tečka s prstencem v barvě karty, aby ji bylo vidět
// i přes tečky vážení.
const TREND_END_DOT = { r: 5, fill: TREND, stroke: SURFACE, strokeWidth: 2 }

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
    <div className="rounded-xl border border-line bg-raised px-3 py-2 text-sm">
      <p className="font-semibold text-ink">{formatDayFull(row.date)}</p>
      <p className="mt-2 flex items-center gap-2">
        <span aria-hidden="true" className="flex w-3 justify-center">
          <span className="h-2 w-2 rounded-full bg-ink3" />
        </span>
        <span className="font-bold tabular-nums text-ink">{formatKg(row.weight)} kg</span>
        <span className="text-ink2">{LEGEND_DAILY}</span>
      </p>
      <p className="mt-1 flex items-center gap-2">
        <span aria-hidden="true" className="h-1 w-3 rounded-full bg-ink" />
        <span className="font-bold tabular-nums text-ink">{row.trend.toFixed(1)} kg</span>
        <span className="text-ink2">{LEGEND_TREND}</span>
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
  return <p className="mt-2 text-base text-ink2">{children}</p>
}

// series — celá řada z analyzeWeight (platné záznamy s trendem)
// today  — klíč dnešního dne (pravý okraj grafu)
export default function WeightChart({ series, today }) {
  const [period, setPeriod] = useState(() => defaultChartPeriod(series, today))
  const view = useMemo(() => chartView(series, period, today), [series, period, today])
  const last = series.length ? series[series.length - 1] : null
  const lastVisible = view.points.length ? view.points[view.points.length - 1] : null

  return (
    <section className="mt-6 border-t border-line pt-4" aria-labelledby="weight-chart-title">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="weight-chart-title" className="sec-title">
          {CHART_TITLE}
        </h2>
        {last && (
          <p className="text-sm text-ink2">
            <span className="t-num text-3xl text-ink">{last.trend.toFixed(1)}</span> kg
          </p>
        )}
      </div>

      {!last ? (
        <Placeholder>{CHART_EMPTY}</Placeholder>
      ) : (
        <>
          <div role="group" aria-label={CHART_PERIOD_GROUP} className="mt-3 grid grid-cols-4 gap-2">
            {CHART_PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={period === p.id}
                aria-label={PERIOD_NAMES[p.id]}
                onClick={() => setPeriod(p.id)}
                className={`chip ${period === p.id ? 'chip-on' : ''}`}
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
              <div role="img" aria-label={chartSummary(period, view.points)} className="mt-3 tabular-nums text-ink2 [touch-action:pan-y]">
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
                        tickFormatter={(kg) => kg.toFixed(view.yDecimals)}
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
                        activeDot={{ r: 5, fill: DOT, stroke: SURFACE, strokeWidth: 2 }}
                        isAnimationActive={false}
                      />
                      <Line
                        dataKey="trend"
                        type="monotone"
                        stroke={TREND}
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
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink2">
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-ink3" />
                {LEGEND_DAILY}
              </span>
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className="h-1 w-4 rounded-full bg-ink" />
                {LEGEND_TREND}
              </span>
            </div>
          )}
          {series.length === 1 && <p className="mt-2 text-sm text-ink2">{CHART_ONE_ENTRY}</p>}
        </>
      )}
    </section>
  )
}
