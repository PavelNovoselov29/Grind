// Sestavení tréninku PŘED startem — vyber si cviky, uprav pořadí a počet
// sérií, a teprve pak tréninkem "Start" spusť aktivní logování.
// Seznam se dá libovolně měnit (přidat / odebrat / přesunout).
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import ExercisePicker from '../components/ExercisePicker'
import { MUSCLE_LABELS } from '../lib/exercises'
import { PlayIcon, PlusIcon, TrashIcon, DumbbellIcon } from '../components/icons'

export default function BuildWorkout() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [name, setName] = useState('Workout')
  const [exercises, setExercises] = useState([]) // { exercise_id, name, muscle_group, sets }
  const [pickerOpen, setPickerOpen] = useState(false)

  function addExercise(ex) {
    setExercises((list) => {
      // Nepřidávej stejný cvik dvakrát.
      if (list.some((e) => e.exercise_id === ex.id)) return list
      return [
        ...list,
        { exercise_id: ex.id, name: ex.name, muscle_group: ex.muscle_group, sets: 3 },
      ]
    })
    setPickerOpen(false)
  }
  function removeExercise(i) {
    setExercises((list) => list.filter((_, idx) => idx !== i))
  }
  function setSets(i, delta) {
    setExercises((list) =>
      list.map((e, idx) =>
        idx === i ? { ...e, sets: Math.min(10, Math.max(1, e.sets + delta)) } : e
      )
    )
  }
  function move(i, delta) {
    setExercises((list) => {
      const j = i + delta
      if (j < 0 || j >= list.length) return list
      const copy = [...list]
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
      return copy
    })
  }

  function start() {
    if (exercises.length === 0) return
    // Předáme jako "rutinu" — ActiveWorkout z ní udělá předvyplněný trénink.
    navigate('/workout/active', {
      state: { routine: { name: name.trim() || 'Workout', exercises } },
    })
  }

  return (
    <div className="mx-auto max-w-md p-4 pt-6">
      <header className="mb-4">
        <p className="text-sm text-ink2">New workout</p>
        <input
          className="w-full bg-transparent text-2xl font-extrabold text-ink outline-none"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Workout name"
        />
      </header>

      {/* Seznam vybraných cviků */}
      {exercises.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 py-8 text-center text-ink2">
          <DumbbellIcon size={28} />
          <p className="text-sm">No exercises yet.</p>
          <p className="text-xs">Add some exercises, then hit Start.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {exercises.map((ex, i) => (
            <div key={ex.exercise_id} className="card flex items-center gap-3">
              {/* Pořadí (přesun nahoru/dolů) */}
              <div className="flex flex-col text-ink2">
                <button
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  className="px-1 leading-none active:scale-90 disabled:opacity-25"
                  aria-label="Move up"
                >
                  ▲
                </button>
                <button
                  onClick={() => move(i, 1)}
                  disabled={i === exercises.length - 1}
                  className="px-1 leading-none active:scale-90 disabled:opacity-25"
                  aria-label="Move down"
                >
                  ▼
                </button>
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-ink">{ex.name}</p>
                <p className="text-xs text-ink2">
                  {MUSCLE_LABELS[ex.muscle_group] || ex.muscle_group}
                </p>
              </div>

              {/* Počet sérií */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSets(i, -1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-ink active:scale-90"
                  aria-label="Fewer sets"
                >
                  −
                </button>
                <span className="w-10 text-center text-sm text-ink">
                  {ex.sets}<span className="text-ink2"> sets</span>
                </span>
                <button
                  onClick={() => setSets(i, 1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-ink active:scale-90"
                  aria-label="More sets"
                >
                  +
                </button>
              </div>

              <button
                onClick={() => removeExercise(i)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-ink2 active:scale-90 hover:text-red-400"
                aria-label="Remove exercise"
              >
                <TrashIcon size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Přidat cvik */}
      <button
        onClick={() => setPickerOpen(true)}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line py-3 text-ink active:scale-95"
      >
        <PlusIcon size={18} /> Add exercise
      </button>

      {/* Start */}
      <button
        onClick={start}
        disabled={exercises.length === 0}
        className="btn-primary mt-4 flex w-full items-center justify-center gap-2 text-lg disabled:opacity-40"
      >
        <PlayIcon size={20} />
        Start
      </button>
      <button
        onClick={() => navigate('/dashboard')}
        className="mt-2 w-full rounded-xl border border-line py-3 text-sm text-ink2 active:scale-95"
      >
        Back
      </button>

      {pickerOpen && (
        <ExercisePicker userId={user.id} onPick={addExercise} onClose={() => setPickerOpen(false)} />
      )}
    </div>
  )
}
