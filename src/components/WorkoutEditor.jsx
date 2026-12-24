// Oprava hotového tréninku v historii: váha, opakování, přidat nebo ubrat
// sérii. Pracuje na kopii, ukládá až „Save changes".
import { useState } from 'react'
import WeightInput from './WeightInput'
import { PlusIcon, XIcon } from './icons'
import { getUnit } from '../lib/units'
import { hasReps, setLabel } from '../lib/setEntry'

export default function WorkoutEditor({ exercises, saving, error, onSave, onCancel }) {
  const [list, setList] = useState(() => exercises.map((ex) => ({ ...ex, sets: ex.sets.map((s) => ({ ...s })) })))

  const setSets = (i, fn) => setList((l) => l.map((ex, k) => (k === i ? { ...ex, sets: fn(ex.sets) } : ex)))
  const patch = (i, j, p) => setSets(i, (sets) => sets.map((s, k) => (k === j ? { ...s, ...p } : s)))

  // Série bez opakování a cviky bez sérií se neukládají.
  const cleaned = list
    .map((ex) => ({
      ...ex,
      sets: ex.sets.filter(hasReps).map((s) => ({ ...s, weight: Number(s.weight) || 0, reps: Number(s.reps) })),
    }))
    .filter((ex) => ex.sets.length)
  const empty = list.some((ex) => ex.sets.some((s) => !hasReps(s)))

  return (
    <div className="space-y-4">
      {list.map((ex, i) => (
        <section key={i} className="card space-y-2">
          <h2 className="font-bold text-white">{ex.name}</h2>
          <div className="grid grid-cols-[2rem_1fr_1fr_2.75rem] items-center gap-2 text-center text-[0.65rem] font-bold uppercase tracking-[0.08em] text-gray-500">
            <span>Set</span>
            <span>{getUnit()}</span>
            <span>Reps</span>
            <span />
          </div>
          {ex.sets.map((s, j) => (
            <div key={j} className="grid grid-cols-[2rem_1fr_1fr_2.75rem] items-center gap-2">
              <span className="text-center text-sm font-bold text-gray-400">{setLabel(ex.sets, j)}</span>
              <WeightInput
                value={s.weight}
                aria-label={`${ex.name}, set ${setLabel(ex.sets, j)}, weight`}
                onChange={(weight) => patch(i, j, { weight })}
              />
              <input
                className="set-input"
                type="text"
                inputMode="numeric"
                aria-label={`${ex.name}, set ${setLabel(ex.sets, j)}, reps`}
                value={s.reps}
                onChange={(e) => patch(i, j, { reps: e.target.value.replace(/\D/g, '').slice(0, 3) })}
              />
              <button
                type="button"
                onClick={() => setSets(i, (sets) => sets.filter((_, k) => k !== j))}
                className="tap flex h-11 items-center justify-center rounded-lg text-gray-500"
                aria-label={`Remove set ${setLabel(ex.sets, j)} of ${ex.name}`}
              >
                <XIcon size={16} />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setSets(i, (sets) => {
                const last = sets[sets.length - 1]
                const fresh = { weight: last?.weight ?? '', reps: '', rir: null, is_warmup: false }
                return last?.side
                  ? [...sets, { ...fresh, side: 'L' }, { ...fresh, side: 'R' }]
                  : [...sets, fresh]
              })
            }
            className="tap flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-white/[0.04] text-sm font-semibold text-gray-300"
          >
            <PlusIcon size={15} /> Add set
          </button>
        </section>
      ))}
      {empty && <p className="text-center text-xs text-gray-500">Sets without reps won’t be saved.</p>}
      {error && (
        <p className="text-center text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <button type="button" disabled={saving || !cleaned.length} onClick={() => onSave(cleaned)} className="btn-primary w-full disabled:opacity-50">
        {saving ? 'Saving…' : 'Save changes'}
      </button>
      <button type="button" disabled={saving} onClick={onCancel} className="tap w-full rounded-xl border border-line py-3 font-semibold text-gray-300">
        Cancel
      </button>
    </div>
  )
}
