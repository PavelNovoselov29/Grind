// =============================================================
//  HISTORIE SÉRIÍ — co jsem v téhle konkrétní sérii dával dřív.
//
//  Proč po sériích a ne jen "nejlepší výkon u cviku": první série se jede
//  do selhání čerstvý, čtvrtá už v nakumulované únavě. Porovnávat čtvrtou
//  s první nemá smysl — zajímá mě "co jsem dával ve DRUHÉ sérii minule".
//  Proto se tu přepíná podle čísla série a řádky jsou datum + váha × opáčka.
//
//  Ve stejném listu sedí i FORM RESET. Patří sem kontextově: rozhodnutí
//  "tahle historie už neplatí" se dělá přesně ve chvíli, kdy na ta stará
//  čísla koukáš.
// =============================================================
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { getSetHistory, setFormReset, clearFormReset } from '../lib/backend'
import { epley1RM } from '../lib/xp'
import { XIcon, TrophyIcon } from './icons'
import { formatDay } from '../lib/progressSummary'

const kg = (n) => (Math.round(n * 10) / 10).toString().replace(/\.0$/, '')

export default function SetHistorySheet({
  userId,
  exerciseName,
  initialSet = 0,
  formResetAt = null,
  onClose,
  onResetChange,
}) {
  const [history, setHistory] = useState(null) // null = ještě se načítá
  const [setIdx, setSetIdx] = useState(initialSet)
  const [askReset, setAskReset] = useState(false)
  const [busy, setBusy] = useState(false)
  // Lokální kopie — ať se stav resetu překreslí hned, bez čekání na rodiče.
  const [resetAt, setResetAt] = useState(formResetAt)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    let alive = true
    getSetHistory(userId, exerciseName).then((rows) => {
      if (alive) setHistory(rows || [])
    })
    return () => {
      alive = false
    }
  }, [userId, exerciseName])

  // Kolik sérií se u cviku kdy objevilo → tolik přepínačů.
  const maxSets = useMemo(
    () => (history || []).reduce((m, h) => Math.max(m, h.sets.length), 0),
    [history]
  )

  // Řádky pro vybranou sérii: jen tréninky, kde taková série vůbec byla.
  const rows = useMemo(() => {
    if (!history) return []
    return history
      .map((h) => {
        const s = h.sets[setIdx]
        if (!s) return null
        const e1rm = epley1RM(s.weight, s.reps)
        // Starší než form reset = jen informativně, do porovnání se nepočítá.
        const stale = resetAt ? h.date < resetAt : false
        return { date: h.date, weight: s.weight, reps: s.reps, e1rm, stale }
      })
      .filter(Boolean)
  }, [history, setIdx, resetAt])

  // Nejlepší platný výkon v téhle sérii (pro odznak) + baseline pro potvrzení.
  const best = useMemo(
    () => rows.filter((r) => !r.stale).reduce((m, r) => (!m || r.e1rm > m.e1rm ? r : m), null),
    [rows]
  )

  async function doReset() {
    setBusy(true)
    await setFormReset(userId, exerciseName)
    const now = new Date().toISOString()
    setResetAt(now)
    setAskReset(false)
    setBusy(false)
    onResetChange?.(exerciseName, now)
  }

  async function undoReset() {
    setBusy(true)
    await clearFormReset(userId, exerciseName)
    setResetAt(null)
    setBusy(false)
    onResetChange?.(exerciseName, null)
  }

  const now = new Date()

  // Portál do <body> ze stejného důvodu jako ConfirmSheet: uvnitř
  // .route-view by list skončil pod spodní lištou s hlavním tlačítkem.
  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 animate-fade-up"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="sheet flex max-h-[88vh] w-full max-w-md flex-col"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`Set history: ${exerciseName}`}
      >
        {/* Hlavička */}
        <div className="flex items-start gap-2 pl-4 pr-2 pt-4">
          <div className="min-w-0 flex-1 pt-1">
            <p className="break-words text-lg font-bold text-ink">{exerciseName}</p>
            <p className="text-sm text-ink2">Set by set, newest first</p>
          </div>
          <button onClick={onClose} className="btn-icon" aria-label="Close set history">
            <XIcon size={20} />
          </button>
        </div>

        {/* Přepínač série: čipy, vybraný výplní i tučností. */}
        {maxSets > 1 && (
          <div className="flex shrink-0 gap-2 overflow-x-auto px-4 pt-3" role="group" aria-label="Set number">
            {Array.from({ length: maxSets }, (_, i) => (
              <button
                key={i}
                onClick={() => setSetIdx(i)}
                aria-pressed={i === setIdx}
                className={`chip shrink-0 ${i === setIdx ? 'chip-on' : ''}`}
              >
                Set {i + 1}
              </button>
            ))}
          </div>
        )}

        {/* Řádky historie jako tabulka: čísla pod sebou se dají porovnat. */}
        <div className="mt-3 min-h-0 flex-1 overflow-y-auto border-t border-line px-4">
          {history === null && <p className="py-6 text-sm text-ink2">Loading…</p>}

          {history !== null && rows.length === 0 && (
            <p className="py-6 text-sm text-ink2">Nothing logged in set {setIdx + 1} yet.</p>
          )}

          {rows.length > 0 && (
            <table className="w-full border-collapse tabular-nums">
              <caption className="sr-only">
                Set {setIdx + 1} of {exerciseName}, newest first
              </caption>
              <thead>
                <tr className="text-xs text-ink2">
                  <th scope="col" className="py-2 text-left font-medium">Date</th>
                  <th scope="col" className="py-2 text-right font-medium">kg × reps</th>
                  <th scope="col" className="py-2 text-right font-medium">Est. 1RM</th>
                  <th scope="col" className="py-2 text-right font-medium">Change</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const isBest = best && r === best
                  // Porovnání s nejbližším starším výskytem téže série.
                  const older = rows[i + 1]
                  const diff = older ? r.e1rm - older.e1rm : 0
                  return (
                    // Série starší než form reset zůstávají čitelné, jen
                    // vedlejší barvou a s poznámkou — průhlednost by z nich
                    // udělala šedý text na šedém.
                    <tr key={`${r.date}-${i}`} className={`border-t border-line ${r.stale ? 'text-ink2' : 'text-ink'}`}>
                      <th scope="row" className="py-3 pr-2 text-left text-sm font-normal text-ink2">
                        {formatDay(r.date, now)}
                        {r.stale && <span className="block text-xs">before reset</span>}
                      </th>
                      <td className="py-3 text-right font-bold">
                        {kg(r.weight)} × {r.reps}
                      </td>
                      <td className="py-3 text-right text-sm text-ink2">{kg(r.e1rm)}</td>
                      <td className="py-3 pl-2 text-right text-sm">
                        {isBest ? (
                          // Rekord: značka i slovo, ne jen barva.
                          <span className="inline-flex items-center gap-1 font-bold text-pr">
                            <TrophyIcon size={14} aria-hidden="true" /> Best
                          </span>
                        ) : older && diff !== 0 && !r.stale ? (
                          <span className={`font-semibold ${diff > 0 ? 'text-success' : 'text-danger'}`}>
                            {diff > 0 ? '+' : '−'}
                            {kg(Math.abs(diff))}
                            <span className="sr-only"> kg estimated 1RM</span>
                          </span>
                        ) : (
                          <span className="text-ink2" aria-hidden="true">
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Form reset */}
        <div className="border-t border-line px-4 pt-3">
          {resetAt ? (
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-ink">Form reset is on</p>
                <p className="text-sm text-ink2">
                  Counting from {formatDay(resetAt, now)}. Older sets stay listed but are not compared.
                </p>
              </div>
              <button onClick={undoReset} disabled={busy} className="btn-secondary shrink-0">
                Undo
              </button>
            </div>
          ) : askReset ? (
            <div>
              <p className="text-sm text-ink">
                Start counting this exercise from today? Fewer reps at the same load with better form is progress, not a drop.
                {best
                  ? ` The record baseline (${kg(best.weight)} × ${best.reps}, est. ${kg(best.e1rm)} kg 1RM) is cleared.`
                  : ' The record baseline is cleared.'}{' '}
                Logged workouts, XP and stats stay untouched.
              </p>
              {/* Potvrzení je vedlejší tlačítko, ne akcent: akcent na obrazovce
                  tréninku patří zápisu série pod listem. Reset jde vrátit
                  (Undo), takže ani červená by neseděla. Cancel je tišší. */}
              <div className="mt-3 flex flex-col gap-1">
                <button onClick={doReset} disabled={busy} className="btn-secondary w-full">
                  {busy ? 'Saving…' : 'Start form reset'}
                </button>
                <button onClick={() => setAskReset(false)} className="btn-text w-full">
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            // Jeden řádek: delší vysvětlení s tlačítkem přes celou šířku zabralo
            // při velkém písmu půl listu a na historii zbyly dva řádky.
            // Podrobnosti se ukážou až po ťuknutí, v potvrzení.
            <div className="flex items-center gap-3">
              <p className="min-w-0 flex-1 text-sm text-ink2">
                <span className="font-bold text-ink">Cleaned up your technique?</span> Count this exercise from today.
              </p>
              <button onClick={() => setAskReset(true)} className="btn-secondary shrink-0">
                Form reset…
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
