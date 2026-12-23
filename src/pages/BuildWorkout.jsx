// Sestavení tréninku PŘED startem — vyber si cviky, uprav pořadí a počet
// sérií, a teprve pak tréninkem "Start workout" spusť aktivní logování.
// Seznam se dá libovolně měnit (přidat / odebrat / přesunout).
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import ExercisePicker from '../components/ExercisePicker'
import { MUSCLE_LABELS } from '../lib/exercises'
import { useKeyboardInset } from '../lib/useKeyboardInset'
import { haptic } from '../lib/native'
import ActionSheet from '../components/ActionSheet'
import { PlusIcon, MinusIcon, ChevronLeft, ChevronUp, ChevronDown, MoreIcon } from '../components/icons'

export default function BuildWorkout() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const keyboard = useKeyboardInset()
  const [name, setName] = useState('Workout')
  const [exercises, setExercises] = useState([]) // { exercise_id, name, muscle_group, sets }
  const [pickerOpen, setPickerOpen] = useState(false)
  const [menuFor, setMenuFor] = useState(null) // index cviku s otevřenou nabídkou „⋯"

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
    haptic('tap')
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
    haptic('medium')
    // Předáme jako "rutinu" — ActiveWorkout z ní udělá předvyplněný trénink.
    navigate('/workout/active', {
      state: { routine: { name: name.trim() || 'Workout', exercises } },
    })
  }

  // Zpět tam, odkud člověk přišel (úvod i Plány sem vedou). Bez historie —
  // třeba po obnovení stránky — na úvod.
  function back() {
    if (window.history.state?.idx > 0) navigate(-1)
    else navigate('/')
  }

  const empty = exercises.length === 0
  const totalSets = exercises.reduce((n, e) => n + e.sets, 0)

  return (
    // Spodní odsazení = výška přilepené lišty s hlavním tlačítkem; pod ní je
    // ještě navigace, se kterou počítá layout.
    <div className="mx-auto max-w-md px-4 pt-4 pb-[96px]">
      {/* Zpět je samotná ikona na vlastním řádku. Dřív vedle ní stálo
          „New workout" a hned pod tím nadpis „WORKOUT" — dvakrát totéž. */}
      <button onClick={back} className="btn-icon -ml-3" aria-label="Back">
        <ChevronLeft size={22} />
      </button>

      <header className="mt-1">
        <input
          className="screen-title min-h-[44px] w-full min-w-0 bg-transparent outline-none placeholder:text-ink3"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Workout name"
          aria-label="Workout name"
          enterKeyHint="done"
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.target.blur()
          }}
        />
        {!empty && (
          <p className="mt-1 text-sm text-ink2 tabular-nums">
            <span className="whitespace-nowrap">
              {exercises.length} {exercises.length === 1 ? 'exercise' : 'exercises'}
            </span>{' '}
            ·{' '}
            <span className="whitespace-nowrap">
              {totalSets} {totalSets === 1 ? 'set' : 'sets'}
            </span>
          </p>
        )}
      </header>

      {empty ? (
        <section className="mt-6">
          <h2 className="sec-title">No exercises yet</h2>
          <p className="mt-1 text-sm text-ink2">
            Pick what you want to train today. You can change the order and add more once the workout is running.
          </p>
        </section>
      ) : (
        <>
          <ol className="mt-4">
            {exercises.map((ex, i) => (
              <li key={ex.exercise_id} className="border-t border-line py-3 first:border-t-0">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-semibold text-ink">{ex.name}</p>
                    <p className="text-sm text-ink2">{MUSCLE_LABELS[ex.muscle_group] || ex.muscle_group}</p>
                  </div>
                  {/* Odebrání je v nabídce „⋯": křížek ležel hned nad šipkami
                      pořadí a ťuknutí vedle smazalo cvik bez dotazu. Šipky
                      zůstaly přímo, pořadí se mění častěji. */}
                  <button
                    onClick={() => setMenuFor(i)}
                    className="btn-icon -mr-2 -mt-2"
                    aria-label={`More actions for ${ex.name}`}
                  >
                    <MoreIcon size={22} />
                  </button>
                </div>

                <div className="mt-2 flex items-center gap-2">
                  {/* Počet sérií: tlačítka 44 pt, dřív 28 px a daly se minout. */}
                  <div className="flex items-center gap-1" role="group" aria-label={`Sets for ${ex.name}`}>
                    <button
                      onClick={() => setSets(i, -1)}
                      disabled={ex.sets <= 1}
                      className="btn-secondary h-11 min-h-0 w-11 px-0 disabled:opacity-40"
                      aria-label="One set fewer"
                    >
                      <MinusIcon size={18} />
                    </button>
                    <span className="min-w-[4.5rem] whitespace-nowrap text-center text-ink tabular-nums" aria-live="polite">
                      <span className="font-bold">{ex.sets}</span>{' '}
                      <span className="text-sm text-ink2">{ex.sets === 1 ? 'set' : 'sets'}</span>
                    </span>
                    <button
                      onClick={() => setSets(i, 1)}
                      disabled={ex.sets >= 10}
                      className="btn-secondary h-11 min-h-0 w-11 px-0 disabled:opacity-40"
                      aria-label="One set more"
                    >
                      <PlusIcon size={18} />
                    </button>
                  </div>

                  {/* Pořadí: stranou od sérií, ať se šipka nezmáčkne místo plus. */}
                  <div className="ml-auto flex items-center">
                    <button
                      onClick={() => move(i, -1)}
                      disabled={i === 0}
                      className="btn-icon disabled:opacity-40"
                      aria-label={`Move ${ex.name} up`}
                    >
                      <ChevronUp size={22} />
                    </button>
                    <button
                      onClick={() => move(i, 1)}
                      disabled={i === exercises.length - 1}
                      className="btn-icon -mr-2 disabled:opacity-40"
                      aria-label={`Move ${ex.name} down`}
                    >
                      <ChevronDown size={22} />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ol>

          <button onClick={() => setPickerOpen(true)} className="btn-secondary mt-2 w-full">
            <PlusIcon size={18} /> Add exercise
          </button>
        </>
      )}

      {/* Hlavní tlačítko je vždy na stejném místě u palce a vždy něco dělá:
          bez cviků přidává, s cviky startuje. Dřív tu svítil vypnutý „Start".
          Spodní navigace se na téhle obrazovce neukazuje (App.jsx); nad
          klávesnicí se lišta zvedne, protože webview stránku nezmenší. */}
      {!pickerOpen && (
        <div
          className="dock"
          style={keyboard ? { bottom: keyboard, paddingBottom: 12 } : undefined}
        >
          <div className="mx-auto max-w-md">
            {empty ? (
              <button onClick={() => setPickerOpen(true)} className="btn-primary w-full">
                Add exercise
              </button>
            ) : (
              <button onClick={start} className="btn-primary w-full">
                Start workout
              </button>
            )}
          </div>
        </div>
      )}

      {menuFor != null && exercises[menuFor] && (
        <ActionSheet
          title={exercises[menuFor].name}
          onClose={() => setMenuFor(null)}
          actions={[
            { label: 'Move up', disabled: menuFor === 0, onSelect: () => move(menuFor, -1) },
            { label: 'Move down', disabled: menuFor === exercises.length - 1, onSelect: () => move(menuFor, 1) },
            { label: 'Remove exercise', danger: true, onSelect: () => removeExercise(menuFor) },
          ]}
        />
      )}

      {pickerOpen && (
        <ExercisePicker userId={user.id} onPick={addExercise} onClose={() => setPickerOpen(false)} />
      )}
    </div>
  )
}
