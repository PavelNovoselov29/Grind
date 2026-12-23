// =============================================================
//  Rozbor tréninku — verdikt slovy, cvik po cviku, varování a
//  přehled stagnace. Data počítá src/lib/sessionReview.js.
//
//  Bez vlastního rámečku: stojí uvnitř souhrnu i detailu tréninku a
//  karta v kartě by jen přidala čáry. Směr změny říká slovo („up",
//  „down"), barva ho jen podtrhuje — sama o sobě by nestačila.
// =============================================================

import { VERDICT } from '../lib/verdict'

const kg = (n) => (Math.round(n * 10) / 10).toString().replace(/\.0$/, '')


// Cvik s vlastní vahou má váhu 0 — „0 kg × 8" by vypadalo jako chyba.
const best = (n) => (Number(n.weight) > 0 ? `${kg(n.weight)} kg × ${n.reps}` : `${n.reps} reps`)

// „+2.5 kg, +1 rep" — o kolik se nejlepší série pohnula.
function change(i) {
  const parts = []
  if (i.dWeight) parts.push(`${i.dWeight > 0 ? '+' : '−'}${kg(Math.abs(i.dWeight))} kg`)
  if (i.dReps) parts.push(`${i.dReps > 0 ? '+' : '−'}${Math.abs(i.dReps)} ${Math.abs(i.dReps) === 1 ? 'rep' : 'reps'}`)
  return parts.join(', ')
}

// showAdded=false pro souhrn hned po tréninku — přírůstky tam mají vlastní
// oddíl a tady by se jen zopakovaly. V historii (WorkoutDetail) je ale
// rozbor jediné místo, kde se o nich člověk dozví, tak tam zůstávají.
// summary=true (hned po tréninku): bez titulku a řádku o objemu — srovnání
// s minulým tréninkem stojí o kus výš a dvě věty o tomtéž si odporovaly
// („95 % less volume" vedle „Held the line").
// showItems=false (detail tréninku): směr změny je už v nadpisu každého
// cviku, seznam by cviky vypsal podruhé.
// Skóre 0–100 se počítá dál, ale neukazuje: číslo bez vysvětlení nic neříká.
export default function SessionReview({ review, showAdded = true, summary = false, showItems = true }) {
  if (!review) return null

  const dv = Math.round(review.volumeDeltaPct)
  const added = showAdded ? [...(review.added?.weight || []).map((a) => `${a.name} +${kg(a.delta)} kg`), ...(review.added?.reps || []).map((a) => `${a.name} +${a.delta} ${a.delta === 1 ? 'rep' : 'reps'}`)] : []

  return (
    <div className="text-left">
      <h2 className="sec-title">{summary ? 'Exercise by exercise' : 'Session review'}</h2>
      {!summary && (
        <p className="mt-2 text-base text-ink">
          {review.headline}
          {review.volumePrev > 0 && !/[.!?]$/.test(review.headline) && '.'}
          {review.volumePrev > 0 && (
            <span className="text-ink2 tabular-nums">
              {' '}
              Total load {dv > 0 ? '+' : dv < 0 ? '−' : ''}
              {Math.abs(dv)}% vs last time.
            </span>
          )}
        </p>
      )}

      {added.length > 0 && (
        <p className="mt-3 text-sm text-ink">
          <span className="font-semibold">Added:</span> {added.join(' · ')}
        </p>
      )}

      {/* Cvik po cviku — co se stalo s nejlepší sérií */}
      {showItems && (
      <ul className="mt-3">
        {review.items.map((i, idx) => {
          const v = VERDICT[i.verdict] || VERDICT.same
          return (
            <li key={`${i.name}-${idx}`} className="flex items-start gap-3 border-t border-line py-3">
              <span className="min-w-0 flex-1">
                <span className="block break-words font-semibold text-ink">{i.name}</span>
                <span className="block text-sm text-ink2 tabular-nums">
                  {/* Když se nic nezměnilo (nebo je cvik poprvé), promluví celá věta. */}
                  {i.dWeight || i.dReps ? `${change(i)} → ${best(i.now)}` : i.verdict === 'same' ? best(i.now) : i.verdict === 'new' && i.now ? `${best(i.now)} · first time` : i.note}
                </span>
              </span>
              <span className={`shrink-0 text-right text-sm font-semibold tabular-nums ${v.cls}`}>
                {v.label}
                {i.verdict !== 'new' && i.deltaPct !== 0 && (
                  <span className="block font-normal">
                    {i.deltaPct > 0 ? '+' : '−'}
                    {Math.abs(i.deltaPct).toFixed(1)}%
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      )}

      {/* Na co si dát pozor */}
      {review.watch.length > 0 && (
        <div className="mt-6">
          <h3 className="text-base font-bold text-ink">Worth a look</h3>
          <ul className="mt-2 space-y-2">
            {review.watch.map((w, idx) => (
              <li key={`${w.name}-${idx}`} className="text-sm text-ink2">
                <span className="font-semibold text-ink">{w.name}:</span> {w.text}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Stagnace — kde rekord drží moc dlouho */}
      {review.plateaus.length > 0 && (
        <div className="mt-6">
          <h3 className="text-base font-bold text-ink">Plateau</h3>
          <ul className="mt-2 space-y-2">
            {review.plateaus.map((p, idx) => (
              <li key={`${p.name}-${idx}`} className="text-sm text-ink2">
                <span className="font-semibold text-ink">{p.name}:</span> no new best for {p.sessions} session
                {p.sessions > 1 ? 's' : ''}
                {p.weeks > 0 && ` (${p.weeks} week${p.weeks > 1 ? 's' : ''})`}. Change something: rep range, machine, or rest.
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
