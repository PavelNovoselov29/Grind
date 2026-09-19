// =============================================================
//  Rozbor tréninku — karta se známkou, cvikem po cviku, varováními
//  a přehledem stagnace. Data počítá src/lib/sessionReview.js.
// =============================================================
import { ChartIcon, TrophyIcon } from './icons'

const UP = '#22c55e'
const DOWN = '#ef4444'
const FLAT = '#9ca3af'

const COLORS = { up: UP, down: DOWN, same: FLAT, new: 'rgb(var(--color-accent))' }
const ARROWS = { up: '▲', down: '▼', same: '=', new: '★' }

export default function SessionReview({ review }) {
  if (!review) return null

  const dv = Math.round(review.volumeDeltaPct)

  return (
    <section className="card space-y-4 text-left">
      {/* Hlavička: známka + jednořádkový verdikt */}
      <div className="flex items-center gap-4">
        <div
          className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border"
          style={{
            borderColor: `${scoreColor(review.score)}55`,
            background: `${scoreColor(review.score)}14`,
          }}
        >
          <span
            className="text-2xl font-black leading-none tabular-nums"
            style={{ color: scoreColor(review.score) }}
          >
            {review.score}
          </span>
          <span className="mt-0.5 text-[9px] uppercase tracking-wide text-gray-500">score</span>
        </div>
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-wide text-gray-500">Session review</p>
          <p className="font-bold leading-tight text-white">{review.headline}</p>
          <p className="mt-1 text-xs text-gray-400">
            Total load {Math.round(review.volumeNow).toLocaleString('en')} kg
            {review.volumePrev > 0 && (
              <span style={{ color: dv > 0 ? UP : dv < 0 ? DOWN : FLAT }}>
                {' '}
                ({dv > 0 ? '+' : ''}
                {dv}% vs last)
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Cvik po cviku — co se stalo s nejlepší sérií */}
      <ul className="space-y-1.5">
        {review.items.map((i) => (
          <li key={i.name} className="flex items-start gap-2 text-sm">
            <span
              className="mt-0.5 w-4 shrink-0 text-center text-xs font-bold"
              style={{ color: COLORS[i.verdict] }}
            >
              {ARROWS[i.verdict]}
            </span>
            <span className="min-w-0 flex-1">
              <span className="font-semibold text-white">{i.name}</span>
              <span className="block text-xs text-gray-400">{i.note}</span>
            </span>
            {i.verdict !== 'new' && (
              <span
                className="shrink-0 text-xs font-semibold tabular-nums"
                style={{ color: COLORS[i.verdict] }}
              >
                {i.deltaPct > 0 ? '+' : ''}
                {i.deltaPct.toFixed(1)}%
              </span>
            )}
          </li>
        ))}
      </ul>

      {/* Na co si dát pozor */}
      {review.watch.length > 0 && (
        <div className="rounded-xl border border-line bg-bg/40 p-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-400">
            <ChartIcon size={13} /> Watch out
          </p>
          <ul className="space-y-2">
            {review.watch.map((w, idx) => (
              <li key={`${w.name}-${idx}`} className="text-xs leading-snug text-gray-300">
                <span className="font-semibold text-white">{w.name}:</span> {w.text}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Stagnace — kde rekord drží moc dlouho */}
      {review.plateaus.length > 0 && (
        <div className="rounded-xl border border-line bg-bg/40 p-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-400">
            <TrophyIcon size={13} /> Plateau
          </p>
          <ul className="space-y-1">
            {review.plateaus.map((p) => (
              <li key={p.name} className="text-xs leading-snug text-gray-300">
                <span className="font-semibold text-white">{p.name}</span> — no new best for{' '}
                {p.sessions} session{p.sessions > 1 ? 's' : ''}
                {p.weeks > 0 && ` (${p.weeks} week${p.weeks > 1 ? 's' : ''})`}. Change something:
                rep range, machine, or rest.
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function scoreColor(score) {
  if (score >= 80) return UP
  if (score >= 60) return '#f59e0b'
  return DOWN
}
