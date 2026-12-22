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
import { getSetHistory, setFormReset, clearFormReset } from '../lib/backend'
import { epley1RM } from '../lib/xp'
import { XIcon, HistoryIcon, TrophyIcon } from './icons'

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

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] animate-fade-up"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="card flex w-full max-w-md flex-col overflow-hidden p-0"
        style={{ maxHeight: '78vh' }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`Set history — ${exerciseName}`}
      >
        {/* Hlavička */}
        <div className="flex items-start gap-3 border-b border-line px-4 pb-3 pt-4">
          <span className="mt-1 text-accent">
            <HistoryIcon size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold text-ink">{exerciseName}</p>
            <p className="text-xs text-ink2">Set by set, newest first</p>
          </div>
          <button
            onClick={onClose}
            className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink2 active:scale-90"
            aria-label="Close"
          >
            <XIcon size={14} />
          </button>
        </div>

        {/* Přepínač série */}
        {maxSets > 1 && (
          <div className="flex gap-2 overflow-x-auto border-b border-line px-4 py-3">
            {Array.from({ length: maxSets }, (_, i) => (
              <button
                key={i}
                onClick={() => setSetIdx(i)}
                className={`shrink-0 rounded-lg px-3 py-2 text-xs font-bold transition active:scale-95 ${
                  i === setIdx ? 'text-black' : 'border border-line text-ink2'
                }`}
                style={i === setIdx ? { background: 'rgb(var(--color-accent))' } : undefined}
              >
                Set {i + 1}
              </button>
            ))}
          </div>
        )}

        {/* Řádky historie */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {history === null && <p className="py-6 text-center text-sm text-ink2">Loading…</p>}

          {history !== null && rows.length === 0 && (
            <p className="py-6 text-center text-sm text-ink2">
              Nothing logged in set {setIdx + 1} yet.
            </p>
          )}

          {rows.map((r, i) => {
            const isBest = best && r === best
            // Porovnání s nejbližším starším výskytem téže série.
            const older = rows[i + 1]
            const diff = older ? r.e1rm - older.e1rm : 0
            return (
              <div
                key={`${r.date}-${i}`}
                className={`flex items-center gap-3 border-b border-line/60 py-3 last:border-0 ${
                  r.stale ? 'opacity-40' : ''
                }`}
              >
                <span className="w-[4.5rem] shrink-0 text-xs text-ink2">
                  {new Date(r.date).toLocaleDateString('en')}
                </span>
                <span className="flex-1 font-bold text-ink">
                  {kg(r.weight)} <span className="text-ink2">×</span> {r.reps}
                </span>
                {isBest && (
                  <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-gold">
                    <TrophyIcon size={10} /> best
                  </span>
                )}
                {!isBest && older && diff !== 0 && (
                  <span
                    className="shrink-0 text-xs font-bold"
                    style={{
                      color:
                        diff > 0 ? 'rgb(var(--color-success))' : 'rgb(var(--color-danger) / 0.8)',
                    }}
                  >
                    {diff > 0 ? '↑' : '↓'} {kg(Math.abs(diff))}
                  </span>
                )}
                <span className="w-14 shrink-0 text-right text-xs text-ink2">
                  {kg(r.e1rm)} 1RM
                </span>
              </div>
            )
          })}
        </div>

        {/* Form reset */}
        <div className="border-t border-line px-4 pb-4 pt-3">
          {resetAt ? (
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-accent">Form reset active</p>
                <p className="truncate text-xs text-ink2">
                  Counting from {new Date(resetAt).toLocaleDateString('en')}. Older sets are greyed
                  out and ignored.
                </p>
              </div>
              <button
                onClick={undoReset}
                disabled={busy}
                className="shrink-0 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-ink active:scale-95 disabled:opacity-50"
              >
                Undo
              </button>
            </div>
          ) : askReset ? (
            <div>
              <p className="text-xs text-ink">
                Start counting this exercise from today?
                {best
                  ? ` The record baseline (${kg(best.weight)} × ${best.reps}, est. ${kg(
                      best.e1rm
                    )} kg 1RM) is cleared.`
                  : ' The record baseline is cleared.'}{' '}
                Logged workouts, XP and stats stay untouched.
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={doReset}
                  disabled={busy}
                  className="flex-1 rounded-xl py-3 text-sm font-bold text-black active:scale-[0.97] disabled:opacity-50"
                  style={{ background: 'rgb(var(--color-accent))' }}
                >
                  Reset form baseline
                </button>
                <button
                  onClick={() => setAskReset(false)}
                  className="flex-1 rounded-xl border border-line py-3 text-sm font-semibold text-ink active:scale-[0.97]"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setAskReset(true)}
              className="w-full text-left active:scale-[0.99]"
            >
              <p className="text-xs font-bold text-ink">Cleaned up your technique?</p>
              <p className="text-xs leading-snug text-ink2">
                Fewer reps at the same load is progress, not a drop. Tap to count this exercise
                from today — history stays, only the comparison moves.
              </p>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
